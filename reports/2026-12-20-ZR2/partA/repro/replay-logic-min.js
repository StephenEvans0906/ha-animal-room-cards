// Replays the logic fuzzer's shrunk Z2 plans (K2-K5, K9) on a checkout: each plan's steps, then the invariants.
// REPO=<checkout> node replay-logic-min.js [dir of logic-*-min.json, default the Z2 report's out/]
const fs = require("fs"), path = require("path");
const LF = require("./logicfuzz.js");
const dir = process.argv[2] || process.env.Z2OUT || "/root/w/dr/reports/2026-12-19-Z2/out";
let bad = 0;
for (const f of fs.readdirSync(dir).filter((x) => /^logic-\d+-min\.json$/.test(x)).sort()) {
  const { seed, plan } = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  const r = LF.runPlan(seed, plan, { known: false });
  console.log(`${f}: ${plan.length} steps: ${r.fails.length ? "FAIL at step " + r.step + ": " + r.fails.join(" ;; ") : "ok"}\n  ${r.hist.join("\n  ")}`);
  if (r.fails.length) bad++;
}
// K9: a new tank's starting entries get distinct timestamps
const FL = require(path.join(process.env.REPO || "/root/w/zr2wA", "app/www/fishlogic.js"));
const L = { tanks: [], log: [], supplies: [], deleted: [] }; let u = 0;
const apply = (ops) => { for (const op of ops) { const a = L[op.list]; if (op.op === "add") a.push({ uid: "u" + ++u, summary: op.summary, description: op.description }); else { const i = a.findIndex((x) => x.uid === op.uid); if (op.op === "remove") a.splice(i, 1); else a[i] = { ...a[i], description: op.description }; } } };
const now = Date.UTC(2026, 4, 1, 16);
let r = FL.SCRIPTS.fish_tank_update(L, { tank: "QT", changes: { name: "QT", livestock: [] }, add: true }, { now }); apply(r.ops);
const id = r.result.id;
for (const w of ["Neon", "Amano", "Guppy"]) { r = FL.SCRIPTS.fish_log(L, { tank: id, type: "added", what: w, count: 3, as_new: true }, { now }); apply(r.ops); }
const ts = L.log.map((x) => JSON.parse(x.description).ts);
console.log(`K9: fish_tank_update add returned id ${JSON.stringify(id)}; three starting Added entries logged in the same ms have ts ${JSON.stringify(ts)}: ${new Set(ts).size === 3 ? "distinct" : "SHARED"}`);
if (new Set(ts).size !== 3 || id == null) bad++;
console.log(bad ? `RESULT: ${bad} failing` : "RESULT: ok");
process.exit(bad ? 1 : 0);
