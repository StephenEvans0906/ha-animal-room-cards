// iPhone screen sweep (test711, docs/launch/iphone-sweep.md): the keyboard and bottom sheets. On an iPhone the keyboard doesn't
// make the page shorter, so the Log sheet (Several Tanks → Water Change, its Percent box) stayed at the bottom of the screen,
// behind the keyboard, on both the SE and the Pro Max. ios.js now sets --kb (how much of the page the keyboard covers, from the
// visual viewport) and brings the box being typed in into view; a bottom sheet lifts by --kb (applayout.js).
// 1) ios.js, in jsdom with a pretend visual viewport. 2) In Chromium at an SE's size: with --kb set, the Log sheet's Percent box
// and its Log button are above the keyboard; without it, the sheet is where it always was.
const assert = require("assert");
const { JSDOM } = require("jsdom");
const IOS = require("../app/www/ios.js");
(async () => {
  // 1) --kb follows the keyboard
  const dom = new JSDOM(`<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"></head><body><input id="a"></body></html>`, { pretendToBeVisual: true });
  const w = dom.window, d = w.document;
  Object.defineProperty(w, "innerHeight", { value: 667, configurable: true });
  const vv = new w.EventTarget(); vv.height = 667; vv.offsetTop = 0; w.visualViewport = vv;
  let scrolled = 0; w.HTMLElement.prototype.scrollIntoView = function () { scrolled++; };
  w.requestAnimationFrame = (f) => f();
  IOS.page(d); IOS.page(d); // (twice: one listener)
  const kb = () => d.documentElement.style.getPropertyValue("--kb");
  const set = (h, top) => { vv.height = h; vv.offsetTop = top; vv.dispatchEvent(new w.Event("resize")); };
  d.getElementById("a").focus();
  set(364, 0); assert.strictEqual(kb(), "303px", "keyboard up: --kb is what it covers"); assert.strictEqual(scrolled, 1, "the box being typed in is brought into view");
  set(339, 234); assert.strictEqual(kb(), "94px", "iOS moved the view itself: only the rest");
  set(640, 0); assert.strictEqual(kb(), "0px", "a small bar is not a keyboard");
  set(667, 0); assert.strictEqual(kb(), "0px", "keyboard down");

  // 2) the Log sheet above the keyboard
  let chromium, S;
  try { ({ chromium } = require("playwright")); S = require("../scripts/store-shots.js"); } catch (e) { console.log("test711 ok (no Playwright: part 2 skipped)"); process.exit(0); }
  const srv = await S.serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch();
  try {
    const h = await S.openApp({ newContext: (o) => b.newContext({ ...o, viewport: { width: 375, height: 667 }, deviceScaleFactor: 1 }) }, url, { photos: false });
    const p = h.page, C = (sel) => p.evaluate((sel) => document.querySelector("fish-room-card").shadowRoot.querySelector(sel).click(), sel);
    await p.click("#nav_tanks"); await h.wait(300);
    await C("#appfab"); await h.wait(300); await C("#logmulti"); await h.wait(200); await C("#logall"); await h.wait(200); await C('[data-logkind="wc"]'); await h.wait(400);
    const at = () => p.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot, i = R.getElementById("lm_pct"), g = R.getElementById("lmgo"); return { box: i.getBoundingClientRect().bottom, go: g.getBoundingClientRect().bottom }; });
    const before = await at();
    assert.ok(before.box > 667 - 303, `without the keyboard the sheet sits low (${before.box})`);
    await p.evaluate(() => document.documentElement.style.setProperty("--kb", "303px")); await h.wait(200);
    const up = await at();
    assert.ok(up.box <= 667 - 303 && up.go <= 667 - 303 + 1, `keyboard up: Percent (${up.box}) and Log For (${up.go}) above it (${667 - 303})`);
    await p.evaluate(() => document.documentElement.style.setProperty("--kb", "0px")); await h.wait(200);
    assert.ok(Math.abs((await at()).box - before.box) < 1, "keyboard down: back where it was");
    await h.ctx.close();
  } finally { await b.close(); srv.close(); }
  console.log("test711 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
