// R6 part S (class: junk that gets through / two readers). The calculators read numbers with their own reader
// (cards/calculators.js `num`), which takes a decimal comma ("0,5" = 0.5), while every other Siphon box (ARC.readNum, "one
// comma rule in every app") refuses it with "Use A Period For Decimals". The dose worked out this way is what
// "Save To <tank>'s Doses" saves. Pure: the calculators' compute() and ARC.readNum on the same text.
// Run: REPO=<checkout> node repro/r6s-calc-comma.js
const path = require("path"), fs = require("fs");
const REPO = process.env.REPO || "/root/w/r10wS";
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const w = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" }).window;
for (const f of ["cards/shared.js", "cards/calculators.js"]) w.eval(fs.readFileSync(path.join(REPO, f), "utf8"));
const { CALC, readNum } = w.ARC;
const out = [];
for (const s of ["0,5", "12,5", "1,5", "2.5"]) {
  const box = { cx_vol: "20", cx_volu: "gal", cx_damt: s, cx_dunit: "mL", cx_dper: "10", cx_dperu: "gal" };
  const r = CALC.compute("dose", (id) => box[id] ?? "", {});
  const rn = readNum(s, "amount", "Dose Amount");
  out.push(`Dose ${JSON.stringify(s)} mL per 10 gal, 20 gal tank → calculator: ${r.errs.cx_damt || `rate ${JSON.stringify(r.rd.rate)}, tank dose ${r.rd.tankDose}`} | Edit Tank / Log Something (readNum): ${rn.err || rn.v}`);
}
for (const s of ["12,5"]) {
  const r = CALC.compute("wc", (id) => ({ cx_vol: s, cx_volu: "gal", cx_wcpct: "30" })[id] ?? "", {});
  out.push(`Water Volume ${JSON.stringify(s)} gal → calculator volume ${r.rd.vol} | readNum: ${readNum(s, "value", "Volume").err}`);
}
console.log(out.join("\n"));
