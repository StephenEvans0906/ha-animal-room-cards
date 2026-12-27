// R6 findings 34, 40 (Several Tanks) and part S POLISH: the calculators follow the one comma rule ("0,5" is refused,
// as every other box: "⚠️ Use A Period For Decimals (3.5)"); Log For Several Tanks refuses a cleared Percent (it logged
// 30% for every tank); refusals name one range: a water value its kit's range (never "0 To 1,000,000" or "Can't Be
// Negative"), an amount / How Many that can't be 0 "More Than 0, Up To …" / "1 To 100,000"; Inches Added "100 Or Less".
const assert = require("assert");
const { rig, tank, J } = require("./r6s-rig.js");
(async () => {
  const TK = () => ({ "fishroom/tanks.json": J([tank("u-a", "Alpha", { volume: 20, dimL: 24, dimW: 12, dimH: 16, dimUnit: "in", livestock: [{ name: "Ember Tetras", count: 12 }], waterParams: [{ k: "temp" }, { k: "ph" }] }), tank("u-b", "Beta", { volume: 10 })]) });
  const R = await rig(TK());
  const { h, c } = R, A = h.w.ARC;
  for (const x of ["0,5", "12,5"]) assert.strictEqual(A.CALC.num(x, {}).err, "⚠️ Use A Period For Decimals (3.5)", x);
  assert.strictEqual(A.CALC.num("1,250", {}).v, 1250);
  // Log Something: one field at a time
  const logIt = async (ev, vals) => {
    Object.assign(c()._state, { open: "u-a", ttab: "log", ev, modal: null, logSheet: false, editing: null }); await h.render();
    for (const e of h.RA("[id^=f_]")) if (e.tagName === "INPUT" && e.type !== "checkbox") R.type(e, "");
    for (const [id, v] of Object.entries(vals)) { const e = h.R("#" + id); assert.ok(e, `${ev} ${id}`); R.type(e, v); }
    const sel = h.R("#f_what_sel"); if (sel) { const o = [...sel.options].find((y) => /Ember/.test(y.value)); if (o) sel.value = o.value; }
    const n0 = h.recs("log").length; h.$("toasttext").textContent = "";
    await h.tap("#logbtn", 300);
    return { toast: h.toast().trim(), n: h.recs("log").length - n0 };
  };
  for (const [ev, vals, msg] of [
    ["test", { f_p_temp: "99999999" }, "⚠️ Temp 99999999 Is Not Possible (32 To 120)"], ["test", { f_p_ph: "-5" }, "⚠️ pH -5 Is Not Possible (0 To 14)"],
    ["dose", { f_what: "Prime", f_amount: "0" }, "⚠️ Amount Must Be More Than 0, Up To 1,000,000"], ["feed", { f_what: "Flakes", f_amount: "0" }, "⚠️ Amount Must Be More Than 0, Up To 1,000,000"],
    ["expense", { f_what: "Food", f_price: "5", f_count: "0" }, "⚠️ Count Must Be 1 To 100,000"],
  ]) { const r = await logIt(ev, vals); assert.strictEqual(r.toast, msg, `${ev} ${J(vals)}`); assert.strictEqual(r.n, 0); }
  // Log For Several Tanks: Percent cleared is refused; left as drawn (30) logs
  const several = async (kind, vals) => {
    const R2 = await rig(TK()), h = R2.h, c = R2.c;
    await h.tap(h.$("nav_tanks")); Object.assign(c()._state, { logTank: null, open: null }); await h.render();
    await h.tap("#appfab"); await h.tap("#logmulti"); await h.tap("#lognone");
    for (const t of c()._model().tanks) await h.tap(`[data-logsel="${t.uid}"]`);
    await h.tap(`[data-logkind="${kind}"]`);
    for (const [id, v] of Object.entries(vals)) R.type(h.R("#" + id), v);
    const n0 = h.recs("log").length; h.$("toasttext").textContent = "";
    await h.tap("#lmgo", 400);
    const out = { toast: h.toast().trim(), n: h.recs("log").length - n0 }; h.w.close(); return out;
  };
  let r = await several("wc", { lm_pct: "   " });
  assert.strictEqual(r.toast, "⚠️ Enter The Percent Changed"); assert.strictEqual(r.n, 0);
  r = await several("wc", {});
  assert.strictEqual(r.n, 2, r.toast); assert.ok(/30%/.test(r.toast), r.toast);
  r = await several("dose", { lm_what: "Prime", lm_amt: "99999999" });
  assert.strictEqual(r.toast, "⚠️ Amount Must Be More Than 0, Up To 1,000,000");
  R.h.w.close();
  console.log("test3256 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
