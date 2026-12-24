// Fold and tablet tests (test820-822): the store-shots app (real app/www and card, pretend Capacitor shell, sample
// tanks) in Chromium at a given size, and a few measurements the tests share.
let S, chromium;
try { ({ chromium } = require("playwright")); S = require("../scripts/store-shots.js"); } catch (e) { S = null; }
async function rig(name, view, fn) {
  if (!S) { console.log(`${name} skipped: no Playwright`); process.exit(0); }
  const srv = await S.serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch();
  try {
    const open = async (v = view) => {
      const h = await S.openApp({ newContext: (o) => b.newContext({ ...o, viewport: v, deviceScaleFactor: 1 }) }, url, { photos: false });
      h.R = (sel) => h.page.locator("fish-room-card").locator(sel);
      h.ev = (f, a) => h.page.evaluate(f, a);
      h.until = async (f, a, what = "condition") => { for (let i = 0; i < 40; i++) { if (await h.page.evaluate(f, a)) return; await h.wait(50); } throw new Error("timed out: " + what); };
      h.nav = () => h.page.evaluate(() => { const n = document.getElementById("appnav").getBoundingClientRect(); const cs = getComputedStyle(document.body);
        return { x: n.left, y: n.top, w: n.width, h: n.height, vw: innerWidth, vh: innerHeight, navh: parseFloat(cs.getPropertyValue("--navh")) || 0, cover: document.body.classList.contains("navcover"), inert: document.getElementById("appnav").hasAttribute("inert"), vis: getComputedStyle(document.getElementById("appnav")).visibility }; });
      h.box = (sel) => h.page.evaluate((sel) => { const R = document.querySelector("fish-room-card").shadowRoot, e = R.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, sel);
      h.cols = (sel) => h.page.evaluate((sel) => { const R = document.querySelector("fish-room-card").shadowRoot, g = R.querySelector(sel); return g ? getComputedStyle(g).gridTemplateColumns.split(" ").length : 0; }, sel);
      return h;
    };
    await fn(open);
  } finally { await b.close(); srv.close(); }
}
module.exports = { rig };
