// App kit step 3 (test3412): buttons are the kit's in all three apps. The + Log button is a .k-fab (56 high, r16, the plus
// line icon and "Log"); primary and secondary buttons are .k-btn pills (48 high, radius 24, weight 600) on the main list
// (the sample banner), in the Add form and its footer; a log row's Edit and Delete are .k-ibtn: 48 × 48, round, no fill,
// line icons. Box, radius and font size match across the apps (±2px).
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const b = await chromium.launch();
  const ADD = { siphon: "#addtankbtn", corkbark: "[data-act=addanimal]", leaflitter: "#addbtn" };
  try {
    const all = await R.openAll(b);
    const fab = {}, pri = {}, ib = {};
    for (const [app, h] of Object.entries(all)) {
      fab[app] = await h.k(".k-fab");
      assert.ok(fab[app], `${app}: + Log is a .k-fab`);
      assert.ok(/Log$/.test(fab[app].text), `${app}: it says Log (${fab[app].text})`);
      assert.ok(await h.deep(".k-fab", "return !!e.querySelector('svg')"), `${app}: + Log draws the plus as a line icon`);
      // main list pills (Corkbark's and Leaflitter's sample banners; Siphon has none)
      for (const x of await h.kAll(".k-btn")) {
        assert.ok(x.h >= 48, `${app}: ${x.text} is at least 48 high (${x.h})`);
        assert.ok(x.h > 52 || x.radius === "24px", `${app}: ${x.text} is a pill (${x.radius})`);
      }
      // the Add form: a primary pill
      await h.click(ADD[app], 900);
      const btns = await h.kAll(".k-btn.pri");
      assert.ok(btns.length, `${app}: the Add form's primary button is a .k-btn.pri`);
      pri[app] = btns[btns.length - 1];
      assert.ok(pri[app].h >= 48 && pri[app].radius === "24px", `${app}: the Add form's primary is a 48px pill (${JSON.stringify(pri[app])})`);
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
      await h.close();
    }
    // a log row's Edit and Delete (Siphon: a tank's Log; Corkbark and Leaflitter: the Log tab)
    for (const app of R.APPS) {
      const h = await R.open(b, app);
      if (app === "siphon") { await h.click("button.tr", 900); await h.page.evaluate(() => { const t = window.__deep(".ttabs button, .ttabs [role=tab]").find((x) => /^Log/.test(x.textContent.trim())); t.click(); }); await h.wait(700); }
      else if (app === "corkbark") await h.click("nav.nav button:nth-child(3), .k-nav .k-tab:nth-child(3)", 700);
      else await h.click("[data-tab=log]", 700);
      const e = await h.k(".k-ibtn[data-editlog], .k-ibtn[data-act=editlog]"), d = await h.k(".k-ibtn[data-del], .k-ibtn[data-act=dellog]");
      assert.ok(e && d, `${app}: Edit and Delete on a log row are .k-ibtn`);
      for (const x of [e, d]) {
        assert.ok(x.w === 48 && x.h === 48 && x.radius === "24px", `${app}: a 48px round icon button (${JSON.stringify(x)})`);
        assert.strictEqual(x.bg, "rgba(0, 0, 0, 0)", `${app}: no fill`);
      }
      assert.ok(await h.deep(".k-ibtn[data-editlog], .k-ibtn[data-act=editlog]", "return !!e.querySelector('svg') && !/✏️/.test(e.textContent)"), `${app}: Edit is a line icon, not an emoji`);
      ib[app] = e;
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
      await h.close();
    }
    R.same("+ Log height", { s: fab.siphon.h, c: fab.corkbark.h, l: fab.leaflitter.h }, 0);
    R.same("+ Log radius", { s: fab.siphon.radius, c: fab.corkbark.radius, l: fab.leaflitter.radius }, 0);
    R.same("+ Log font size", { s: fab.siphon.fontSize, c: fab.corkbark.fontSize, l: fab.leaflitter.fontSize }, 0);
    R.same("+ Log width", { s: fab.siphon.w, c: fab.corkbark.w, l: fab.leaflitter.w });
    assert.strictEqual(fab.siphon.h, 56); assert.strictEqual(fab.siphon.radius, "16px");
    R.same("primary height", { s: pri.siphon.h, c: pri.corkbark.h, l: pri.leaflitter.h });
    R.same("primary font size", { s: pri.siphon.fontSize, c: pri.corkbark.fontSize, l: pri.leaflitter.fontSize }, 0);
  } finally { await b.close(); }
  console.log("test3412 passed: + Log, pills and quiet icon buttons are the kit's in all three apps");
})().catch((e) => { console.error(e); process.exit(1); });
