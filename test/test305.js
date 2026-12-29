// Onboarding (test305): the first five minutes in a real browser at phone size (360×780, Chromium through the rig):
// welcome, the three guided steps, the Ready screen, the tour's ring on the real button, the sample tank and the empty
// states. Nothing may stick out of the screen, clip its text or be a tap target under 36 px. SHOTS=<folder> keeps
// screenshots (deviceScaleFactor 1) for a look.
const assert = require("assert");
const path = require("path");
const fs = require("fs");
require("../app/scripts/copy-card.js"); // the rig serves app/www/card/: refresh it from cards/
(async () => {
  let start; try { ({ start } = require("./rig/lib.js")); } catch (e) { console.log("test305 skipped: no Playwright"); process.exit(0); }
  const shots = process.env.SHOTS ? path.resolve(process.env.SHOTS) : null;
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const all = [];
  for (const [width, height, tag] of [[360, 780, "phone"], [412, 915, "big"]]) {
    const h = await start({ width, height });
    const { page } = h;
    await page.evaluate(() => { localStorage.setItem("fishroom/pref.tipsSeen", "1"); }); await page.reload(); await h.wait(700);
    // (the Tank Map's plant name chips, button.plname, are 28 px by design of the plants work: not checked here)
    const look = async (label) => { const bad = (await h.layout(`${tag} ${label}`)).filter((x) => !/button\.plname/.test(x)); all.push(...bad); if (shots) await page.screenshot({ path: path.join(shots, `${tag}-${label}.png`) }); };
    await h.R("#guidestart").waitFor(); await look("1-welcome");
    await h.R("#guidestart").click(); await h.wait(250); await look("2-name");
    await h.R("#gd_name").fill("Living Room"); await h.R("#gdnext").click(); await h.wait(250); await look("3-kind");
    await h.R('[data-gdkind="planted"]').click(); await h.wait(150);
    if (await h.R("#gd_spq").count()) { await h.R("#gd_spq").fill("neon"); await h.wait(150); await h.R('[data-gdsp="neon-tetra"]').click(); await h.wait(200); await h.R("#gd_spq").fill("ott"); await h.wait(200); await look("3b-species"); }
    await h.R("#gdnext").click(); await h.wait(250);
    await h.R('[data-gdvol="20"]').click(); await h.wait(100); await look("4-size");
    await h.R("#gdnext").click(); await h.wait(500); await look("5-ready");
    assert.ok(/Living Room Is Ready/.test(await h.R("#ov").textContent()));
    await h.R("#gddone").click(); await h.wait(700); await look("6-tour-wc");
    // the ring sits on the real button
    const ring = await h.R("#coachring").boundingBox(), btn = await h.R('#ov [data-qjob="wc"], #ov [data-wc="30"]').first().boundingBox(), bub = await h.R("#coach").boundingBox();
    assert.ok(ring && btn && Math.abs(ring.x + 6 - btn.x) < 3 && Math.abs(ring.y + 6 - btn.y) < 3, `ring on the button ${JSON.stringify([ring, btn])}`);
    assert.ok(bub.y + bub.height <= height && bub.y >= 0, "the tour's box is on screen");
    assert.ok(bub.y >= btn.y + btn.height || bub.y + bub.height <= btn.y, "and doesn't cover the button");
    await h.R("#coachnext").click(); await h.wait(500); await look("7-tour-test");
    const ring2 = await h.R("#coachring").boundingBox(), btn2 = await h.R("#ov [data-test]").first().boundingBox();
    assert.ok(Math.abs(ring2.y + 6 - btn2.y) < 3, "second ring on 📊 Test");
    await h.R("#coachnext").click(); await h.wait(400); await look("8-tour-widget");
    await h.R("#coachnext").click(); await h.wait(300); await look("9-tank-empty-states");
    await h.R("#close").click(); await h.wait(300);
    // the sample tank, on a fresh phone
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem("fishroom/pref.tipsSeen", "1"); }); await page.reload(); await h.wait(700);
    await h.R("#sampletank").click(); await h.wait(1500); await look("10-sample-main");
    assert.ok(await h.R("#removesample").isVisible());
    await h.R("[data-open]").first().click(); await h.wait(400); await look("11-sample-tank");
    assert.ok(h.errors.length === 0, h.errors.join("\n"));
    await h.browser.close();
  }
  assert.deepStrictEqual(all, [], all.join("\n"));
  console.log("test305 ok");
  process.exit(0);
})().catch((err) => { console.error("FAIL test305", err); process.exit(1); });
