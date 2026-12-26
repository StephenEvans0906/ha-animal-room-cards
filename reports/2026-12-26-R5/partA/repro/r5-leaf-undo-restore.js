// R5: Leaflitter fuzz stop at seed 54010 (step 293: Undo after a Restore; the fuzzer saw a Split's number not moved). Replays
// the trace in steps and prints, for the bins the Split touched, the count and the Split entries before the Restore, after it
// and after its Undo.   REPO=<checkout> node r5-leaf-undo-restore.js [fail.json]
const path = require("path"), fs = require("fs");
const F = require(path.join(__dirname, "d2/leaflitter/fuzz.js"));
const x = JSON.parse(fs.readFileSync(process.argv[2] || path.join(__dirname, "../out/fuzz/leaflitter/fail-54010.json"), "utf8"));
(async () => {
  const look = (S, why) => {
    const w = S.h.w, bins = w.IsoApp.store.lists.tanks.map((t) => [t.summary, JSON.parse(t.description)]), log = w.IsoApp.store.lists.log.map((t) => JSON.parse(t.description));
    const want = bins.filter(([n]) => /^Dairy Cow( #\d+)?$/.test(n));
    console.log(`-- ${why}: ${bins.length} bins, ${log.length} entries`);
    for (const [n, d] of want) { const sp = log.filter((e) => e.species === n && /Split/.test(e.event)).map((e) => `${e.event} ${e.qty} ${e.date}${e.pair ? " pair " + String(e.pair).slice(-6) : ""} id ${String(e.id).slice(-8)}`); console.log(`   ${n}: count ${JSON.stringify(d.count)} base ${JSON.stringify(d.countBase && { n: d.countBase.n, at: d.countBase.at })} · ${sp.join(" | ")}`); }
  };
  const S = await F.runTrace(x.seed, x.trace.slice(0, -2), { keepOpen: true }); look(S, "before the Restore (step 291 done)");
  S.h.close();
  const S2 = await F.runTrace(x.seed, x.trace.slice(0, -1), { keepOpen: true }); look(S2, "after the Restore (step 292)"); S2.h.close();
  const S3 = await F.runTrace(x.seed, x.trace, { keepOpen: true }); look(S3, "after its Undo (step 293)"); console.log("fuzzer:", JSON.stringify(S3.fail && S3.fail.fails)); S3.h.close();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
