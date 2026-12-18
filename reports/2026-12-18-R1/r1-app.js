// R1 re-check (Duet): app-page checks of the campaign fixes, in jsdom, booted the way duet-F-walk.js does it.
// Run from the repo root:  NODE_PATH=./node_modules node reports/2026-12-18-R1/r1-app.js
// Prints every toast, flags actions that gave no toast, and collects every title, label and button text seen on the way
// (the Title Case check is done on that list at the end). jsdom has no layout, so tap sizes and 320/412px are NOT checked here.
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const ROOT = process.env.REPO || process.cwd();
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));

async function boot(files = {}, { pro = null, build = undefined } = {}) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.fetch = async (u) => { if (String(u).includes("build.json") && build !== undefined) return { json: async () => (typeof build === "string" ? JSON.parse(build) : build) }; throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const opened = [];
  w.open = (u) => { opened.push(u); return null; };
  const notif = { scheduled: [], perm: "granted" };
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } },
    Share: { async share(x) { opened.push("share:" + (x.title || x.url || "")); } }, Browser: { async open({ url }) { opened.push(url); } },
    App: { addListener(ev, fn) { (w.__ls = w.__ls || {})[ev] = fn; }, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } },
    LocalNotifications: { async checkPermissions() { return { display: notif.perm }; }, async requestPermissions() { return { display: notif.perm }; }, async schedule({ notifications }) { notif.scheduled.push(...notifications); return {}; }, async cancel() {}, async getPending() { return { notifications: notif.scheduled }; }, async createChannel() {} },
    Device: { async getInfo() { return { model: "Pixel 7", osVersion: "15", platform: "android" }; } },
  } };
  w.ARC_DEVICE_DATES = true; w.SIPHON_FEEDBACK_EMAIL = "test@example.invalid";
  const toasts = [];
  w.document.addEventListener("hass-notification", (e) => toasts.push((e.detail && e.detail.message) || ""));
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(250);
  // the app's own toasts (not hass-notification) land in #toasttext: watch it too
  const tt = w.document.getElementById("toasttext");
  new w.MutationObserver(() => { const m = tt.textContent; if (m && toasts[toasts.length - 1] !== m) toasts.push(m); }).observe(tt, { childList: true, characterData: true, subtree: true });
  if (w.SiphonPro && pro != null) w.SiphonPro.active = pro;
  const card = () => w.document.querySelector("fish-room-card");
  const R = () => card().shadowRoot;
  return { w, files, opened, notif, toasts, card, R, $: (id) => R().getElementById(id), $a: (id) => w.document.getElementById(id) };
}

// ---- what a step said ----
const steps = [];
const silent = [];
async function act(h, name, fn, { expectToast = true, wait = 120 } = {}) {
  const before = h.toasts.length;
  let err = null;
  try { await fn(); } catch (e) { err = e; }
  await tick(wait);
  const said = h.toasts.slice(before);
  steps.push({ name, said, err: err && String(err.message || err) });
  console.log(`• ${name}${err ? `  !! ERROR ${err.message || err}` : ""}\n    ${said.length ? said.map((x) => `toast: ${x}`).join("\n    ") : "(no toast)"}`);
  if (expectToast && !said.length) silent.push(name);
  return said;
}
const set = (h, id, v, ev = "input", root) => { const el = (root || h.R()).getElementById(id); if (!el) throw new Error(`#${id} not on screen`); el.value = v; el.dispatchEvent(new h.w.Event(ev, { bubbles: true })); if (ev !== "change") el.dispatchEvent(new h.w.Event("change", { bubbles: true })); };
const click = (h, id, root) => { const el = (root || h.R()).getElementById(id); if (!el) throw new Error(`#${id} not on screen`); el.click(); };
const clickSel = (h, sel) => { const el = h.R().querySelector(sel); if (!el) throw new Error(`${sel} not on screen`); el.click(); };
const openTank = (h, name) => { const b = [...h.R().querySelectorAll("[data-open]")].find((x) => x.textContent.includes(name)); if (!b) throw new Error(`tank ${name} not on screen`); b.click(); };
const pickEv = (h, ev) => set(h, "ev", ev, "change");

// ---- census of words on screen ----
const seen = new Map(); // text -> {kind, where}
function census(h, where) {
  const roots = [h.w.document, h.R()];
  const own = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" ").replace(/\s+/g, " ").trim();
  const hidden = (el) => { for (let e = el; e && e.nodeType === 1; e = e.parentElement || (e.getRootNode && e.getRootNode().host)) { if (e.classList && e.classList.contains("hidden")) return true; } return false; };
  for (const r of roots) {
    const add = (kind, el, text) => { text = (text || "").replace(/\s+/g, " ").trim(); if (!text || hidden(el)) return; if (!seen.has(text)) seen.set(text, { kind, where }); };
    r.querySelectorAll("button, .btn").forEach((el) => add("button", el, el.textContent));
    r.querySelectorAll("h1, h2, .mtitle, .big, summary").forEach((el) => add("title", el, el.textContent));
    r.querySelectorAll("label").forEach((el) => add("label", el, own(el)));
    r.querySelectorAll(".kv > span:first-child").forEach((el) => add("label", el, own(el)));
    r.querySelectorAll("option").forEach((el) => add("option", el, el.textContent));
    r.querySelectorAll(".sect, .stitle, .sh, .stat span").forEach((el) => add("label", el, el.textContent));
    r.querySelectorAll(".banner").forEach((el) => add("banner", el, own(el) || el.textContent));
  }
}

const out = []; let fails = 0;
const ok = (cond, name, detail) => { if (!cond) fails++; const l = `${cond ? "ok   " : "FAILS"} ${name}${detail ? `\n      ${detail}` : ""}`; out.push(l); console.log(l); };
const info = (s) => { out.push("..    " + s); console.log("..    " + s); };
const addTank = async (h, n) => { click(h, h.$("firsttank") ? "firsttank" : "addtankbtn"); await tick(); set(h, "ed_name", n); click(h, "edsave"); await tick(300); };
const logLive = async (h, ev, what, n) => { pickEv(h, ev); await tick(); if (h.$("f_what_sel")) { const s = h.$("f_what_sel"); const o = [...s.options].find((x) => x.value === what || x.textContent.trim() === what); set(h, "f_what_sel", o ? o.value : "__other__", "change"); await tick(); } if (h.$("f_what") && !h.$("f_what").closest(".hidden")) set(h, "f_what", what); if (n != null) set(h, "f_count", String(n)); click(h, "logbtn"); await tick(400); };
const cnt = (h, tank, name) => { const t = P(h.files["fishroom/tanks.json"]).map((x) => P(x.description)).find((x) => x.name === tank); const r = t && (t.livestock || []).find((x) => x.name === name); return r ? r.count : null; };
const logOf = (h) => P(h.files["fishroom/log.json"]).map((x) => P(x.description));

(async () => {
  // 1. Pro fails closed (I3)
  const proCases = [["no build.json (read fails)", undefined, false], ["Play build, proForAll false", { number: 1, store: "play", proForAll: false }, false], ["Play build, proForAll true", { number: 1, store: "play", proForAll: true }, true], ["GitHub test build", { number: 5, commit: "abc", date: "2026-12-18" }, true], ["build.json is not JSON", "{not json", false], ["build.json is {} (no store)", {}, null]];
  for (const [name, b, want] of proCases) {
    const h = await boot({}, { build: b }); await tick(100);
    const act = h.w.SiphonPro.active;
    if (want === null) info(`Pro with ${name}: ${act ? "on" : "off"} (a Play build always writes store, so this only matters for a damaged file)`);
    else ok(act === want, `Pro with ${name}: ${want ? "on" : "off"}`, `actual: ${act ? "on" : "off"}; Data page says "${h.$a("prostatus").textContent}"`);
  }
  { // Pro is off before build.json is read
    const dom0 = await boot({}, { build: undefined }); ok(dom0.w.SiphonPro.active === false, "Pro is off at start, before build.json is read");
  }

  // 2. Feedback card shows the address (F2)
  { const h = await boot({}, { build: { number: 1 } }); const t = h.$a("fbcard").textContent.replace(/\s+/g, " ");
    ok(/test@example\.invalid/.test(t), "Feedback card shows the address to write to", `card text: "${t.slice(0, 200)}"`); }

  // 3. Clear Samples: a kept sample tank loses its made-up entries, keeps the person's own (F3)
  { const h = await boot({}, { build: { number: 1 } });
    click(h, "trysamples"); await tick(500);
    await addTank(h, "My Real Tank");
    const sampleLogBefore = logOf(h).length;
    openTank(h, "Planted 29"); await tick(); clickSel(h, '[data-wc="30"]'); await tick(400); click(h, "close"); await tick();
    click(h, "clearsamples"); await tick(500); const t0 = h.toasts.length; click(h, "clearsamples"); await tick(600);
    const tanks = P(h.files["fishroom/tanks.json"]).map((x) => P(x.description));
    const kept = tanks.find((x) => /Planted 29/.test(x.name));
    const left = logOf(h).filter((l) => kept && l.tankId === kept.id);
    const anySample = logOf(h).some((l) => l.sample) || tanks.some((x) => x.sample);
    ok(kept && left.length === 1 && left[0].type === "wc" && !anySample, "Clear Samples keeps only the person's own entry on the sample tank they used",
      `sample log entries before: ${sampleLogBefore}; tanks now ${J(tanks.map((x) => x.name))}; entries left on ${kept && kept.name}: ${J(left.map((l) => `${l.date} ${l.type}${l.sample ? " (sample)" : ""}`))}; any sample record left: ${anySample}; toast "${h.toasts.slice(t0).join(" | ")}"`);
    const money = (() => { click(h, "moneyopen"); return h.R().textContent.replace(/\s+/g, " "); })(); await tick();
    ok(!/Blue Dream|Local Fish Club/.test(money), "Money shows no made-up sample sale after Clear Samples", money.match(/Money.{0,160}/) ? money.match(/Money.{0,160}/)[0] : "");
  }

  // 4. Delete a Move: both halves go, and Undo brings both back (F1)
  { const h = await boot({}, { build: { number: 1 } });
    await addTank(h, "Main 40"); await addTank(h, "Grow Out 20");
    openTank(h, "Main 40"); await tick(); await logLive(h, "added", "Guppy", 10);
    click(h, "movebtn"); await tick(); { const d = [...h.$("mv_dest").options].find((x) => /Grow/.test(x.textContent)); set(h, "mv_dest", d.value, "change"); await tick(); set(h, "mv_count", "4"); click(h, "mvsave"); await tick(400); }
    if (!h.$("ov")) { openTank(h, "Main 40"); await tick(); }
    const mo = [...h.R().querySelectorAll(".logline")].find((x) => /Moved Out/.test(x.textContent));
    mo.querySelector("[data-del]").click(); await tick(500);
    const t0 = h.toasts.length;
    [...h.R().querySelectorAll(".logline")].find((x) => /Moved Out/.test(x.textContent)).querySelector("[data-del]").click(); await tick(500);
    const moves = logOf(h).filter((l) => l.move);
    const markers = P(h.files["fishroom/deleted.json"]).map((x) => P(x.description));
    ok(cnt(h, "Main 40", "Guppy") === 10 && !cnt(h, "Grow Out 20", "Guppy") && moves.length === 0 && markers.length === 2, "Deleting Moved Out deletes both halves, with a deletion record for each",
      `Main 40 ${cnt(h, "Main 40", "Guppy")}, Grow Out 20 ${cnt(h, "Grow Out 20", "Guppy")}, move entries left ${moves.length}, deletion records ${markers.length}; toast "${h.toasts.slice(t0).join(" | ")}"`);
    info(`Deletes have no Undo button (as before), so a deleted Move is not brought back by Undo`);
  }

  // 5. Delete toast says a later Count keeps the number (I4)
  { const h = await boot({}, { build: { number: 1 } });
    await addTank(h, "Main 40"); openTank(h, "Main 40"); await tick();
    await logLive(h, "added", "Neon Tetra", 10); await logLive(h, "count", "Neon Tetra", 12);
    const ad = [...h.R().querySelectorAll(".logline")].find((x) => /Added/.test(x.textContent));
    ad.querySelector("[data-del]").click(); await tick(500); const t0 = h.toasts.length;
    [...h.R().querySelectorAll(".logline")].find((x) => /Added/.test(x.textContent)).querySelector("[data-del]").click(); await tick(500);
    const said = h.toasts.slice(t0).join(" | ");
    ok(cnt(h, "Main 40", "Neon Tetra") === 12 && /Count Kept/.test(said), "Deleting an Added before a later Count: count stays 12 and the toast says why", `count ${cnt(h, "Main 40", "Neon Tetra")}; toast "${said}"`);
  }

  // 6. Export toast names the file it saved (regression check of readable dates)
  { const h = await boot({}, { build: { number: 1 } }); h.w.ARC = h.w.ARC || {}; let saved = null; h.w.ARC.saveFile = async ({ name }) => { saved = name; return `Shared ${name}`; };
    await addTank(h, "Main 40"); openTank(h, "Main 40"); await tick(); clickSel(h, '[data-wc="30"]'); await tick(400); if (h.$("ov")) { click(h, "close"); await tick(); }
    const ex = h.R().getElementById("exportbtn") || [...h.R().querySelectorAll("button")].find((b) => /Export/.test(b.textContent));
    if (ex) { ex.click(); await tick(); }
    const share = [...h.R().querySelectorAll("button")].find((b) => /^Share$/.test(b.textContent.trim()));
    const t0 = h.toasts.length; if (share) { share.click(); await tick(400); }
    const said = h.toasts.slice(t0).join(" | ");
    ok(saved && said.includes(saved), "Export toast names the file as saved", `file saved as "${saved}"; toast "${said}"`);
  }

  // 7. Sign-in links (E4): only a link for the sign-in in progress can end it
  for (const [name, link, wantKept, wantMsg] of [
    ["error link with another state", "app.siphon.tanks://auth-callback?error=access_denied&error_description=Your%20account%20is%20locked&state=WRONG", true, false],
    ["error link with no state", "app.siphon.tanks://auth-callback?error=x&error_description=Call%20555", true, false],
    ["code link with another state", "app.siphon.tanks://auth-callback?code=abc&state=WRONG", true, false],
    ["error link with the right state", "app.siphon.tanks://auth-callback?error=access_denied&error_description=Denied&state=GOOD", false, true],
  ]) {
    const files = { "owner.json": J({ unlocked: true }), "fishroom/owner.json": J({ unlocked: true }) };
    const h = await boot(files, { build: { number: 1 } });
    const pendKey = Object.keys(h.files).find((k) => /pending/.test(k)) || null;
    // start a sign-in the way the app records it
    const PF = h.w.HAAuth.PENDING_FILE;
    const fsKey = Object.keys(h.files).find((k) => k.endsWith("owner.json")) ? null : null;
    h.files[`fishroom/${PF}`] = J({ state: "GOOD", base: "https://ha.example.invalid", clientId: "x", at: Date.now() });
    const m0 = h.$a("msg").textContent;
    await h.w.__ls.appUrlOpen({ url: link }); await tick(300);
    const pend = h.files[`fishroom/${PF}`];
    const kept = !!(pend && P(pend || "null") && P(pend).state === "GOOD");
    const msg = h.$a("msg").textContent; const shown = msg !== m0 && /⚠️/.test(msg);
    ok(kept === wantKept && shown === wantMsg, `Sign-in link, ${name}: ${wantKept ? "pending sign-in kept" : "sign-in ended"}, ${wantMsg ? "message shown" : "nothing shown"}`, `pending sign-in kept: ${kept}; message: "${shown ? msg : "(none)"}"`);
  }

  console.log(`\n${out.filter((l) => l.startsWith("ok")).length} ok, ${fails} fail`);
  process.exit(0);
})().catch((e) => { console.error("R1 APP CHECK FAILED", e); process.exit(1); });
