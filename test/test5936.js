// A water test typed and not logged yet is kept for its tank (test5936; s-planted and s-betta, Dec 30 2026: seven typed
// values were gone after tapping the Water tab, then Test again; five after Overview, then Test). Tapping Test again, going
// to another tab or back to Tanks and into the tank brings the values back; another tank has its own; logging it, or
// clearing every box, drops it. Also on the dashboard card (no app layout).
const assert = require("assert");
const { rig, tank, J } = require("./r6s-rig.js");
(async () => {
  for (const layout of [true, false]) {
    const where = layout ? "app" : "dashboard";
    const T = [tank("u-a", "Planted 75", { waterParams: [{ k: "temp" }, { k: "ph" }, { k: "no3" }, { k: "gh" }] }), tank("u-b", "Nano", {})];
    const R = await rig({ "fishroom/tanks.json": J(T) }, layout), h = R.h, c = R.c, s = () => c()._state;
    // the Test button: a fresh test form on that tank (as the quick button and the Last Test tile open it)
    const testBtn = async (uid) => { Object.assign(s(), { open: uid, modal: null, ev: "test", ttab: "log" }); c()._skipIds = /^(f_|fnote$|ftime$)/; await h.render(); };
    const val = (k) => (h.R(`#f_p_${k}`) || {}).value;
    await testBtn("u-a");
    R.type(h.R("#f_p_ph"), "6.6"); R.type(h.R("#f_p_no3"), "20"); R.type(h.R("#f_p_gh"), "6");
    // another tab, then Test again
    Object.assign(s(), { ttab: "water" }); await h.render();
    await testBtn("u-a");
    assert.deepStrictEqual([val("ph"), val("no3"), val("gh"), val("temp")], ["6.6", "20", "6", ""], `${where}: Test again brings the typed values back`);
    // back to Tanks, another tank (its own empty form), then this tank again
    Object.assign(s(), { open: null }); await h.render();
    await testBtn("u-b");
    assert.ok(!h.RA("[id^=f_p_]").some((el) => el.value), `${where}: another tank's test form is empty`);
    R.type(h.R("#f_p_temp"), "77");
    Object.assign(s(), { open: null }); await h.render();
    await testBtn("u-a");
    assert.deepStrictEqual([val("ph"), val("no3"), val("gh")], ["6.6", "20", "6"], `${where}: coming back to the tank, the values are there`);
    // another kind picked, then Test again
    Object.assign(s(), { ev: "feed" }); await h.render();
    await testBtn("u-a");
    assert.strictEqual(val("no3"), "20", `${where}: kept while another kind was picked`);
    // logged: the next test starts empty
    await h.tap("#logbtn", 400);
    assert.ok(/Logged/.test(h.toast()), h.toast());
    const e = h.recs("log").map((x) => x.d).filter((d) => d.type === "test").pop();
    assert.ok(e && +e.p_no3 === 20 && +e.p_ph === 6.6, J(e));
    Object.assign(s(), { ttab: "overview" }); await h.render();
    await testBtn("u-a");
    assert.ok(!h.RA("[id^=f_p_]").some((el) => el.value), `${where}: after it's logged, the next test is empty`);
    // the other tank's draft is still its own
    await testBtn("u-b");
    assert.strictEqual(val("temp"), "77", `${where}: the other tank kept its own`);
    // every box cleared: nothing comes back
    R.type(h.R("#f_p_temp"), ""); await h.render();
    Object.assign(s(), { open: null }); await h.render();
    await testBtn("u-b");
    assert.strictEqual(val("temp"), "", `${where}: cleared boxes stay cleared`);
    console.log(`ok - ${where}: a typed water test is kept until it's logged`);
  }
  console.log("test5936 passed");
  process.exit(0);
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
