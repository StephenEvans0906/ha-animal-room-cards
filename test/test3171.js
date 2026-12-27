// Log For Several Tanks (D9 blocker 2 and finding 15): Dose saves the amount typed on every tank (it went outside
// `extra`, which fish_log drops, with a ✅), and every box reads through ARC.readNum: Percent "75g", "-5" and "1,5" are
// refused naming the box (they logged 75%, 5% and 15%), "30%" is 30, "1,5" anywhere is "Use A Period For Decimals".
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const run = async (kind, vals) => {
    const h = await boot(); await seed(h); const { R, card } = h;
    await h.tap(h.$("nav_tanks")); Object.assign(card()._state, { logTank: null, open: null }); await h.render();
    await h.tap("#appfab"); await h.tap("#logmulti"); await h.tap("#lognone");
    for (const n of ["Black Rose", "Lotl Lounge"]) await h.tap(`[data-logsel="${card()._model().tanks.find((t) => t.name === n).uid}"]`);
    await h.tap(`[data-logkind="${kind}"]`);
    const n0 = h.recs("log").length;
    for (const [id, v] of Object.entries(vals)) { const e = R("#" + id); assert.ok(e, id); e.value = v; e.dispatchEvent(new h.w.Event("input")); }
    await h.tap("#lmgo", 400);
    const added = h.recs("log").slice(n0).map((x) => x.d);
    const toast = h.toast().trim();
    h.w.close();
    return { toast, added };
  };
  let r = await run("dose", { lm_what: "Prime", lm_amt: "2" });
  assert.strictEqual(r.added.length, 2, r.toast);
  r.added.forEach((d) => { assert.strictEqual(d.amount, 2, "amount kept"); assert.strictEqual(d.unit, "mL"); });
  assert.ok(/2 mL/.test(r.toast) && /^✅/.test(r.toast), r.toast);
  r = await run("dose", { lm_what: "Prime", lm_amt: "1,250" });
  r.added.forEach((d) => assert.strictEqual(d.amount, 1250, "a comma before three digits is thousands"));
  for (const [v, msg] of [["1,5", "⚠️ Use A Period For Decimals (3.5)"], ["abc", "⚠️ Amount Must Be A Number"], ["-2", "⚠️ Amount Can't Be Negative"], ["0", "⚠️ Amount Must Be More Than 0, Up To 1,000,000"], ["99999999", "⚠️ Amount Must Be More Than 0, Up To 1,000,000"]]) {
    r = await run("dose", { lm_what: "Prime", lm_amt: v });
    assert.strictEqual(r.added.length, 0, v); assert.strictEqual(r.toast, msg, v);
  }
  r = await run("dose", { lm_what: "Prime" });
  assert.strictEqual(r.added.length, 2); r.added.forEach((d) => assert.ok(!("amount" in d), "no amount typed, none saved"));
  for (const [v, msg] of [["75g", "⚠️ Percent Changed Must Be A Whole Number"], ["-5", "⚠️ Percent Changed Can't Be Negative"], ["1,5", "⚠️ Use A Period For Decimals (3.5)"], ["0", "⚠️ Percent Changed Must Be 1 To 100"], ["101", "⚠️ Percent Changed Must Be 1 To 100"], ["0x10", "⚠️ Percent Changed Must Be A Whole Number"]]) {
    r = await run("wc", { lm_pct: v });
    assert.strictEqual(r.added.length, 0, `${v} logged nothing`); assert.strictEqual(r.toast, msg, v);
  }
  r = await run("wc", { lm_pct: "30%" });
  assert.strictEqual(r.added.length, 2); r.added.forEach((d) => assert.strictEqual(d.pct, 30));
  console.log("test3171 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
