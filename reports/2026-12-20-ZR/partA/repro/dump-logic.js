// Runs a logic fuzz plan up to a step and prints the state of one tank / row and the last step's edit.
// REPO=<checkout> node dump-logic.js <seed> <steps-in-plan> <stop-after-step> <tank name> [row name]   or   ... file:<plan.json>
const path = require("path"); const LF = require("./logicfuzz.js");
const [seedA, nA, stopA, tank, row] = process.argv.slice(2);
const plan = /^file:/.test(seedA) ? JSON.parse(require("fs").readFileSync(seedA.slice(5), "utf8")).plan : LF.planOf(+seedA, +nA);
const seed = /^file:/.test(seedA) ? JSON.parse(require("fs").readFileSync(seedA.slice(5), "utf8")).seed : +seedA;
const show = (label, r) => {
  const t = r.S.tanks().find((x) => x.name === tank); if (!t) return console.log(label, "no tank", tank);
  console.log(`--- ${label}: tank ${t.name} (${t.id}) rows ${JSON.stringify((t.livestock || []).map((x) => [x.name, x.count]))}`);
  for (const x of t.livestock || []) if (!row || x.name === row) console.log(`  row ${x.name}: ${JSON.stringify(x)}`);
  console.log(`  gone ${JSON.stringify(t.gone || [])}`);
  for (const e of r.S.logs().filter((e) => e.tankId === t.id || (e.fx && e.fx.tank === t.id))) console.log(`  log ${e.id} ${e.date} ts=${e.ts} ${e.type} ${e.what} ${e.count} rid=${e.rid || "-"} row=${e.row || "-"} fx=${JSON.stringify(e.fx)}${e.move ? " move=" + e.move : ""}`);
};
const stop = +stopA;
const a = LF.runPlan(seed, plan.slice(0, stop), { known: false }); show(`after step ${stop - 1}${a.fails.length ? " (FAIL " + a.fails.join(";") + ")" : ""}`, a);
const b = LF.runPlan(seed, plan.slice(0, stop + 1), { known: false }); console.log("step:", b.hist[b.hist.length - 1]); show(`after step ${stop}${b.fails.length ? " (FAIL " + b.fails.join(";") + ")" : ""}`, b);
