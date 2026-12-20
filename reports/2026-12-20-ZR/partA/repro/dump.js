// Replay a saved trace and print the tanks, rows (with base) and log entries at the end; optional extra steps after it.
// REPO=<checkout> node dump.js <trace.json> [stepsToKeep]
const fs = require("fs"); const F = require("./fuzz.js");
(async () => {
  const x = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const n = process.argv[3] ? +process.argv[3] : x.trace.length;
  const S = await F.runTrace(x.seed, x.trace.slice(0, n), { photoCheck: false });
  for (const l of S.log) console.log(l);
  if (S.fail) for (const f of S.fail.fails) console.log(`[${f.inv}] ${f.msg}`);
  const snap = S.lastSnap;
  for (const it of snap.tanks) { const d = JSON.parse(it.description); console.log(`TANK ${d.name} ${d.id} gone=${JSON.stringify(d.gone || [])}`); for (const r of d.livestock || []) console.log(`   ${r.name}: ${JSON.stringify(r.count)} base=${JSON.stringify(r.base)}`); }
  for (const it of snap.log) { const d = JSON.parse(it.description); console.log(`LOG ${d.date} ${d.type} ${d.what} ${d.count} rid=${d.rid} tank=${d.tankId} ts=${d.ts} note=${d.note || ""} fx=${JSON.stringify(d.fx)}`); }
  process.exit(0);
})();
