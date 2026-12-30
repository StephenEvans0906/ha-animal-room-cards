// First Five Minutes (test495): every first-run screen on a small 5-inch phone (360×640) at Android font scale 1.0 and
// 2.0 (1.3 in test496) (text-size-adjust in Chromium, as the WebView's text zoom): welcome, the three setup steps (with a Popular Pick
// and How Many), the Ready screen, the tour and the first-entry moment. Nothing sticks out sideways, clips its text or is
// a tap target under 36 px; the tour's bubble never covers the button it asks you to tap; the bubble's buttons can be
// reached. SHOTS=<folder> keeps the screenshots.
const assert = require("assert");
const path = require("path");
const fs = require("fs");
require("../app/scripts/copy-card.js");
(async () => {
  let start; try { ({ start } = require("./rig/lib.js")); } catch (e) { console.log("test495 skipped: no Playwright"); process.exit(0); }
  const shots = process.env.SHOTS ? path.resolve(process.env.SHOTS) : null;
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const bad = [];
  for (const Z of (process.env.FF_SCALES || "100,200").split(",").map(Number)) {
    const h = await start({ width: 360, height: 640 });
    const { page } = h;
    // (FF_FONT: another font, e.g. "DejaVu Sans" as on GitHub's machines, where Inter isn't installed)
    await page.addStyleTag({ content: `html{-webkit-text-size-adjust:${Z}%;text-size-adjust:${Z}%}${process.env.FF_FONT ? `body{font-family:"${process.env.FF_FONT}" !important}` : ""}` }); await h.wait(500);
    const look = async (label) => {
      bad.push(...(await h.layout(`${Z}% ${label}`)));
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (wide > 1) bad.push(`${Z}% ${label}: page ${wide}px wider than the screen`);
      if (shots) await page.screenshot({ path: path.join(shots, `${Z}-${label}.png`) });
    };
    await h.R("#guidestart").waitFor(); await look("1-welcome");
    await h.R("#guidestart").click(); await h.wait(250); await look("2-name");
    await h.R("#gd_name").fill("Living Room"); await h.R("#gdnext").click(); await h.wait(250);
    await h.R('[data-gdkind="community"]').click(); await h.wait(200);
    await h.R('[data-gdpick="neon-tetra"]').click(); await h.wait(200);
    await h.R('[data-gdcnt="neon-tetra"]').fill("12"); await look("3-what-lives");
    await h.R("#gdnext").click(); await h.wait(250); await look("4-size");
    await h.R('[data-gdvol="20"]').click(); await h.R("#gdnext").click(); await h.wait(700); await look("5-ready");
    await h.R("#gddone").click(); await h.wait(700); await look("6-tour");
    // the button the tour points at is the thing under its middle (not the bubble)
    const hit = await page.evaluate(() => {
      // (R12: the app's Water Change tile, whose menu has the 30%; the dashboard's 30% button otherwise)
      const R = document.querySelector("fish-room-card").shadowRoot, t = R.querySelector('#ov [data-qjob="wc"]') || R.querySelector('#ov [data-wc="30"]'), b = t.getBoundingClientRect();
      const at = R.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      return { onScreen: b.top >= 0 && b.bottom <= innerHeight, hit: !!(at && (at === t || t.contains(at))), what: at ? at.className || at.tagName : "" };
    });
    assert.ok(hit.onScreen && hit.hit, `${Z}%: the tour covers 💧 Water Change (${JSON.stringify(hit)})`);
    if (await h.R('#ov [data-qjob="wc"]').count()) { await h.R('#ov [data-qjob="wc"]').click(); await h.wait(300); await h.R('.k-qmenu [data-wc="30"]').click(); }
    else await h.R('[data-wc="30"]').click();
    await h.wait(700); await look("7-first-wc");
    assert.ok(await h.R("#coach .coachceleb").count(), `${Z}%: the first-entry moment`);
    for (let i = 0; i < 3 && (await h.R("#coachnext").count()); i++) { await h.R("#coachnext").click(); await h.wait(300); }
    assert.ok(!(await h.R("#coach").count()), `${Z}%: the tour can be finished`);
    assert.deepStrictEqual(h.errors, [], `${Z}% errors`);
    await h.browser.close();
  }
  assert.deepStrictEqual(bad, [], "layout");
  console.log("test495 ok");
  process.exit(0);
})().catch((err) => { console.error("FAIL test495", err); process.exit(1); });
