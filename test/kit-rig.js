// Shared rig for the app kit tests (test3410-test3429; apps/shared/appkit.js, docs/design/ecosystem/AUDIT.md): boots
// Siphon, Corkbark and Leaflitter in Chromium at 412×915 with sample data, the way docs/design/ecosystem/metrics.js does,
// with the same insets in all three (a 32px status bar, a 24px gesture bar), and measures .k-* parts through shadow roots.
// Not a test itself.
//   const R = require("./kit-rig"); const all = await R.openAll(browser); ... await R.closeAll(all);
//   each app: { app, page, k(sel) → box and styles of the first visible match, tab(key) → main|today|log|money|more, toast(msg, undo) }
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
const S = require(ROOT + "/scripts/store-shots.js");
const src = fs.readFileSync(ROOT + "/scripts/phone-sweep-rooms.js", "utf8");
const INIT = src.match(/const INIT = String\.raw`([\s\S]*?)`;\n/)[1];
const INSETS = { t: 32, b: 24, l: 0, r: 0 };
const APPS = ["siphon", "corkbark", "leaflitter"];
const DEEP = `window.__deep = (sel, root = document) => { const out = []; const walk = (r) => { r.querySelectorAll(sel).forEach((e) => out.push(e)); r.querySelectorAll("*").forEach((e) => { if (e.shadowRoot) walk(e.shadowRoot); }); }; walk(root); return out; };
window.__vis = (e) => { if (!e) return false; const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; const c = getComputedStyle(e); return c.visibility !== "hidden" && c.opacity !== "0"; };
window.__k = (sel) => { const e = window.__deep(sel).find(window.__vis); if (!e) return null; const r = e.getBoundingClientRect(), c = getComputedStyle(e);
  return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(innerHeight - r.bottom), right: Math.round(innerWidth - r.right),
    radius: c.borderTopLeftRadius, fontSize: c.fontSize, fontWeight: c.fontWeight, fontFamily: c.fontFamily, color: c.color, bg: c.backgroundColor, border: c.borderTopWidth, shadow: c.boxShadow, borderBottom: c.borderBottomWidth, position: c.position, text: (e.textContent || "").trim().slice(0, 60) }; };
window.__kAll = (sel) => window.__deep(sel).filter(window.__vis).map((e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return { x: Math.round(r.x), w: Math.round(r.width), h: Math.round(r.height), y: Math.round(r.y), radius: c.borderTopLeftRadius, fontSize: c.fontSize, text: (e.textContent || "").trim().slice(0, 40), cls: String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className) }; });`;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp", ".jpg": "image/jpeg" };
function serveDir(WWW) {
  return new Promise((res) => { const s = http.createServer((q, r) => { const p = path.join(WWW, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html")); if (!p.startsWith(WWW) || !fs.existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); }).listen(0, "127.0.0.1", () => res(s)); });
}
let leafWww = null;
// Leaflitter is built into its own folder (never apps/isopod/www, which other tests build at the same time)
function buildLeaf() {
  if (leafWww) return leafWww;
  leafWww = fs.mkdtempSync(path.join(os.tmpdir(), "kit-leaf-"));
  const r = cp.spawnSync(process.execPath, [path.join(ROOT, "apps/isopod/scripts/build.js")], { cwd: ROOT, encoding: "utf8", env: { ...process.env, ISO_WWW: leafWww, ISO_RELEASE: "" } });
  if (r.status !== 0) throw new Error("Leaflitter build failed: " + r.stderr);
  return leafWww;
}
function buildCork() {
  const r = cp.spawnSync(process.execPath, [path.join(ROOT, "apps/reptile/scripts/configure.js")], { cwd: ROOT, encoding: "utf8" });
  if (r.status !== 0) throw new Error("Corkbark configure failed: " + r.stderr);
  return path.join(ROOT, "apps/reptile/www");
}
const insetJs = `(() => { const s = () => { const d = document.documentElement.style; d.setProperty("--sat", "${INSETS.t}px"); d.setProperty("--sab", "${INSETS.b}px"); }; if (document.documentElement) s(); else new MutationObserver((m, o) => { if (document.documentElement) { o.disconnect(); s(); } }).observe(document, { childList: true }); })();`;

async function open(browser, app, { dpr = 1, samples = true, photos = false, noPhoto = [] } = {}) {
  const errors = [];
  let h;
  if (app === "siphon") {
    const srv = await S.serve();
    const o = await S.openApp(browser, `http://127.0.0.1:${srv.address().port}/`, { photos, noPhoto, view: { width: 412, height: 915 }, dpr, init: insetJs, seed: samples });
    h = { ctx: o.ctx, page: o.page, srv };
  } else {
    const WWW = app === "corkbark" ? buildCork() : buildLeaf();
    const srv = await serveDir(WWW);
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true, colorScheme: "dark", locale: "en-US" });
    await ctx.addInitScript(`window.__sweepCond = ${JSON.stringify(INSETS)};`); await ctx.addInitScript(INIT);
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await page.waitForTimeout(800);
    if (samples) { await page.evaluate(DEEP); await page.evaluate((sel) => { const b = window.__deep(sel)[0]; if (b) b.click(); }, app === "corkbark" ? "[data-act=samples]" : "[data-app=samples]"); await page.waitForTimeout(900); }
    h = { ctx, page, srv };
  }
  const page = h.page;
  await page.evaluate(DEEP);
  await page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden"); });
  const api = {
    app, page, errors, ...h,
    k: (sel) => page.evaluate((s) => window.__k(s), sel),
    kAll: (sel) => page.evaluate((s) => window.__kAll(s), sel),
    deep: (sel, fn) => page.evaluate(([s, f]) => { const e = window.__deep(s).find(window.__vis) || window.__deep(s)[0]; return e ? new Function("e", f)(e) : null; }, [sel, String(fn)]),
    click: async (sel, ms = 500) => { const ok = await page.evaluate((s) => { const e = window.__deep(s).find(window.__vis) || window.__deep(s)[0]; if (!e) return false; e.click(); return true; }, sel); if (!ok) throw new Error(`${app}: nothing to tap at ${sel}`); await page.waitForTimeout(ms); },
    wait: (ms) => page.waitForTimeout(ms),
    async tab(key) { const i = ["main", "today", "log", "money", "more"].indexOf(key); await page.evaluate((i) => { const b = window.__deep(".k-nav .k-tab")[i]; if (!b) throw new Error("no tab " + i); b.click(); }, i); await page.waitForTimeout(700); },
    async toast(msg = "✅ Saved: Test", undo = true) { await page.evaluate(([app, msg, undo]) => {
      if (app === "corkbark") { window.__reptileToast(msg, undo ? () => {} : null); return; }
      document.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: msg, ...(undo ? { action: { text: "Undo", action() {} } } : {}) } }));
    }, [app, msg, undo]); await page.waitForTimeout(350); },
    async close() { await h.ctx.close(); h.srv.close(); },
  };
  return api;
}
async function openAll(browser, opts) { const out = {}; for (const a of APPS) out[a] = await open(browser, a, opts); return out; }
async function closeAll(all) { for (const a of Object.values(all)) await a.close(); }
// the same within ±tol px in all three apps
function same(label, vals, tol = 2) {
  const nums = Object.values(vals).map((v) => (typeof v === "string" ? parseFloat(v) : v));
  const ok = nums.every((n) => Number.isFinite(n)) && Math.max(...nums) - Math.min(...nums) <= tol;
  if (!ok) throw new Error(`${label} differs between the apps: ${JSON.stringify(vals)}`);
}
module.exports = { open, openAll, closeAll, same, APPS, ROOT, INSETS };
