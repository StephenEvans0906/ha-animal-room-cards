// test3198 (D9 #18): old text that plainly reads as a number or date is read by Corkbark for every feature, and the
// stored text is never rewritten: Feeds Every "every 10 days" → reminders every 10 (it used to be 7), "10-14" → 10,
// weight "52g" → 52 g on the chart, humidity "60%" → 60, target "84-88" → Day 84–88°F, Prey % "10-15%" → 10–15%, a
// never-fed animal with Acquired "10/15/2026" is due from Oct 15, Quarantine Since "12/01/2026" (60 days) reads plainly,
// payday "12/19/2026" turns After Payday on, and a feeder's "30g" gives prey size. Text that can't be read
// ("Spring 2024") is shown as typed.
const assert = require("assert");
const { bootOld, act, J } = require("./corkbark-d9-rig.js");
(async () => {
  const T = await bootOld();
  const raw = J(T.R.db.lists);
  const a = (n) => T.R.model.animals.find((x) => x.name === n);
  assert.strictEqual(a("Betty").feedDays, 10);
  assert.strictEqual(a("Snakey").feedDays, 10);
  assert.strictEqual(a("Kyle").lastW.g, 52);
  assert.deepStrictEqual(a("Betty").targets.find((t) => t.k === "tDay") && [a("Betty").targets.find((t) => t.k === "tDay").min, a("Betty").targets.find((t) => t.k === "tDay").max], [84, 88]);
  assert.strictEqual(J(a("Kyle").preyPct), "[10,15]");
  assert.strictEqual(a("Betty").acquired, "2026-10-15");
  assert.strictEqual(a("Betty").due, "2026-10-26", "due from Oct 15 (every 10 days, Saturday feeding)");
  assert.strictEqual(a("Betty").sex, "Female"); assert.strictEqual(a("Betty").stage, "adult");
  assert.strictEqual(a("Loki").sex, "Male"); assert.strictEqual(a("Loki").acquired, "Spring 2024");
  const rd = T.R.model.logs.find((l) => l.uid === "ol-4"); assert.strictEqual(rd.d.rh, 60);
  const sh = T.R.model.logs.find((l) => l.uid === "ol-3"); assert.strictEqual(sh.d.quality, "pieces", "In Sections reads as In Pieces");
  assert.ok(T.R.model.pay && T.R.model.pay.next, "payday 12/19/2026 read");
  // Details: Betty's quarantine reads plainly; Loki's Acquired as typed
  await act(T, "tab", { t: "animals" }); await act(T, "animal", { id: a("Betty").id }); await act(T, "atab", { t: "details" });
  const det = T.$("main").textContent.replace(/\s+/g, " ");
  assert.ok(/QuarantineSince Dec 1, 2026 \(60 Days\)/.test(det), det.slice(0, 900));
  assert.ok(/FeedingEvery 10 Days/.test(det));
  await act(T, "tab", { t: "animals" }); await act(T, "animal", { id: "loki" }); await act(T, "atab", { t: "details" });
  assert.ok(/AcquiredSpring 2024/.test(T.$("main").textContent.replace(/\s+/g, " ")));
  assert.strictEqual(J(T.R.db.lists), raw, "reading writes nothing");
  console.log("test3198 ok: old text that reads as a number or date is read everywhere; the stored text stays");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
