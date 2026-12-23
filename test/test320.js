// Calculators (test320): every sum in cards/calculators.js (window.ARC.CALC) against hand-worked examples and edge
// cases: number checks (blank, not a number, negative, 0, huge), rounding, water change, two changes in a row, a reading
// after a change, dosing by volume (units mixed), a medication course, the unit converter, tank volume by shape.
const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const J = JSON.stringify;

const w = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" }).window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/calculators.js"), "utf8"));
const C = w.ARC.CALC;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ""}: ${a} vs ${b}`);

// ---- numbers typed ----
{
  const o = { label: "Volume", max: C.LIM.vol };
  assert.strictEqual(C.num("", o).blank, true, "blank is no answer yet, not an error");
  assert.strictEqual(C.num("   ", o).err, "");
  assert.strictEqual(C.num("abc", o).err, "⚠️ Volume Must Be A Number");
  assert.strictEqual(C.num("12.5.3", o).err, "⚠️ Volume Must Be A Number");
  assert.strictEqual(C.num("1e5", o).err, "⚠️ Volume Must Be A Number", "no exponents");
  assert.strictEqual(C.num("Infinity", o).err, "⚠️ Volume Must Be A Number");
  assert.strictEqual(C.num("0x10", o).err, "⚠️ Volume Must Be A Number");
  assert.strictEqual(C.num("-5", o).err, "⚠️ Volume Can't Be Negative");
  assert.strictEqual(C.num("0", o).err, "⚠️ Volume Must Be More Than 0");
  assert.strictEqual(C.num("200000", o).err, "⚠️ Volume Looks Too Big (Over 100,000)");
  assert.strictEqual(C.num("1,250", o).v, 1250, "thousands commas");
  assert.strictEqual(C.num("12,345.5", o).v, 12345.5);
  assert.strictEqual(C.num("0,5", o).v, 0.5, "a decimal comma"); assert.strictEqual(C.num("12,5", o).v, 12.5); assert.strictEqual(C.num("0,500", o).v, 0.5, "0,500 isn't thousands");
  assert.strictEqual(C.num("1,2,3", o).err, "⚠️ Volume Must Be A Number"); assert.strictEqual(C.num("12,5.5", o).err, "⚠️ Volume Must Be A Number");
  assert.strictEqual(C.num(".5", o).v, 0.5);
  assert.strictEqual(C.num(" 7 ", o).v, 7);
  assert.strictEqual(C.num("0", { label: "Change %", zero: true }).v, 0, "0 where it's allowed");
  assert.strictEqual(C.num("-40", { label: "Temp", neg: true, zero: true, min: -100 }).v, -40);
  assert.strictEqual(C.num("-200", { label: "Temp", neg: true, zero: true, min: -100 }).err, "⚠️ Temp Can't Be Below -100");
}
// ---- rounding ----
{
  assert.strictEqual(J([0.754, 6.25, 12.345, 150.4, 1250, 2, 1.005, 0.004].map(C.fmtQ)), J(["0.75", "6.25", "12.3", "150", "1,250", "2", "1.01", "0"]));
  assert.strictEqual(C.fmtDp(19.948, 1), "19.9"); assert.strictEqual(C.fmtDp(33.15, 1), "33.2", "halves up");
  assert.strictEqual(C.fmtDose(0.3, "drops"), "Less Than 1"); assert.strictEqual(C.fmtDose(2.6, "drops"), "3"); assert.strictEqual(C.fmtDose(2.4, "pumps"), "2");
  assert.strictEqual(C.fmtDose(1.3, "tablets"), "1.5"); assert.strictEqual(C.fmtDose(1.2, "tablets"), "1"); assert.strictEqual(C.fmtDose(0.2, "tablets"), "Less Than ½"); assert.strictEqual(C.fmtDose(0.004, "g"), "Less Than 0.01");
  assert.strictEqual(C.withUnit(C.fmtDose(0.3, "drops"), "drops"), "Less Than 1 drop"); assert.strictEqual(C.withUnit(C.fmtDose(0.2, "tablets"), "tablets"), "Less Than ½ tablet");
  assert.strictEqual(J([C.roundDose(2.4, "drops"), C.roundDose(1.2, "tablets"), C.roundDose(12.34, "mL"), C.roundDose(0.004, "g")]), J([2, 1, 12.3, 0.004]));
  assert.strictEqual(C.fmtDose(0.9, "mL"), "0.9"); assert.strictEqual(C.fmtDose(12.34, "mL"), "12.3");
  assert.strictEqual(J([["1", "tablets"], ["2", "drops"], ["1", "mL"], ["1", "pumps"], ["1", "capfuls"], ["1", "g"], ["1", "gal"]].map(([a, b]) => C.withUnit(a, b))), J(["1 tablet", "2 drops", "1 mL", "1 pump", "1 capful", "1 g", "1 gal"]));
}
// ---- water change ----
{
  assert.strictEqual(J(C.wc(20, 30)), J({ remove: 6, refill: 6, left: 14 }), "30% of 20 gal: remove 6, refill 6, 14 stay");
  assert.strictEqual(J(C.wc(55, 0)), J({ remove: 0, refill: 0, left: 55 }));
  assert.strictEqual(J(C.wc(10, 100)), J({ remove: 10, refill: 10, left: 0 }));
  assert.strictEqual(C.wcPct(40, 10), 25, "10 gal out of 40 is 25%");
  assert.strictEqual(C.twoStep(25, 25), 43.75, "two 25% changes replace 43.75%");
  assert.strictEqual(C.twoStep(50, 50), 75); assert.strictEqual(C.twoStep(0, 0), 0); assert.strictEqual(C.twoStep(100, 30), 100); near(C.twoStep(30, 0), 30, 1e-9);
  near(C.after(40, 30), 28, 1e-9, "40 ppm nitrate after a 30% change");
  near(C.after(40, 50, 10), 25, 1e-9, "new water with 10 ppm");
  assert.strictEqual(C.after(40, 0), 40);
}
// ---- dosing ----
{
  assert.strictEqual(C.dose(5, 50, "gal", 20, "gal"), 2, "5 mL per 50 gal for 20 gal");
  near(C.dose(5, 50, "gal", 9, "gal"), 0.9, 1e-9, "conditioner for 9 gal of new water");
  near(C.dose(1, 10, "gal", 75.708236, "L"), 2, 1e-6, "a rate per gallon for a tank in liters");
  near(C.dose(2, 100, "L", 20, "gal"), 1.514164, 1e-6, "a rate per 100 L for a tank in gallons");
  assert.strictEqual(C.dose(1, 1, "gal", 1, "gal"), 1);
}
// ---- medication course ----
{
  assert.strictEqual(J(C.course(4, 7, 1)), J({ doses: 7, total: 28 }), "daily for 7 days");
  assert.strictEqual(J(C.course(4, 7, 2)), J({ doses: 4, total: 16 }), "every other day: days 1, 3, 5, 7");
  assert.strictEqual(J(C.course(2, 10, 3)), J({ doses: 4, total: 8 }), "days 1, 4, 7, 10");
  assert.strictEqual(J(C.course(1, 1)), J({ doses: 1, total: 1 }));
  assert.strictEqual(J(C.course(1, 5, 0)), J({ doses: 5, total: 5 }), "every 0 reads as daily");
}
// ---- unit converter ----
{
  const c = C.conv;
  assert.strictEqual(c.f2c(77), 25); assert.strictEqual(c.c2f(25), 77); assert.strictEqual(c.f2c(-40), -40); assert.strictEqual(c.f2c(32), 0); near(c.c2f(100), 212, 1e-9);
  assert.strictEqual(c.gal2l(1), 3.785411784); near(c.l2gal(3.785411784), 1, 1e-12);
  near(c.dh2ppm(4), 71.44, 1e-9, "4 dKH = 71.44 ppm"); near(c.ppm2dh(178.6), 10, 1e-9);
  assert.strictEqual(c.ppm2mgl(12), 12); assert.strictEqual(c.mgl2ppm(12), 12);
  near(c.sg2ppt(1.0264), 35.0064, 1e-6, "natural seawater"); near(c.ppt2sg(35), 1.026395, 1e-6); near(c.sg2ppt(1.02), 26.52, 1e-9); assert.strictEqual(c.sg2ppt(1), 0);
  near(c.in2cm(10), 25.4, 1e-9); near(c.cm2in(25.4), 10, 1e-9);
}
// ---- tank volume by shape ----
{
  near(C.fromL(C.rectL(24, 12, 16, "in"), "gal"), 19.948, 0.001, "24 × 12 × 16 in ≈ 19.9 gal");
  near(C.rectL(60, 30, 36, "cm"), 64.8, 1e-9, "60 × 30 × 36 cm = 64.8 L");
  near(C.fromL(C.rectL(48, 18, 21, "in"), "gal"), 78.545, 0.001, "a 75 gal standard is about 78.5 gal of glass box");
  near(C.fromL(C.cylL(12, 18, "in"), "gal"), 8.8128, 0.001, "12 in across, 18 in tall");
  near(C.fromL(C.bowL(36, 12, 3, 20, "in"), "gal"), 43.636, 0.001, "36 in bowfront, 12 in deep at the ends, 3 in bow, 20 in tall");
  near(C.bowL(36, 12, 0, 20, "in"), C.rectL(36, 12, 20, "in"), 1e-9, "no bow is a rectangle");
  near(C.toL(20, "gal"), 75.70823568, 1e-8); assert.strictEqual(C.toL(20, "L"), 20); assert.strictEqual(C.fromL(20, "L"), 20);
}
// ---- the answers as the popup works them out (compute: boxes by id) ----
{
  const run = (tab, v, ctx) => C.compute(tab, (id) => (v[id] == null ? "" : v[id]), ctx || {});
  let r = run("wc", { cx_vol: "20", cx_volu: "gal", cx_wcpct: "30" });
  assert.ok(/Remove.*6 gal.*Refill With.*6 gal.*Left In The Tank.*14 gal/.test(r.res.cr_wc.replace(/<[^>]+>/g, " ")), r.res.cr_wc);
  assert.strictEqual(r.rd.remove, 6);
  r = run("wc", { cx_vol: "40", cx_volu: "gal", cx_wcamt: "10", cx_wcamtu: "gal" });
  assert.ok(/10 gal Is.*25%.*Of The Tank/.test(r.res.cr_wc.replace(/<[^>]+>/g, " ")), r.res.cr_wc);
  r = run("wc", { cx_vol: "100", cx_volu: "L", cx_wcamt: "5", cx_wcamtu: "gal" });
  assert.strictEqual(C.fmtDp(r.rd.pctOf, 1), "18.9", "5 gal out of 100 L");
  assert.strictEqual(run("wc", { cx_vol: "20", cx_volu: "gal", cx_wcamt: "25" }).errs.cx_wcamt, "⚠️ That's More Than The Whole Tank");
  assert.strictEqual(run("wc", { cx_vol: "abc", cx_wcpct: "30" }).errs.cx_vol, "⚠️ Volume Must Be A Number");
  assert.strictEqual(run("wc", { cx_vol: "20", cx_wcpct: "150" }).errs.cx_wcpct, "⚠️ Change % Looks Too Big (Over 100)");
  assert.strictEqual(run("wc", { cx_vol: "20", cx_wcpct: "-5" }).errs.cx_wcpct, "⚠️ Change % Can't Be Negative");
  assert.ok(/Enter The Water Volume Above/.test(run("wc", { cx_wcpct: "30" }).res.cr_wc), "a % with no volume says what's missing");
  assert.ok(!run("wc", { cx_vol: "75.7", cx_volu: "L", cx_wcamt: "20", cx_wcamtu: "gal" }).errs.cx_wcamt, "20 gal of a 75.7 L tank is the whole tank, not more");
  r = run("wc", { cx_vol: "20", cx_wc2a: "25", cx_wc2b: "25" });
  assert.ok(/Old Water Replaced.*43\.8%.*Not 50%.*New Water In Total.*10 gal/.test(r.res.cr_wc2.replace(/<[^>]+>/g, " ")), r.res.cr_wc2);
  r = run("wc", { cx_vol: "20", cx_wcpct: "30", cx_no3: "40" });
  assert.ok(/After A 30% Change.*28 ppm/.test(r.res.cr_no3.replace(/<[^>]+>/g, " ")), r.res.cr_no3);
  assert.ok(/Enter The Change %/.test(run("wc", { cx_vol: "20", cx_no3: "40" }).res.cr_no3));
  assert.strictEqual(J(Object.keys(run("wc", {}).errs)), "[]", "nothing typed: no warnings");

  r = run("dose", { cx_vol: "20", cx_volu: "gal", cx_damt: "5", cx_dunit: "mL", cx_dper: "50", cx_dperu: "gal", cx_dnew: "9", cx_dnewu: "gal" });
  assert.strictEqual(r.rd.tankDose, 2); near(r.rd.newDose, 0.9, 1e-9);
  assert.ok(/For 20 gal.*2 mL.*New Water \(9 gal\).*0\.9 mL/.test(r.res.cr_dose.replace(/<[^>]+>/g, " ")), r.res.cr_dose);
  assert.strictEqual(J(r.rd.rate), J({ amt: 5, unit: "mL", per: 50, perUnit: "gal" }));
  r = run("dose", { cx_vol: "20", cx_damt: "2", cx_dunit: "drops", cx_dper: "10", cx_dperu: "gal" });
  assert.ok(/4 drops/.test(r.res.cr_dose), "drops whole");
  assert.strictEqual(run("dose", { cx_vol: "20", cx_damt: "0", cx_dper: "10" }).errs.cx_damt, "⚠️ Dose Must Be More Than 0");
  assert.strictEqual(run("dose", { cx_vol: "20", cx_damt: "5", cx_dper: "999999" }).errs.cx_dper, "⚠️ Per Looks Too Big (Over 100,000)");

  r = run("med", { cx_vol: "20", cx_volu: "gal", cx_mamt: "1", cx_munit: "mL", cx_mper: "10", cx_mperu: "gal", cx_mdays: "7", cx_mevery: "2" });
  assert.strictEqual(J([r.rd.perDose, r.rd.doses, r.rd.total, r.rd.days]), J([2, 4, 8, 7]));
  assert.ok(/Each Dose.*2 mL.*Doses.*4.*Every 2 Days For 7 Days.*Total Needed.*8 mL/.test(r.res.cr_med.replace(/<[^>]+>/g, " ")), r.res.cr_med);
  r = run("med", { cx_vol: "20", cx_mamt: "1", cx_munit: "tablets", cx_mper: "10", cx_mdays: "5" });
  assert.ok(/Once A Day For 5 Days.*10 tablets/.test(r.res.cr_med.replace(/<[^>]+>/g, " ")), r.res.cr_med);
  r = run("med", { cx_vol: "12", cx_mamt: "1", cx_munit: "tablets", cx_mper: "10", cx_mdays: "7" });
  assert.ok(/Each Dose.*1 tablet.*Total Needed.*7 tablets/.test(r.res.cr_med.replace(/<[^>]+>/g, " ")), "the total from the dose as measured: " + r.res.cr_med);
  assert.strictEqual(run("med", { cx_vol: "20", cx_mdays: "7.5" }).errs.cx_mdays, "⚠️ Course Length Must Be Whole Days");
  assert.strictEqual(run("med", { cx_vol: "20", cx_mdays: "7", cx_mevery: "8" }).errs.cx_mevery, "⚠️ Longer Than The Course");
  assert.strictEqual(run("med", { cx_vol: "20", cx_mdays: "400" }).errs.cx_mdays, "⚠️ Course Length Looks Too Big (Over 365)");

  r = run("vol", { cx_volu: "gal", cx_shape: "rect", cx_vdu: "in", cx_vou: "gal", cx_vl: "24", cx_vw: "12", cx_vh: "16" });
  near(r.rd.calcVol, 19.948, 0.001); assert.strictEqual(J(r.rd.dims), J({ l: 24, w: 12, h: 16, u: "in" }));
  assert.ok(/Rectangle.*19\.9 gal.*After Substrate &amp; Decor.*≈18 gal/.test(r.res.cr_vol.replace(/<[^>]+>/g, " ")), r.res.cr_vol);
  r = run("vol", { cx_shape: "cyl", cx_vdu: "cm", cx_vou: "L", cx_vd: "30", cx_vh: "40" });
  near(r.rd.calcVol, 28.274, 0.001, "30 cm across, 40 cm tall"); assert.strictEqual(r.rd.dims, null, "only a rectangle saves dimensions");
  r = run("vol", { cx_shape: "bow", cx_vdu: "in", cx_vou: "gal", cx_vl: "36", cx_vw: "12", cx_vb: "3", cx_vh: "20" });
  near(r.rd.calcVol, 43.636, 0.001); assert.ok(/Approximate/.test(r.res.cr_vol));
  r = run("vol", { cx_shape: "bow", cx_vdu: "in", cx_vou: "gal", cx_vl: "36", cx_vw: "12", cx_vb: "0", cx_vh: "20" });
  assert.ok(r.rd.calcVol > 0 && !r.errs.cx_vb, "a bow of 0 is allowed");
  assert.ok(run("vol", { cx_shape: "rect", cx_vl: "2000", cx_vw: "2000", cx_vh: "2000" }).errs.cx_vl, "a tank too big to be real");
  assert.strictEqual(run("vol", { cx_shape: "rect", cx_vl: "24", cx_vw: "x", cx_vh: "16" }).errs.cx_vw, "⚠️ Width Must Be A Number");
  assert.strictEqual(run("vol", { cx_shape: "rect", cx_vl: "24", cx_vh: "16" }).rd.calcVol, undefined, "a box left blank: no answer");

  const u = (v, side) => run("units", v, { convSide: side }).rd.units;
  assert.strictEqual(u({ cu_temp_a: "77" }).temp, "25"); assert.strictEqual(u({ cu_temp_b: "25" }, { temp: "b" }).temp, "77");
  assert.strictEqual(u({ cu_temp_a: "78.5" }).temp, "25.8");
  assert.strictEqual(u({ cu_vol_a: "20" }).vol, "75.7"); assert.strictEqual(u({ cu_vol_b: "75.7" }, { vol: "b" }).vol, "20");
  assert.strictEqual(u({ cu_hard_a: "4" }).hard, "71"); assert.strictEqual(u({ cu_hard_b: "125" }, { hard: "b" }).hard, "7");
  assert.strictEqual(u({ cu_ppm_a: "20" }).ppm, "20");
  assert.strictEqual(u({ cu_sal_a: "1.025" }).sal, "33.2"); assert.strictEqual(u({ cu_sal_b: "35" }, { sal: "b" }).sal, "1.026");
  assert.strictEqual(u({ cu_len_a: "24" }).len, "61"); assert.strictEqual(u({ cu_len_b: "90" }, { len: "b" }).len, "35.4");
  assert.strictEqual(run("units", { cu_sal_a: "1.2" }).errs.cu_sal, "⚠️ Salinity In SG Looks Too Big (Over 1.1)");
  assert.strictEqual(run("units", { cu_sal_a: "0.9" }).errs.cu_sal, "⚠️ Salinity In SG Can't Be Below 1");
  assert.strictEqual(run("units", { cu_temp_a: "-200" }).errs.cu_temp, "⚠️ Temperature In °F Can't Be Below -100");
  assert.strictEqual(u({ cu_temp_a: "-40" }).temp, "-40", "negative temperatures convert");
  assert.strictEqual(run("units", { cu_hard_a: "-1" }).errs.cu_hard, "⚠️ Hardness In dKH / dGH Can't Be Negative");
  assert.strictEqual(u({}).temp, "", "blank: blank");
}
console.log("test320 ok");
