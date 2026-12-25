// Screen reader checks (TalkBack / VoiceOver), automated: every main screen and popup of Siphon, Corkbark and Leaflitter
// through axe-core plus scripts/device/a11y-page.js (names on buttons and inputs, icons labelled or hidden, headings,
// focus inside an open popup and the page behind it hidden, focus back on the opener after Back, toasts announced, the
// bottom tabs saying which is selected). Reaches the screens the way the phone sweeps do (phone-sweep-page.js scenes for
// Siphon, phone-sweep-scenes-<app>.js for the room apps).
//   node scripts/device/a11y.js [siphon|corkbark|leaflitter|all] [--json=out.json] [--only=a,b] [--headings]
// Prints the problems per scene; exit 1 when any is found (it is also a report: --report-only exits 0).
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.join(__dirname, "..", "..");
const arg = (k) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : ""; };
const pos = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const APPS = !pos[0] || pos[0] === "all" ? ["siphon", "corkbark", "leaflitter"] : [pos[0]];
const ONLY = arg("only").split(",").filter(Boolean);
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const PAGE = fs.readFileSync(path.join(__dirname, "a11y-page.js"), "utf8");
// the room sweeps' phone shell and page helpers, read from scripts/phone-sweep-rooms.js (one copy of them)
const ROOMS = fs.readFileSync(path.join(ROOT, "scripts", "phone-sweep-rooms.js"), "utf8");
const raw = (name) => { const m = new RegExp("const " + name + " = String\\.raw`([\\s\\S]*?)`;\\n").exec(ROOMS); if (!m) throw new Error("phone-sweep-rooms.js: no " + name); return m[1]; };
const INIT = raw("INIT"), AUDIT = raw("AUDIT");

const report = {};
const note = (app, scene, list) => { const k = `${app}/${scene}`; report[k] = (report[k] || []).concat(list); };

async function check(page, app, scene, popupOpen) {
  await page.addScriptTag({ content: AXE }).catch(() => {});
  await page.addScriptTag({ content: PAGE }).catch(() => {});
  const list = await page.evaluate((o) => window.__a11y(o), { popupOpen }).catch((e) => [{ kind: "error", msg: String(e.message || e) }]);
  note(app, scene, list);
  // --headings: the scene's heading outline (level and text, shadow roots included), to see where a level skips
  if (process.argv.includes("--headings")) {
    const hs = await page.evaluate(() => { const out = []; const walk = (r) => r.querySelectorAll("*").forEach((e) => { if (e.shadowRoot) walk(e.shadowRoot); const lv = /^H[1-6]$/.test(e.tagName) ? +e.tagName[1] : e.getAttribute("role") === "heading" ? +e.getAttribute("aria-level") || 2 : 0; if (lv && e.getClientRects().length && !e.closest("[aria-hidden=true]")) out.push("  ".repeat(lv - 1) + "h" + lv + " " + (e.textContent || "").trim().slice(0, 50)); }); walk(document); return out; }).catch(() => []);
    console.log(`-- ${app}/${scene} headings:\n` + hs.join("\n"));
  }
}

async function siphon(browser) {
  const S = require("../store-shots.js");
  const srv = await S.serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const h = await S.openApp(browser, url, { photos: false });
  await h.page.addScriptTag({ content: fs.readFileSync(path.join(ROOT, "scripts", "phone-sweep-page.js"), "utf8") });
  await check(h.page, "siphon", "tanks", false);
  const names = (await h.page.evaluate(() => window.__PS.names)).filter((n) => !ONLY.length || ONLY.includes(n));
  for (const n of names) {
    const r = await h.page.evaluate((n) => window.__PS.run(n), n);
    if (r.error) { note("siphon", n, [{ kind: "skipped", msg: r.error }]); continue; }
    await h.page.waitForTimeout(250);
    await check(h.page, "siphon", n, (r.layers || []).length > 0);
  }
  await h.ctx.close(); srv.close();
}

async function room(browser, app) {
  const WWW = app === "corkbark" ? path.join(ROOT, "apps/reptile/www") : path.join(ROOT, "apps/isopod/www");
  cp.execFileSync(process.execPath, [path.join(ROOT, app === "corkbark" ? "apps/reptile/scripts/configure.js" : "apps/isopod/scripts/build.js")], { stdio: "ignore" });
  const http = require("http"), TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp" };
  const srv = await new Promise((res) => { const s = http.createServer((q, r) => { const p = path.join(WWW, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html")); if (!p.startsWith(WWW) || !fs.existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); }).listen(0, "127.0.0.1", () => res(s)); });
  const url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const C = { tag: "base", width: 412, height: 915, t: 32, b: 24, l: 0, r: 0, full: true };
  const ctx = await browser.newContext({ viewport: { width: C.width, height: C.height }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(`window.__sweepCond = ${JSON.stringify(C)};`); await ctx.addInitScript(INIT); await ctx.addInitScript(AUDIT);
  const page = await ctx.newPage();
  const SC = require(`../phone-sweep-scenes-${app}.js`);
  const H = {
    page, C, LONG: "Rainforest Blackwater Biotope Display Tank", LONGSP: "Porcellio Scaber Orange Dalmatian", url,
    wait: (ms = 250) => page.waitForTimeout(ms),
    async tap(sel, text) { const ok = await page.evaluate(([sel, text]) => { const els = window.__sweepDeep(sel).filter((e) => e.getBoundingClientRect().height > 0 && (!text || (e.textContent || "").includes(text))); if (!els.length) return false; els[0].scrollIntoView({ block: "center" }); els[0].click(); return true; }, [sel, text || ""]); await page.waitForTimeout(260); return ok; },
    async has(sel, text) { return page.evaluate(([sel, text]) => window.__sweepDeep(sel).some((e) => e.getBoundingClientRect().height > 0 && (!text || (e.textContent || "").includes(text))), [sel, text || ""]); },
    async back() { await page.evaluate(() => window.__sweepBacks.forEach((f) => f({ canGoBack: false }))); await page.waitForTimeout(300); },
    async fresh(state) { await page.goto(url); await page.evaluate(() => localStorage.clear()); await page.goto(url); await page.waitForTimeout(700); if (state) await SC.setup(H, state); },
  };
  let state = null;
  for (const s of SC.scenes(H).filter((s) => !ONLY.length || ONLY.includes(s.name))) {
    const want = s.state || "samples";
    try {
      if (want !== state || s.fresh) { await H.fresh(want); state = want; } else await SC.home(H);
      const reached = await s.go(H);
      if (reached === false) { note(app, s.name, [{ kind: "skipped", msg: "couldn't reach it" }]); continue; }
      await page.waitForTimeout(350);
      const popup = await page.evaluate(() => window.__sweepAudit().popup);
      // the opener, to see focus come back to it after Back
      await check(page, app, s.name, !!popup);
      if (popup && s.back !== false) {
        await H.back();
        const after = await page.evaluate(() => { let a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; const still = window.__sweepAudit().popup; return { body: !a || a === document.body || a === document.documentElement, still: !!still }; });
        if (!after.still && after.body) note(app, s.name, [{ kind: "focus-return", msg: "after Back closed the popup, focus went to the page body, not back to what opened it" }]);
      }
    } catch (e) { note(app, s.name, [{ kind: "error", msg: String(e.message || e).slice(0, 200) }]); state = null; }
  }
  await ctx.close(); srv.close();
}

(async () => {
  const browser = await chromium.launch();
  try { for (const a of APPS) { if (a === "siphon") await siphon(browser); else await room(browser, a); } } finally { await browser.close(); }
  let n = 0; const kinds = {};
  for (const [k, list] of Object.entries(report)) {
    const real = list.filter((x) => x.kind !== "skipped");
    n += real.length; real.forEach((x) => { kinds[x.kind] = (kinds[x.kind] || 0) + 1; });
    if (list.length) console.log(`${k}:\n` + list.map((x) => `  ${x.kind}${x.impact ? " (" + x.impact + ")" : ""}: ${x.msg}${x.el ? "  [" + x.el + "]" : ""}`).join("\n"));
  }
  console.log(`\n${Object.keys(report).length} scenes, ${n} problems: ${JSON.stringify(kinds)}`);
  if (arg("json")) fs.writeFileSync(arg("json"), JSON.stringify(report, null, 1));
  process.exit(n && !process.argv.includes("--report-only") ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
