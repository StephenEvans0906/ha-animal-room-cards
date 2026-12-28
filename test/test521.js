// Redesign B (test521), in Chromium: a phone that unfolds (or turns) while Siphon is open. The window goes from 412x915
// to 900x1000 and back, on Tanks, Money and an open tank page; after each change the bottom bar sits at the bottom of
// the new window (Tanks, Money), the page reaches down to it (nothing is laid out at the old size), and the bar's
// measured height still matches what the pages leave for it. Unfolded (840+ wide, 500+ tall) the bar is a rail on the
// left instead (docs/launch/fold-tablet.md): the pages sit beside it and reach the bottom.
const assert = require("assert");
let S, chromium;
try { ({ chromium } = require("playwright")); S = require("../scripts/store-shots.js"); } catch (e) { console.log("test521 skipped: no Playwright"); process.exit(0); }
(async () => {
  const srv = await S.serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch();
  try {
    const h = await S.openApp({ newContext: (o) => b.newContext({ ...o, viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 }) }, url, { photos: false });
    const p = h.page;
    const look = (where) => p.evaluate((where) => {
      const nav = document.getElementById("appnav"), n = nav.getBoundingClientRect(), out = { where, vh: innerHeight, vw: innerWidth };
      out.navShown = getComputedStyle(nav).visibility !== "hidden";
      out.navBottom = Math.round(n.bottom); out.navW = Math.round(n.width);
      out.navh = parseFloat(getComputedStyle(document.body).getPropertyValue("--navh")); out.navReal = Math.round(n.height);
      const R = document.querySelector("fish-room-card").shadowRoot, ov = R.getElementById("ov");
      if (ov) { const r = ov.getBoundingClientRect(); out.ov = [Math.round(r.top), Math.round(r.bottom), Math.round(r.width)]; }
      const card = R.querySelector("ha-card").getBoundingClientRect(); out.cardH = Math.round(card.height); out.cardW = Math.round(card.width);
      return out;
    }, where);
    const ok = (s, w, hgt, tab) => {
      assert.strictEqual(s.vw, w); assert.strictEqual(s.vh, hgt);
      if (w >= 840 && hgt >= 500) { // (unfolded: the rail on the left, nothing kept at the bottom; a tank page beside the list: test821)
        assert.ok(s.navShown && s.navReal === hgt && s.navW >= 80 && s.navW <= 100 && s.navh === 0, `${s.where}: the rail (${JSON.stringify(s)})`);
        if (s.ov) assert.ok(Math.abs(s.ov[1] - hgt) <= 1 && s.ov[2] >= 300 && s.ov[2] <= w - s.navW, `${s.where}: the page beside the rail, down to the bottom (${JSON.stringify(s)})`);
        else assert.ok(s.cardH >= hgt - 1 && s.cardW === w - s.navW, `${s.where}: the page fills the window beside the rail (${JSON.stringify(s)})`);
        return;
      }
      if (tab) {
        assert.ok(s.navShown && Math.abs(s.navBottom - hgt) <= 1 && s.navW === w, `${s.where}: the bar at the bottom, full width (${JSON.stringify(s)})`);
        assert.ok(Math.abs(s.navh - s.navReal) <= 1, `${s.where}: the bar's height is measured again (${s.navh} vs ${s.navReal})`);
      }
      if (s.ov) assert.ok(s.ov[2] === w && Math.abs(s.ov[1] - (tab ? hgt - s.navReal : hgt)) <= 1, `${s.where}: the page fills the window down to ${tab ? "the bar" : "the bottom"} (${JSON.stringify(s)})`);
      else assert.ok(s.cardH >= hgt - 1 && s.cardW === w, `${s.where}: the page fills the window (${JSON.stringify(s)})`);
    };
    const sizes = [[412, 915], [900, 1000], [412, 915]];
    await p.click("#nav_tanks"); await h.wait(400);
    for (const [w, hgt] of sizes) { await p.setViewportSize({ width: w, height: hgt }); await h.wait(400); ok(await look(`Tanks ${w}x${hgt}`), w, hgt, true); }
    await p.click("#nav_money"); await h.wait(500);
    for (const [w, hgt] of sizes) { await p.setViewportSize({ width: w, height: hgt }); await h.wait(400); ok(await look(`Money ${w}x${hgt}`), w, hgt, true); }
    await p.click("#nav_tanks"); await h.wait(400);
    await p.evaluate(() => document.querySelector("fish-room-card").shadowRoot.querySelector("[data-open]").click()); await h.wait(500);
    for (const [w, hgt] of sizes) { await p.setViewportSize({ width: w, height: hgt }); await h.wait(400); ok(await look(`a tank page ${w}x${hgt}`), w, hgt, true); } // (the tab bar stays under a tank page: kit polish, test3540)
    console.log("test521 ok");
  } finally { await b.close(); srv.close(); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
