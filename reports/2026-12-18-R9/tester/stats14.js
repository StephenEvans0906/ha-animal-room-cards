// counts what the R7 and R8 parts of the tester exercised: syncs through sync.js, follow-up syncs, Loss/Sale judged on a text row
const { gen } = require("./run14.js");
const { Sim } = require("./lib14.js");
const S = +process.argv[2], N = +process.argv[3], F = +process.argv[4];
const tot = { seeds: 0, syncs: 0, third: 0, conflicts: 0, left: 0, textJudged: 0, textOver: 0, textBefore: 0, textPast: 0, recounted: 0, renamedApart: 0, removedApart: 0, keptApart: 0, textRetyped: 0, textEarlier: 0 };
for (let seed = F; seed < F + S; seed++) {
  const acts = gen(seed, N), s = new Sim(); s.setup(acts[0].legacy ? Date.UTC(2026, 10, 1, 15) : Date.UTC(2026, 10, 1, 15), acts[0].legacy);
  for (let i = 1; i < acts.length; i++) { const r = s.act(acts[i]); if (acts[i].k === "merge" && r.res && /Recounted/.test(r.res.summary || "")) tot.recounted++; if (s.check().length) break; }
  tot.seeds++; const st = s.syncStats || {}; tot.syncs += st.syncs || 0; tot.third += st.third || 0; tot.conflicts += st.conflicts || 0; tot.left += st.left || 0;
  tot.textJudged += s.textJudged || 0; tot.textOver += s.textOver || 0; tot.textBefore += s.textBefore || 0; tot.textPast += s.textPast || 0; tot.renamedApart += s.syncRenamed || 0; tot.removedApart += s.syncRemoved || 0; tot.keptApart += s.syncKept || 0; tot.textRetyped += s.textRetyped || 0; tot.textEarlier += s.textEarlier || 0;
}
console.log(JSON.stringify(tot));
