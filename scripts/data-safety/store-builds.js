#!/usr/bin/env node
// Builds each app's web folder the way CI does (test build and Google Play build), in a throwaway copy under
// os.tmpdir(), serves it on localhost, and runs the same flows in Chromium against both. Nothing in the repo is written.
//   node scripts/data-safety/store-builds.js [--only siphon,corkbark,leaflitter] [--keep]   (--keep: the builds and a
//   screenshot of each failed step stay in the temp folder). About 80 s.
// "ok"/"FAIL" per step per build; a step that passes in one build and fails in the other is a FAIL of its own. "note" lines
// are places the two builds read differently (expected: the store build starts Free and has no test unlocks).
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process"), http = require("http");
const ROOT = path.join(__dirname, "..", "..");

function copyRepo(dest) {
  const copy = (p) => { const from = path.join(ROOT, p); if (fs.existsSync(from)) fs.cpSync(from, path.join(dest, p), { recursive: true }); };
  ["app/www", "app/scripts", "cards", "apps/shared", "scripts/roomapp-store.js",
    "apps/reptile/www", "apps/reptile/scripts", "apps/reptile/link", "apps/reptile/app.config.json",
    "apps/isopod/src", "apps/isopod/scripts", "apps/isopod/link", "apps/isopod/app.config.json"].forEach(copy);
  // start from what git has: no leftover generated files from a local build
  ["app/www/card", "app/www/build.json", "apps/reptile/www/build.json", "apps/reptile/www/link.js"].forEach((p) => fs.rmSync(path.join(dest, p), { recursive: true, force: true }));
}

// build(app, variant, tmp) → the built www folder
function build(app, variant, tmp) {
  const repo = path.join(tmp, `${app}-${variant}`);
  copyRepo(repo);
  const store = variant === "store";
  const run = (args, cwd, env = {}) => cp.execFileSync(process.execPath, args, { cwd: path.join(repo, cwd), env: { ...process.env, ISO_RELEASE: "", ISO_WWW: "", ISO_PRO_FOR_ALL: "", REPTILE_RELEASE: "", ...env }, stdio: ["ignore", "pipe", "pipe"] });
  const stamp = (dir) => fs.writeFileSync(path.join(repo, dir, "build.json"), JSON.stringify({ number: 41, commit: "abc1234", date: "2026-12-25", ...(store ? { store: "play", proForAll: false } : {}) }));
  const id = (dir) => JSON.parse(fs.readFileSync(path.join(repo, dir, "app.config.json"), "utf8"));
  if (app === "siphon") { // play.yml / apk.yml
    stamp("app/www"); run(["scripts/copy-card.js"], "app");
    return path.join(repo, "app/www");
  }
  if (app === "corkbark") { // roomapps-play.yml / reptile-apk.yml
    run(["scripts/configure.js"], "apps/reptile", store ? { REPTILE_RELEASE: "1" } : {}); stamp("apps/reptile/www");
    if (store) { const c = id("apps/reptile"); run(["../../scripts/roomapp-store.js", "www", "--name", c.appName, "--id", c.appId], "apps/reptile"); }
    return path.join(repo, "apps/reptile/www");
  }
  const www = path.join(repo, "out"); // roomapps-play.yml / isopod-apk.yml
  run(["apps/isopod/scripts/build.js"], ".", { ISO_WWW: www, BUILD_NUMBER: "41", GITHUB_SHA: "abc1234", ...(store ? { ISO_RELEASE: "1" } : {}) });
  if (store) { const c = id("apps/isopod"); run(["scripts/roomapp-store.js", www, "--name", c.appName, "--id", c.appId], "."); }
  return www;
}

// ---------- serve and drive ----------
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
function serve(dir) {
  const srv = http.createServer((req, res) => {
    const p = path.join(dir, decodeURIComponent(req.url.split("?")[0]).replace(/\/$/, "/index.html"));
    if (!p.startsWith(dir) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" });
    fs.createReadStream(p).pipe(res);
  });
  return new Promise((r) => srv.listen(0, "127.0.0.1", () => r(srv)));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const log = (ok, msg) => { if (!ok) failed++; console.log(`${ok ? "ok" : "FAIL"} - ${msg}`); };

// opens the app; → helpers. Every JS error, console error and failed local request is collected.
async function open(browser, www, toastSel) {
  const srv = await serve(www), origin = `http://127.0.0.1:${srv.address().port}`;
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, acceptDownloads: true, hasTouch: true, permissions: ["clipboard-read", "clipboard-write"] });
  // a phone's notification plugin, so reminders can be turned on; everything else stays a plain browser (localStorage)
  await context.addInitScript(() => {
    const pending = new Map(); window.__pending = pending;
    window.Capacitor = { isNativePlatform: () => false, getPlatform: () => "web", Plugins: { LocalNotifications: {
      async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; }, async createChannel() {}, async registerActionTypes() {}, addListener() { return { remove() {} }; },
      async cancel({ notifications }) { notifications.forEach((n) => pending.delete(n.id)); }, async schedule({ notifications }) { notifications.forEach((n) => pending.set(n.id, n)); return {}; },
      async getPending() { return { notifications: [...pending.values()] }; } } } };
  });
  const page = await context.newPage();
  const errors = [], missing = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message} ${String(e.stack || "").split("\n")[1] || ""}`.trim()));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
  page.on("response", (r) => { if (r.url().startsWith(origin) && r.status() >= 400) missing.push(r.url().slice(origin.length)); });
  await context.route((u) => !u.href.startsWith(origin) && /^https?:/.test(u.href), (r) => r.abort()); // nothing leaves this machine
  await page.goto(origin + "/index.html");
  const tap = async (sel, ms = 700) => { await page.locator(sel).first().click({ timeout: 4000 }); await sleep(ms); }; // (700: past the apps' double-tap guards)
  const fill = (sel, v) => page.locator(sel).first().fill(v, { timeout: 4000 });
  const toast = () => page.evaluate((s) => (document.querySelector(s) || {}).textContent || "", toastSel);
  // the words on screen, shadow roots included
  const text = () => page.evaluate(() => {
    let out = "";
    const walk = (n) => {
      if (n.nodeType === 3) { out += n.textContent + " "; return; }
      if (n.nodeType === 1) { if (/^(SCRIPT|STYLE|TEMPLATE)$/.test(n.tagName)) return; const c = getComputedStyle(n); if (c.display === "none" || c.visibility === "hidden") return; }
      if (n.shadowRoot) walk(n.shadowRoot);
      n.childNodes.forEach(walk);
    };
    walk(document.body);
    return out.replace(/\s+/g, " ").trim();
  });
  const has = (sel) => page.locator(sel).first().isVisible();
  const download = async (fn) => { const [d] = await Promise.all([page.waitForEvent("download", { timeout: 8000 }), fn()]); const f = await d.path(); return { name: d.suggestedFilename(), size: fs.statSync(f).size, data: fs.readFileSync(f) }; };
  const close = async () => { await context.close(); srv.close(); };
  const scheduled = () => page.evaluate(() => window.__pending.size);
  return { scheduled, page, context, tap, fill, toast, text, has, download, errors, missing, close, sleep };
}

// one step of a flow: fails (and says why) without stopping the others
async function step(run, name, fn) {
  try { const note = await fn(); run.steps[name] = { ok: true, note: note == null ? "" : String(note) }; log(true, `${run.id}: ${name}${note ? ` → ${String(note).slice(0, 110)}` : ""}`); }
  catch (e) {
    const msg = String((e && e.message) || e).split("\n").slice(0, 3).join(" | ");
    run.steps[name] = { ok: false, note: msg }; log(false, `${run.id}: ${name}: ${msg}`);
    if (run.shots) await run.h.page.screenshot({ path: path.join(run.shots, `${run.id}-${name}`.replace(/\W+/g, "_") + ".png") }).catch(() => {});
  }
}
const must = (cond, msg) => { if (!cond) throw new Error(msg); };
const contains = (text, words) => { for (const w of words) must(text.toLowerCase().includes(w.toLowerCase()), `"${w}" not shown: …${text.slice(0, 400)}`); };

const norm = (s) => String(s).replace(/\d+(\.\d+)? ?[KM]B/g, "N KB").replace(/\d\d:\d\d(:\d\d)?/g, "T");
const flows = {};
// the Pet Sitter Sheet, the same screen in all three apps: contacts and notes in, the text and the picture out
async function sitterFlow(run, h, open, words) {
  await step(run, "sitter sheet opens", async () => { await open(); await h.page.locator("#sttitle").waitFor({ timeout: 4000 }); });
  await step(run, "sitter sheet shows details", async () => {
    await h.fill("#st_on", "Pat Keeper"); await h.fill("#st_op", "555-0101"); await h.fill("#st_vn", "Dr Vet"); await h.fill("#st_notes", "Food is in the blue bin");
    await h.tap("#stsave"); const saved = await h.toast(); must(/Saved/.test(saved), `save toast: ${saved}`);
    await h.tap("#sttext", 700);
    const copied = await h.page.evaluate(() => navigator.clipboard.readText());
    contains(copied, ["Pat Keeper", "555-0101", "Dr Vet", "blue bin", ...words]);
    await h.page.locator("#stprev svg").first().waitFor({ timeout: 6000 });
    return saved;
  });
  await step(run, "sitter share image", async () => { const d = await h.download(() => h.page.locator("#stpng").click()); must(d.size > 5000, `image is ${d.size} bytes`); await sleep(300); return await h.toast(); });
  await step(run, "sitter share pdf", async () => { const d = await h.download(() => h.page.locator("#stpdf").click()); must(d.data.slice(0, 5).toString() === "%PDF-", "not a PDF"); await sleep(300); return await h.toast(); });
  await step(run, "sitter closes", async () => { await h.tap("#stclose"); must(!(await h.has("#sttitle")), "still open"); });
}

// Moving from the GitHub test app (Pro) to the Play app (starts Free): a backup with more than the free 3 must come in whole
async function bigBackup(run, h, { n = 5, fill, save, restore, count }) {
  await step(run, "restore an over-the-free-limit backup", async () => {
    let file = null;
    if (run.variant === "test") { await fill(); must((await count()) === n, `only ${await count()} made`); file = await save(); run.handOver(file); }
    else file = await run.big;
    must(file, "no big backup from the test build");
    const said = await restore(file);
    must((await count()) === n, `after restore: ${await count()} of ${n}`);
    return String(said).replace(/\s+/g, " ");
  });
}

flows.corkbark = async (run, h) => {
  const act = (a, extra = "") => `[data-act="${a}"]${extra}`;
  const tab = (t) => h.tap(act("tab", `[data-t="${t}"]`));
  const animals = () => h.page.evaluate(() => window.__reptile.model.animals.map((a) => a.name).join(","));
  const logs = () => h.page.evaluate(() => window.__reptile.model.logs.map((l) => `${l.d.type}:${l.d.grams ?? ""}:${l.d.note || ""}`));
  const noodle = async () => { await tab("animals"); await h.tap(".acard"); };
  const save = () => h.tap('#sheethost [data-act="save"]', 700);
  await step(run, "first run welcome", async () => { await h.page.getByText("Welcome To Corkbark").waitFor({ timeout: 5000 }); });
  await step(run, "add animal", async () => { await h.tap(act("addanimal")); await h.fill("#a_name", "noodle"); await h.fill("#a_species", "Ball Python"); await save(); must((await animals()) === "Noodle", await animals()); return h.toast(); });
  await step(run, "log weight", async () => { await noodle(); await h.tap('.qgrid [data-kind="weight"]'); await h.fill("#f_g", "450"); await h.fill("#f_note", "first"); await save(); must((await logs()).includes("weight:450:first"), JSON.stringify(await logs())); return h.toast(); });
  await step(run, "edit log", async () => { await h.tap(act("atab", '[data-t="history"]')); await h.tap(act("editlog")); await h.fill("#e_g", "475"); await save(); must((await logs()).includes("weight:475:first"), JSON.stringify(await logs())); return h.toast(); });
  await step(run, "delete log and undo", async () => {
    await h.tap(act("dellog")); await h.tap(act("dellog")); must(!(await logs()).length, "not deleted: " + JSON.stringify(await logs()));
    await h.tap("#toastact", 800); must((await logs()).includes("weight:475:first"), "not undone"); return h.toast();
  });
  await step(run, "set reminder", async () => { await tab("more"); await h.tap('[data-t="settings"], [data-act="more:settings"]'); await h.tap(act("remon", '[data-v="1"]'), 700); const on = await h.page.evaluate(() => JSON.stringify(window.__reptile.db.settings.reminder || window.__reptile.db.settings.remind || window.__reptile.db.settings)); must(/"on":true/.test(on), on); const t = await h.toast(); await sleep(300); return `${t} (scheduled ${await h.scheduled()})`; });
  let backup;
  await step(run, "backup export", async () => { await tab("more"); await h.tap(act("more:backup")); const d = await h.download(() => h.page.locator(act("export")).click()); backup = d; contains(d.data.toString(), ["Noodle"]); await sleep(300); return h.toast(); });
  await step(run, "restore (replace)", async () => {
    await tab("animals"); await h.tap(act("addanimal")); await h.fill("#a_name", "Extra"); await save(); must((await animals()).includes("Extra"), "Extra not added");
    await tab("more"); await h.tap(act("more:backup"));
    // (the "Extra" toast sits just above where + Log would be, over Restore: tapped away first, as a person would)
    await h.page.evaluate(() => { const t = document.getElementById("toastmsg"); if (t && !document.getElementById("toast").classList.contains("hidden")) t.click(); });
    const [fc] = await Promise.all([h.page.waitForEvent("filechooser", { timeout: 4000 }), h.page.locator(act("import")).click()]);
    await fc.setFiles({ name: backup.name, mimeType: "application/json", buffer: backup.data }); await sleep(600);
    await save(); must((await animals()) === "Noodle", "after restore: " + (await animals())); must((await logs()).includes("weight:475:first"), "log lost"); return h.toast();
  });
  await step(run, "data survives reload", async () => { await h.page.reload(); await h.page.locator(".acard").waitFor({ timeout: 5000 }); must((await animals()) === "Noodle", await animals()); });
  await step(run, "share image", async () => { await noodle(); await h.tap(act("sharea"), 900); const d = await h.download(() => h.page.locator(act("shgo")).click()); must(d.size > 5000, `image is ${d.size} bytes`); await sleep(400); const t = await h.toast(); await h.tap('#sheethost [data-act="close"]'); return t; });
  await sitterFlow(run, h, async () => { await tab("more"); await h.tap('[data-act="more:sitter"], [data-act="sitter"]', 700); }, ["Noodle"]);
  const addOne = async (n) => { await tab("animals"); await h.tap(act("addanimal")); if (!(await h.has("#a_name"))) { const t = await h.page.locator("#sheethost").innerText(); await h.tap('#sheethost [data-act="close"]'); return t; } await h.fill("#a_name", n); await save(); return ""; };
  await step(run, "Pro sheet", async () => { await tab("more"); await h.tap('[data-t="pro"], [data-act="more:pro"]', 900); const t = await h.page.locator("#sheethost").innerText(); await h.tap('#sheethost [data-act="close"]'); return t.replace(/\s+/g, " "); });
  await step(run, "free limit", async () => { let said = ""; for (const n of ["B Two", "C Three", "D Four", "E Five", "F Six"]) said = (await addOne(n)) || said; return `${await animals()} | ${said.replace(/\s+/g, " ")}`; });
  await bigBackup(run, h, {
    n: 7, count: () => h.page.evaluate(() => window.__reptile.model.animals.length),
    fill: async () => { await tab("more"); await h.tap('[data-t="pro"], [data-act="more:pro"]', 900); await h.tap(act("protest"), 900); if (await h.has('#sheethost [data-act="close"]')) await h.tap('#sheethost [data-act="close"]'); await addOne("F Six"); await addOne("G Seven"); },
    save: async () => { await tab("more"); await h.tap(act("more:backup")); return h.download(() => h.page.locator(act("export")).click()); },
    restore: async (b) => { await tab("more"); await h.tap(act("more:backup")); const [fc] = await Promise.all([h.page.waitForEvent("filechooser", { timeout: 4000 }), h.page.locator(act("import")).click()]); await fc.setFiles({ name: b.name, mimeType: "application/json", buffer: b.data }); await sleep(600); await h.tap('#sheethost [data-act="save"]', 900); return h.toast(); },
  });
  await step(run, "More pages", async () => {
    await tab("more"); const seen = [];
    const keys = await h.page.locator('main .mlist [data-act^="more:"]').evaluateAll((els) => els.map((e) => e.dataset.act));
    for (const k of keys) { await tab("animals"); await tab("more"); await h.tap(`main [data-act="${k}"]`, 500); seen.push(k + "=" + (await h.text()).length); if (await h.has("#stclose")) await h.tap("#stclose"); if (await h.has('#sheethost [data-act="close"]')) await h.tap('#sheethost [data-act="close"]'); }
    return keys.join(" ");
  });
};

flows.leaflitter = async (run, h) => {
  const tab = (t) => h.tap(`.iso-nav [data-tab="${t}"]`);
  const lists = () => h.page.evaluate(() => { const l = window.IsoApp.store.lists; return { bins: l.tanks.map((x) => x.summary).join(","), log: l.log.map((x) => `${x.summary} ${x.description}`) }; });
  const more = async (k) => { await tab("more"); await h.tap(`[data-app="${k}"]`, 700); };
  const closeApp = async () => { if (await h.has("#sheetx")) await h.tap("#sheetx"); };
  const addColony = async (name) => { await h.tap("#addbtn"); await h.fill("#newname", name); await h.fill("#newcount", "30"); await h.tap("#addgo", 900); };
  const openColony = async () => { await tab("colonies"); await h.tap('[data-open="Rubber Ducky"]'); };
  const home = async () => { if (await h.has(".overlay #close")) await h.tap(".overlay #close"); };
  await step(run, "first run welcome", async () => { await h.page.getByText("Welcome To Leaflitter").waitFor({ timeout: 6000 }); });
  await step(run, "add colony", async () => { await addColony("rubber ducky"); must((await lists()).bins === "Rubber Ducky", (await lists()).bins); return h.toast(); });
  await step(run, "log calcium", async () => { await openColony(); await h.tap('[data-q="Calcium"]', 900); const t = await h.toast(); await home(); must((await lists()).log.some((x) => /Calcium/.test(x)), "not logged"); return t; });
  await step(run, "edit log", async () => { await tab("log"); await h.tap('.logline:has-text("Calcium") [data-editlog]'); await h.fill("#le_note", "edited note"); await h.tap("#lesave", 900); must((await lists()).log.some((x) => /edited note/.test(x)), "note not saved"); return h.toast(); });
  // (the card asks "Tap Again To Delete" for a saved entry; Undo is on the toast after logging)
  const proteins = async () => (await lists()).log.filter((x) => /Protein/.test(x)).length;
  const logProtein = async () => { await openColony(); await h.tap('[data-q="Protein"]', 900); };
  await step(run, "log and undo", async () => { await logProtein(); must((await proteins()) === 1, "not logged"); await h.tap("#toastact", 900); must((await proteins()) === 0, "not undone"); const t = await h.toast(); await home(); return t; });
  await step(run, "delete log", async () => {
    await logProtein(); await home(); await tab("log"); const del = '.logline:has-text("Protein") [data-del]';
    await h.tap(del, 900); await h.tap(del, 900); must((await proteins()) === 0, "not deleted"); must((await lists()).log.some((x) => /edited note/.test(x)), "the other entry went too"); return h.toast();
  });
  await step(run, "set reminder", async () => { await more("reminders"); await h.tap("#remtog", 900); const t = await h.toast(); await closeApp(); must((await h.scheduled()) > 0, `nothing scheduled: ${t}`); return t; });
  let backup;
  await step(run, "backup export", async () => { await tab("more"); const d = await h.download(() => h.page.locator('[data-app="backup"]').click()); backup = d; contains(d.data.toString(), ["Rubber Ducky", "edited note"]); await sleep(400); return h.toast(); });
  await step(run, "restore (replace)", async () => {
    await tab("colonies"); await addColony("extra one"); await home(); must((await lists()).bins.includes("Extra One"), "extra not added");
    await tab("more");
    const [fc] = await Promise.all([h.page.waitForEvent("filechooser", { timeout: 4000 }), h.page.locator('[data-app="restore"]').click()]);
    await fc.setFiles({ name: backup.name, mimeType: "application/json", buffer: backup.data }); await sleep(600);
    await h.tap("#rgo", 1200); must((await lists()).bins === "Rubber Ducky", "after restore: " + (await lists()).bins); must((await lists()).log.some((x) => /edited note/.test(x)), "log lost"); return h.toast();
  });
  await step(run, "data survives reload", async () => { await h.page.reload(); await h.page.locator('[data-open="Rubber Ducky"]').waitFor({ timeout: 6000 }); must((await lists()).bins === "Rubber Ducky", (await lists()).bins); });
  await step(run, "share image", async () => { await openColony(); await h.tap("#isochshare", 900); const d = await h.download(() => h.page.locator("#isochgo").click()); must(d.size > 5000, `image is ${d.size} bytes`); await sleep(400); const t = await h.toast(); await h.tap("#isochx"); await home(); return t; });
  await sitterFlow(run, h, async () => { await more("sitter"); }, ["Rubber Ducky"]);
  await step(run, "More pages", async () => {
    const keys = await (async () => { await tab("more"); return h.page.locator("[data-app]").evaluateAll((els) => els.map((e) => e.dataset.app)); })();
    for (const k of keys.filter((k) => ["pro", "storage", "privacy", "reminders"].includes(k))) { await more(k); await closeApp(); }
    await tab("more"); for (let i = 0; i < 7; i++) await h.tap("#isover", 80); await sleep(500);
    return `${keys.join(" ")} | ver x7: ${await h.toast()}`;
  });
  await step(run, "Pro sheet", async () => { await more("pro"); const t = await h.text(); const s = await h.page.locator("#sheetbody").innerText(); await closeApp(); return s.replace(/\s+/g, " ").slice(0, 400); });
  await step(run, "free limit", async () => {
    await tab("colonies"); for (const n of ["B Two", "C Three", "D Four"]) { if (!(await h.has("#addbtn"))) await tab("colonies"); await addColony(n); await home(); if (await h.has("#sheetx")) await closeApp(); }
    return `colonies: ${(await lists()).bins}`;
  });
  const saveBackup = async () => { await tab("more"); return h.download(() => h.page.locator('[data-app="backup"]').click()); };
  await bigBackup(run, h, {
    count: () => h.page.evaluate(() => window.IsoApp.store.lists.tanks.length),
    fill: async () => { await home(); await closeApp(); await tab("colonies"); await addColony("E Five"); await home(); },
    save: saveBackup,
    restore: async (b) => { await home(); await closeApp(); await tab("more"); const [fc] = await Promise.all([h.page.waitForEvent("filechooser", { timeout: 4000 }), h.page.locator('[data-app="restore"]').click()]); await fc.setFiles({ name: b.name, mimeType: "application/json", buffer: b.data }); await sleep(600); await h.tap("#rgo", 1200); return h.toast(); },
  });
};

flows.siphon = async (run, h) => {
  const nav = (t) => h.tap(`#nav_${t}`);
  const lists = () => h.page.evaluate(() => { const get = (n) => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.includes(`${n}.json`)) return JSON.parse(localStorage.getItem(k)); } return []; }; return { tanks: get("tanks").map((x) => x.summary).join(","), log: get("log").map((x) => x.description || "") }; });
  const more = async (k) => { await nav("more"); if (await h.has("#moreback")) await h.tap("#moreback"); await h.tap(`#morehome [data-more="${k}"]`, 900); };
  const addTank = async (name) => { await h.fill("#ed_name", name); await h.fill("#ed_wcDays", "7"); await h.tap("#edsave", 1000); };
  const close = async () => { for (let i = 0; i < 3 && (await h.has("#close")); i++) await h.tap("#close"); };
  const openTank = async () => { await nav("tanks"); await close(); await h.tap('[data-open]:has-text("Alpha Tank")', 900); };
  const wcs = async (pct) => (await lists()).log.filter((x) => JSON.parse(x).type === "wc" && (pct == null || JSON.parse(x).pct === pct)).length;
  await step(run, "first run welcome", async () => { await h.page.getByText("Welcome To Siphon").first().waitFor({ timeout: 8000 }); });
  await step(run, "add tank", async () => { await h.tap("#firsttank", 800); await addTank("Alpha Tank"); must((await lists()).tanks === "Alpha Tank", (await lists()).tanks); const t = await h.toast(); await close(); await sleep(900); if (await h.has('button:text-is("Skip")')) await h.tap('button:text-is("Skip")'); return t; });
  await step(run, "log water change", async () => { await openTank(); await h.tap('[data-wc="30"]', 1200); must((await wcs(30)) === 1, JSON.stringify((await lists()).log)); return h.toast(); });
  await step(run, "edit log", async () => { await h.tap('[data-ttab="log"]'); await h.tap('.logline:has-text("30%") [data-editlog]'); await h.fill("#le_pct", "40"); await h.fill("#le_note", "edited note"); await h.tap("#lesave", 1200); must((await wcs(40)) === 1, JSON.stringify((await lists()).log)); return h.toast(); });
  await step(run, "log and undo", async () => { await h.tap('[data-ttab="overview"]'); await h.tap('[data-wc="10"]', 1200); must((await wcs(10)) === 1, "not logged"); await h.tap("#toastact", 1200); must((await wcs(10)) === 0, "not undone"); return h.toast(); });
  await step(run, "delete log", async () => { await h.tap('[data-wc="50"]', 1200); await h.tap('[data-ttab="log"]'); const del = '.logline:has-text("50%") [data-del]'; await h.tap(del); await h.tap(del, 1200); must((await wcs(50)) === 0, "not deleted"); must((await wcs(40)) === 1, "the other entry went too"); const t = await h.toast(); await close(); return t; });
  await step(run, "set reminder", async () => { await more("reminders"); await h.tap("#remtoggle", 1500); if (await h.has("#proclose")) { await h.tap("#proclose"); return "Pro Sheet (phone reminders are Pro; a store build starts Free)"; } const t = await h.toast(); must((await h.scheduled()) > 0 || /Due|Reminder/i.test(t), `nothing scheduled: ${t}`); return `${t} (scheduled ${await h.scheduled()})`; });
  let backup;
  await step(run, "backup export", async () => { await more("backup"); await h.tap("#moreexport", 900); const d = await h.download(() => h.page.locator("#ex_json").first().click()); backup = d; contains(d.data.toString(), ["Alpha Tank", "edited note"]); await sleep(500); const t = await h.toast(); await close(); return t; });
  await step(run, "restore (replace)", async () => {
    await nav("tanks"); await close(); await h.tap("#addtankbtn", 800); await addTank("Extra Tank"); await close(); must((await lists()).tanks.includes("Extra Tank"), "extra not added: " + (await lists()).tanks);
    await more("backup"); await h.page.locator("#file").setInputFiles({ name: backup.name, mimeType: "application/json", buffer: backup.data }); await sleep(900);
    await h.tap("#pgo", 1500); must((await lists()).tanks === "Alpha Tank", "after restore: " + (await lists()).tanks); must((await wcs(40)) === 1, "log lost"); return h.page.evaluate(() => document.getElementById("msg").textContent);
  });
  await step(run, "data survives reload", async () => { await h.page.reload(); await h.page.locator('[data-open]:has-text("Alpha Tank")').first().waitFor({ timeout: 8000 }); must((await lists()).tanks === "Alpha Tank", (await lists()).tanks); await sleep(800); });
  await step(run, "share image", async () => { await openTank(); await h.tap("#tpshare, #sharebtn", 1200); const d = await h.download(() => h.page.locator("#shdl, #shsave").first().click()); must(d.size > 5000, `image is ${d.size} bytes`); await sleep(400); const t = await h.toast(); await close(); return t; });
  await sitterFlow(run, h, () => more("sitter"), ["Alpha Tank"]);
  await step(run, "More pages", async () => {
    await nav("more"); if (await h.has("#moreback")) await h.tap("#moreback");
    const keys = await h.page.locator("#morehome [data-more]").evaluateAll((els) => els.map((e) => e.dataset.more));
    for (const k of keys.filter((k) => !["studio", "sitter", "tips"].includes(k))) { await more(k); await close(); if (await h.has("#proclose")) await h.tap("#proclose"); }
    return keys.join(" ");
  });
  const addMore = async (n) => { await nav("tanks"); await close(); await h.tap("#addtankbtn", 900); if (!(await h.has("#ed_name"))) { const t = await h.text(); await close(); return t.slice(t.indexOf("Siphon Pro"), t.indexOf("Siphon Pro") + 200) || "refused"; } await addTank(n); await close(); return ""; };
  const count = async () => (await lists()).tanks.split(",").filter(Boolean).length;
  await step(run, "free limit", async () => { let said = ""; for (const n of ["B Two", "C Three", "D Four"]) said = (await addMore(n)) || said; return `${(await lists()).tanks} | ${said}`; });
  await bigBackup(run, h, {
    count,
    fill: async () => { while ((await count()) < 5) { const before = await count(); await addMore(`Tank ${before + 1}`); if ((await count()) === before) break; } },
    save: async () => { await more("backup"); await h.tap("#moreexport", 900); const d = await h.download(() => h.page.locator("#ex_json").first().click()); await close(); return d; },
    restore: async (b) => { await more("backup"); await h.page.locator("#file").setInputFiles({ name: b.name, mimeType: "application/json", buffer: b.data }); await sleep(900); await h.tap("#pgo", 1500); if (await h.has("#proclose")) await h.tap("#proclose"); return h.page.evaluate(() => document.getElementById("msg").textContent); },
  });
  await step(run, "build line", async () => { await more("backup"); const t = await h.page.evaluate(() => document.getElementById("build").textContent); return t; });
};

const APPS = { siphon: "#toasttext", corkbark: "#toastmsg", leaflitter: "#toastmsg" };

async function main(argv) {
  const only = argv.includes("--only") ? argv[argv.indexOf("--only") + 1].split(",") : Object.keys(APPS);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "store-builds-"));
  const shots = argv.includes("--keep") ? tmp : "";
  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  const t0 = Date.now();
  try {
    await Promise.all(only.map(async (app) => {
      const runs = {};
      let handOver; const big = new Promise((r) => { handOver = r; }); // the test build's big backup, for the store build
      await Promise.all(["test", "store"].map(async (variant) => {
        const run = runs[variant] = { id: `${app}/${variant}`, app, variant, steps: {}, shots, big, handOver };
        try {
          run.h = await open(browser, build(app, variant, tmp), APPS[app]);
          await flows[app](run, run.h);
          await step(run, "no JS errors", () => must(!run.h.errors.length, run.h.errors.join(" ;; ")));
          await step(run, "no missing files", () => must(!run.h.missing.filter((m) => !/favicon|link\.js/.test(m)).length, run.h.missing.join(", ")));
          await run.h.close();
        } catch (e) { log(false, `${run.id}: stopped: ${(e && e.stack) || e}`); }
        finally { if (variant === "test") handOver(null); }
      }));
      for (const [name, t] of Object.entries(runs.test.steps)) {
        const st = runs.store.steps[name];
        if (!st) log(false, `${app}: store build never reached "${name}"`);
        else if (st.ok !== t.ok) log(false, `${app}: "${name}" differs: test ${t.ok ? "passed" : "failed"}, store ${st.ok ? "passed" : "failed"}`);
        else if (t.ok && norm(st.note) !== norm(t.note)) console.log(`note - ${app}: "${name}" reads differently: test ${JSON.stringify(t.note.slice(0, 160))} / store ${JSON.stringify(st.note.slice(0, 160))}`);
      }
    }));
  } finally { await browser.close(); if (!shots) fs.rmSync(tmp, { recursive: true, force: true }); else console.log(`kept: ${tmp}`); }
  console.log(`${failed ? `${failed} FAILED` : "all passed"} in ${Math.round((Date.now() - t0) / 1000)} s`);
  return failed ? 1 : 0;
}

module.exports = { build, ROOT };
if (require.main === module) main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(e); process.exit(1); });
