// Onboarding (test301): after Set Up My First Tank, Show Me Around opens the new tank and a 3-tip tour points at the real
// buttons (💧 30% WC, 📊 Test, then the home screen widget), with Skip Tour and Done. The tour stands in for Quick Tips
// (they stay in Phone Data → Help); Done the plain way (no tour) lets Quick Tips come as before.
const assert = require("assert");
const { boot, tick, titleCaseBad } = require("./onb-boot");
async function setup(e) {
  e.R("guidestart").click(); await tick();
  e.R("gdskip").click(); await tick(); // no name
  e.root().querySelector('[data-gdkind="community"]').click(); await tick(); e.R("gdnext").click(); await tick();
  e.R("gdnext").click(); await tick(400); // the suggested weekly water change, no size
}
(async () => {
  {
    const e = await boot({}, { tipsSeen: false });
    await setup(e);
    assert.strictEqual(e.recs("tanks")[0].summary, "Community Fish", "named from what lives in it");
    assert.ok(e.$("tips").classList.contains("hidden"), "no Quick Tips over the guided setup");
    e.R("gddone").click(); await tick(400);
    const c = e.card();
    assert.ok(c._state.open && e.R("ov"), "the new tank's popup is open");
    const bub = e.R("coach");
    assert.ok(bub, "the tour");
    assert.ok(/Tour · 1 Of 3/.test(bub.textContent) && /One-Tap Water Change/.test(bub.textContent), bub.textContent);
    assert.ok(e.R("coachring"), "a ring on the button");
    assert.ok(e.root().querySelector('#ov [data-wc="30"]'), "its button is there");
    assert.deepStrictEqual(titleCaseBad(bub), [], "tour Title Case");
    // the real button still works under the tour: a water change is logged, the tour stays
    e.root().querySelector('#ov [data-wc="30"]').click(); await tick(400);
    assert.ok(e.recs("log").some((l) => l.d.type === "wc" && l.d.pct === 30), "logged");
    assert.ok(e.R("coach") && /1 Of 3/.test(e.R("coach").textContent), "the tour stays on its step");
    e.R("coachnext").click(); await tick();
    assert.ok(/2 Of 3/.test(e.R("coach").textContent) && /Log A Water Test/.test(e.R("coach").textContent));
    assert.ok(e.root().querySelector("#ov [data-test]"));
    e.R("coachnext").click(); await tick();
    assert.ok(/3 Of 3/.test(e.R("coach").textContent) && /Home Screen Widget/.test(e.R("coach").textContent));
    assert.ok(!e.R("coachring") && e.root().querySelector(".coachdim"), "no button to ring: the page dims");
    assert.ok(!e.R("coachskip") && e.R("coachnext").textContent === "Done", "last: Done only");
    e.R("coachnext").click(); await tick(500);
    assert.ok(!e.R("coach"), "tour over");
    assert.strictEqual(e.w.localStorage.getItem("fishroom/pref.tipsSeen"), "1", "Quick Tips counted as seen");
    c._state.open = null; c._render(); await tick(600);
    assert.ok(e.$("tips").classList.contains("hidden"), "and they don't come after");
    // Help still opens them
    e.w.SiphonTips.show(); assert.ok(!e.$("tips").classList.contains("hidden"));
  }
  // Skip Tour; closing the tank mid-tour ends it too
  {
    const e = await boot({}, { tipsSeen: false });
    await setup(e); e.R("gddone").click(); await tick(300);
    e.R("coachskip").click(); await tick(300);
    assert.ok(!e.R("coach") && e.R("ov"), "skipped: the tank stays open");
    assert.strictEqual(e.w.localStorage.getItem("fishroom/pref.tipsSeen"), "1");
    const e2 = await boot({}, { tipsSeen: false });
    await setup(e2); e2.R("gddone").click(); await tick(300);
    e2.R("close").click(); await tick(300);
    assert.ok(!e2.R("coach") && !e2.R("ov"), "closing the tank ends the tour");
    assert.strictEqual(e2.w.localStorage.getItem("fishroom/pref.tipsSeen"), "1");
    assert.strictEqual(e2.card()._state.coach, null);
  }
  // Done (no tour): the plain Quick Tips come once the popups close
  {
    const e = await boot({}, { tipsSeen: false });
    await setup(e); e.R("gdfinish").click(); await tick(900);
    assert.ok(!e.R("coach"), "no tour");
    const c = e.card();
    if (c._state.open) { c._state.open = null; c._render(); await tick(900); }
    assert.ok(!e.$("tips").classList.contains("hidden"), "Quick Tips instead");
  }
  // the dashboard has no widget tip: two tips
  {
    const e = await boot({});
    const c = e.card(); c._config = { ...c._config, widget_tip: false };
    await setup(e); e.R("gddone").click(); await tick(300);
    assert.ok(/1 Of 2/.test(e.R("coach").textContent));
  }
  console.log("test301 ok");
  process.exit(0);
})().catch((err) => { console.error("FAIL test301", err); process.exit(1); });
