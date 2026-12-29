// Kit polish (test3542): the detail page's quick-action pills draw the kit's line icons in all three apps (Corkbark's
// Fed / Refused / Weigh / Shed / Care / Temp / Note / More / Add A Photo and Leaflitter's Misted + Fed / Protein /
// Calcium / Sale used emoji), on every item's page; the item's own emoji avatar in the hero stays. The kit has the
// icons the animal actions need (refuse, eye, mist, bone).
const assert = require("assert"), path = require("path");
(async () => {
  global.window = { document: null }; require(path.join(__dirname, "../apps/shared/appkit.js"));
  for (const k of ["food", "refuse", "scale", "shed", "eye", "mist", "thermo", "drop", "note", "plus", "camera", "bone", "cash"]) assert.ok(window.APPKIT.ICONS[k], `the kit has a ${k} icon`);
  delete global.window;
  const { chromium } = require("playwright");
  const R = require("./kit-rig"), O = require("./overlap-rig");
  const b = await chromium.launch();
  try {
    for (const app of R.APPS) {
      const h = await R.open(b, app, { photos: false });
      const n = Math.min(4, await h.page.evaluate((s) => window.__deep(s).filter(window.__vis).length, O.OPEN[app]));
      assert.ok(n >= 2, `${app}: sample items to open`);
      for (let i = 0; i < n; i++) {
        await h.tab("main");
        await h.page.evaluate(([s, i]) => window.__deep(s).filter(window.__vis)[i].click(), [O.OPEN[app], i]); await h.wait(900);
        const pills = await h.page.evaluate(() => window.__deep(".k-pills > button").filter(window.__vis).map((e) => ({ t: e.textContent.trim(), svg: !!e.querySelector("svg"), emo: /\p{Extended_Pictographic}/u.test(e.textContent) })));
        assert.ok(pills.length >= 2, `${app} item ${i}: quick pills`);
        for (const p of pills) assert.ok(p.svg && !p.emo, `${app} item ${i}: "${p.t}" draws a line icon, no emoji`);
        const av = await h.page.evaluate(() => { const e = window.__deep(".k-hero-av").filter(window.__vis).pop(); return e ? e.textContent.trim() : ""; });
        assert.ok(/\p{Extended_Pictographic}/u.test(av), `${app} item ${i}: the hero keeps the item's emoji avatar`);
        const sz = await h.page.evaluate(() => window.__deep(".k-pills > button svg").filter((e) => window.__vis(e) && !e.closest(".k-qchev")).map((e) => Math.round(e.getBoundingClientRect().width)));
        assert.ok(sz.every((w) => w === 20), `${app} item ${i}: the pills' icons are 20px (${sz})`);
      }
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
      await h.close();
    }
  } finally { await b.close(); }
  console.log("ok test3542");
})().catch((e) => { console.error(e); process.exit(1); });
