// Ecosystem metrics: boots Siphon, Corkbark and Leaflitter at 412x915 with sample data and measures the shared parts (app bar,
// title, header button, tab bar, FAB, list row, chip, primary button, toast, Add sheet). Prototype of the per-step kit test
// in AUDIT.md. Writes docs/design/ecosystem/metrics.json.   node docs/design/ecosystem/metrics.js
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), http = require("http"), cp = require("child_process");
const ROOT = require("path").join(__dirname, "../../..");
const S = require(ROOT + "/scripts/store-shots.js");
const src = fs.readFileSync(ROOT + "/scripts/phone-sweep-rooms.js", "utf8");
const INIT = src.match(/const INIT = String\.raw`([\s\S]*?)`;\n/)[1];
const DEEP = `window.__deep = (sel, root = document) => { const out = []; const walk = (r) => { r.querySelectorAll(sel).forEach((e) => out.push(e)); r.querySelectorAll("*").forEach((e) => { if (e.shadowRoot) walk(e.shadowRoot); }); }; walk(root); return out; };`;
function serveDir(WWW) { const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp", ".jpg": "image/jpeg" };
  return new Promise((res) => { const s = http.createServer((q, r) => { const p = path.join(WWW, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html")); if (!p.startsWith(WWW) || !fs.existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); }).listen(0, "127.0.0.1", () => res(s)); }); }
async function open(browser, app) {
  if (app === "siphon") { const srv = await S.serve(); const h = await S.openApp(browser, `http://127.0.0.1:${srv.address().port}/`, { photos: false }); await h.page.addScriptTag({ content: DEEP }); return { ...h, srv }; }
  const WWW = path.join(ROOT, app === "corkbark" ? "apps/reptile/www" : "apps/isopod/www");
  cp.execFileSync(process.execPath, [path.join(ROOT, app === "corkbark" ? "apps/reptile/scripts/configure.js" : "apps/isopod/scripts/build.js")], { stdio: "ignore" });
  const srv = await serveDir(WWW);
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.addInitScript(`window.__sweepCond = ${JSON.stringify({ t: 32, b: 24, l: 0, r: 0 })};`); await ctx.addInitScript(INIT); await ctx.addInitScript(DEEP);
  const page = await ctx.newPage(); await page.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await page.waitForTimeout(800);
  await page.evaluate((sel) => { const b = window.__deep(sel)[0]; b && b.click(); }, app === "corkbark" ? "[data-act=samples]" : "[data-app=samples]");
  await page.waitForTimeout(900);
  return { ctx, page, srv };
}


const SEL = {
 siphon: { bar: ".appbar", title: "#apptitle", hbtn: "#searchbtn", nav: "#appnav", navbtn: "#appnav button", navicon: "#appnav button svg, #appnav button img", navlabel: "#appnav button span:last-child", fab: "#appfab", row: "button.tr", chip: ".chip, .fchip, [data-grp]", card: ".trows" , prim: null },
 corkbark: { bar: "header.appbar", title: "#ptitle", hbtn: ".tbtn.icon", nav: "nav.nav", navbtn: "nav.nav button", navicon: "nav.nav .ni", navlabel: "nav.nav button span:last-child", fab: ".fab", row: "button.acard", chip: ".fchips button", card: ".card.samplebar", prim: ".samplebar button" },
 leaflitter: { bar: ".iso-bar", title: ".iso-bar h1", hbtn: "#searchbtn", nav: "nav.iso-nav", navbtn: "nav.iso-nav button", navicon: "nav.iso-nav .ic", navlabel: "nav.iso-nav button span:last-child", fab: "#isofab", row: ".tile", chip: null, card: ".iso-card.iso-sample", prim: ".iso-sample button" },
};
const M = `window.__m = (sel) => { const e = window.__deep(sel).find((x) => x.getBoundingClientRect().height > 0); if (!e) return "none"; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return { sel, y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), font: c.fontWeight + " " + c.fontSize + " " + c.fontFamily.split(",")[0], color: c.color, bg: c.backgroundColor, radius: c.borderRadius, border: c.borderTopWidth + " " + c.borderTopColor, text: (e.textContent || "").trim().slice(0, 30) }; };`;
const P = {
 siphon: { toast: async (p) => p.evaluate(() => document.querySelector("fish-room-card")._toast("✅ Saved: Test")), tsel: "#toast", chip: "#tanks button:not(.tr)", open: async (p) => p.evaluate(() => window.__deep("#addtankbtn")[0].click()), sheet: [".sheet, .modal, #ov .mbox, .ovbox, .fullform", "h2, .mtitle, #ov h1", "#ov button.primary, button.primary, .btn.pri"] },
 corkbark: { toast: async (p) => p.evaluate(() => { const t = document.getElementById("toast"); document.getElementById("toastmsg").textContent = "✅ Saved: Test"; t.classList.remove("hidden"); }), tsel: "#toast", open: async (p) => p.evaluate(() => window.__deep("[data-act=addanimal]")[0].click()), sheet: [".sheet", ".sheet h2", ".sheet [data-act=save]"] },
 leaflitter: { toast: async (p) => p.evaluate(() => document.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: "✅ Saved: Test" } }))), tsel: "#toast", open: async (p) => p.evaluate(() => window.__deep("#addbtn")[0].click()), sheet: [".modal, .iso-modal, .overlay > div", ".modal h2, .overlay h2", ".overlay button.primary, .overlay .btn.acc, .overlay button[id*=save], .overlay #newadd"] },
};
(async () => { const b = await chromium.launch(); const all = {};
  for (const app of ["siphon", "corkbark", "leaflitter"]) { const h = await open(b, app), p = h.page; await p.addScriptTag({ content: M });
    const o = await p.evaluate((S) => { const o = {}; for (const [k, s] of Object.entries(S)) o[k] = s ? window.__m(s) : null; return o; }, SEL[app]);
    await p.waitForTimeout(4500); await P[app].toast(p); await p.waitForTimeout(400);
    o.toast = await p.evaluate((s) => window.__m(s), P[app].tsel);
    await P[app].open(p); await p.waitForTimeout(900);
    [o.sheet, o.sheetTitle, o.sheetPrimary] = await p.evaluate((a) => a.map((s) => window.__m(s)), P[app].sheet);
    all[app] = o; await h.ctx.close(); h.srv.close(); }
  fs.writeFileSync(path.join(__dirname, "metrics.json"), JSON.stringify(all, null, 1)); console.log("wrote metrics.json"); await b.close(); })();
