// Replay a saved screen trace to N steps and print the supplies list (each record's fields), to compare before / after a step.
// REPO=<checkout> node dump-supply.js <trace.json> <steps> [name filter]
const fs = require("fs"); const F = require("./fuzz.js");
(async () => {
  const x = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const n = +process.argv[3], f = process.argv[4] || "";
  const S = await F.runTrace(x.seed, x.trace.slice(0, n), { photoCheck: false });
  for (const it of S.lastSnap.supplies) if (!f || it.summary.includes(f)) console.log(`SUPPLY ${it.summary} ${it.description}`);
  for (const it of S.lastSnap.log.slice(-3)) console.log(`LOG ${it.summary} ${it.description.slice(0, 300)}`);
  if (S.fail) for (const q of S.fail.fails) console.log(`[${q.inv}] ${q.msg}`);
  process.exit(0);
})();
