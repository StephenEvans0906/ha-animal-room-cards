// Top Off by the inch or the gallon keeps the unit showing when it's saved (test5930; s-shrimp, Dec 30 2026: typed 0.25,
// switched Unit In → Gal, tapped the Log tab, then Log: it saved "0.25 In", because the redraw put the Unit back on In).
// The Unit box survives a redraw (_keepSelect), the saved entry is in the unit shown at save time, and the tank's form
// opens on the unit last logged there (fishroom/pref.topUnit, this phone only). Also on the dashboard card (no app layout).
const assert = require("assert");
const { rig, tank, J } = require("./r6s-rig.js");
(async () => {
  for (const layout of [true, false]) {
    const T = [tank("u-cube", "Neo Cube", { dimL: 16, dimW: 10, dimH: 12, volume: 8 })];
    const R = await rig({ "fishroom/tanks.json": J(T) }, layout), h = R.h, c = R.c;
    const where = layout ? "app" : "dashboard";
    const open = async () => { Object.assign(c()._state, { open: "u-cube", modal: null, ev: "topoff", ttab: "log" }); c()._skipIds = /^(f_|fnote$|ftime$)/; await h.render(); };
    await open();
    assert.strictEqual(h.R("#f_topu").value, "in", `${where}: a tank never topped off by the gallon starts on In`);
    R.type(h.R("#f_gal"), "0.25");
    R.type(h.R("#f_topu"), "gal");
    await h.render(); // (tapping the Log tab, or anything else that draws the page again)
    assert.strictEqual(h.R("#f_topu").value, "gal", `${where}: the Unit picked stays picked after a redraw`);
    assert.strictEqual(h.R("#f_gal").value, "0.25", `${where}: the amount stays too`);
    await h.tap("#logbtn", 400);
    const e = h.recs("log").map((x) => x.d).filter((d) => d.type === "topoff").pop();
    assert.ok(e && +e.gal === 0.25 && e.in == null, `${where}: saved as 0.25 gal, not inches (${J(e)})`);
    assert.ok(/0\.25 gal/.test(h.toast()) && !/ In\b/.test(h.toast()), `${where}: the toast says gallons (${h.toast()})`);
    // the next Top Off on this tank starts on Gal
    await open();
    assert.strictEqual(h.R("#f_topu").value, "gal", `${where}: the unit last logged on this tank comes back`);
    R.type(h.R("#f_topu"), "in"); R.type(h.R("#f_gal"), "0.5");
    await h.render();
    assert.strictEqual(h.R("#f_topu").value, "in", `${where}: In stays In after a redraw`);
    await h.tap("#logbtn", 400);
    const e2 = h.recs("log").map((x) => x.d).filter((d) => d.type === "topoff").pop();
    assert.ok(e2 && +e2.in === 0.5, `${where}: saved by the inch (${J(e2)})`);
    console.log(`ok - ${where}: Top Off saves in the unit shown and remembers it`);
  }
  console.log("test5930 passed");
  process.exit(0);
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
