// Reptile app model, snake-keeper tools (apps/reptile/www/rmodel.js) on Stephen's real routine: prey size as % of the
// latest weight ("Time To Size Up" / "Prey Too Big", growing 10-15%, adults 5-7%, the animal's own range first, the
// freezer feeder's grams when the feed has none), growth trend, sheds (complete / stuck / eye caps, average, In Blue,
// retained flag), "Saturday after payday" feeding from a biweekly payday, quarantine countdown (service last on Today),
// and the freezer's restock line.
const assert = require("assert");
const M = require("../apps/reptile/www/rmodel.js");
const it = (summary, d) => ({ uid: "u-" + summary, summary, description: JSON.stringify(d) });
let k = 0;
const log = (d) => it("x" + ++k, { sortKey: Date.parse(d.date) + k, ts: Date.parse(d.date) + k, ...d });
const T = "2026-12-24"; // Thursday
const build = (animals, logs, freezer = [], settings = {}) => M.build({ animals, log: logs, freezer }, { today: T, settings });
// 1. prey %: the 74 g hatchling on small hoppers (~10 g = 14%) is on target; at 9 g → 12%; the 1243 g adult on a 50 g
//    small rat is 4% → Time To Size Up; a 707 g adult on 50 g is 7% (on target); 16 g for 74 g = 22% → Prey Too Big
{
  const hatch = it("Pip", { id: "pip", group: "Snake", stage: "baby", feedDays: 7 });
  const big = it("Mo", { id: "mo", species: "Ball Python", feedDays: 28 });
  const mid = it("Ana", { id: "ana", species: "Ball Python", stage: "adult", feedDays: 14 });
  const L = [log({ type: "weight", animalId: "pip", grams: 74, date: "2026-12-10" }), log({ type: "feed", animalId: "pip", preyG: 10.5, date: "2026-12-19" }),
    log({ type: "weight", animalId: "mo", grams: 1243, date: "2026-12-01" }), log({ type: "feed", animalId: "mo", preyG: 50, date: "2026-12-05" }),
    log({ type: "weight", animalId: "ana", grams: 707, date: "2026-12-01" }), log({ type: "feed", animalId: "ana", preyG: 50, date: "2026-12-19" })];
  let m = build([hatch, big, mid], L);
  const [p, mo, ana] = m.animals;
  assert.strictEqual(p.preySize.state, "ok"); assert.deepStrictEqual([p.preySize.lo, p.preySize.hi], [10, 15]); assert.strictEqual(Math.round(p.preySize.pct), 14);
  assert.deepStrictEqual(p.preySize.aim, [7.4, 11.1]);
  assert.strictEqual(mo.preySize.state, "up"); assert.ok(mo.alerts.some((a) => a.text === "Time To Size Up: Prey Is 4% Of Body Weight"));
  assert.ok(m.todayRows.some((r) => r.kind === "alert" && r.a.id === "mo" && /Time To Size Up/.test(r.text)), "on Today");
  assert.strictEqual(ana.preySize.state, "ok");
  m = build([hatch], [...L.slice(0, 1), log({ type: "feed", animalId: "pip", preyG: 16, date: "2026-12-20" })]);
  assert.strictEqual(m.animals[0].preySize.state, "big"); assert.ok(m.animals[0].alerts.some((a) => a.text === "Prey Too Big: 22% Of Body Weight"));
  // the animal's own range wins; no weight → no check; a frog → no check
  m = build([it("Pip", { id: "pip", group: "Snake", stage: "baby", preyPct: [15, 25] })], [...L.slice(0, 1), log({ type: "feed", animalId: "pip", preyG: 16, date: "2026-12-20" })]);
  assert.strictEqual(m.animals[0].preySize.state, "ok"); assert.strictEqual(m.animals[0].preySize.own, true);
  m = build([it("Pip", { id: "pip", group: "Snake" }), it("Kermit", { id: "kermit", group: "Frog", species: "White's Tree Frog" })], [log({ type: "feed", animalId: "pip", preyG: 9, date: T }), log({ type: "weight", animalId: "kermit", grams: 60, date: T })]);
  assert.strictEqual(m.animals[0].preySize, null); assert.strictEqual(m.animals[1].preySize, null);
  // freezer feeder grams stand in when the feed has none
  const fz = it("Small Rats", { id: "small_rats", name: "Small Rats", grams: 50 });
  m = build([it("Mo", { id: "mo", species: "Ball Python", freezerItem: "small_rats" })], [log({ type: "weight", animalId: "mo", grams: 1243, date: T }), log({ type: "feed", animalId: "mo", freezerItem: "small_rats", date: T })], [fz]);
  assert.strictEqual(m.animals[0].preySize.from, "freezer"); assert.strictEqual(m.animals[0].preySize.state, "up");
  assert.strictEqual(m.freezer[0].grams, 50);
  // a bad stored range is ignored (falls back to the rule)
  m = build([it("Pip", { id: "pip", group: "Snake", preyPct: [20, 5] })], [log({ type: "weight", animalId: "pip", grams: 100, date: T })]);
  assert.strictEqual(m.animals[0].preyPct, null); assert.strictEqual(m.animals[0].preySize.state, "none"); assert.deepStrictEqual(m.animals[0].preySize.aim, [5, 7]);
}
// 2. growth trend: newest weight vs one about a month before; grams with ounces
{
  const L = [["2026-10-01", 39], ["2026-11-20", 52], ["2026-12-01", 55], ["2026-12-22", 61]].map(([date, grams]) => log({ type: "weight", animalId: "j", grams, date }));
  const g = build([it("Jag", { id: "j", feedDays: 7 })], L).animals[0].growth;
  assert.strictEqual(g.word, "Up"); assert.strictEqual(g.delta, 9); assert.strictEqual(g.days, 32); assert.strictEqual(g.text, "Up 9 g (0.32 oz) In 32 Days");
  const s = build([it("Jag", { id: "j" })], [log({ type: "weight", animalId: "j", grams: 583, date: "2026-11-24" }), log({ type: "weight", animalId: "j", grams: 585, date: T })]).animals[0].growth;
  assert.strictEqual(s.word, "Steady"); assert.strictEqual(s.text, "Steady Over 30 Days");
}
// 3. sheds: labels, average interval, In Blue since, retained flag for stuck and eye caps (not for complete / in pieces)
{
  assert.strictEqual(M.QUALITY.clean, "Complete (One Piece)"); assert.deepStrictEqual(M.QPICK, ["clean", "pieces", "stuck", "eyecaps"]);
  const L = [["2026-09-01", "clean"], ["2026-10-15", "pieces"], ["2026-11-28", "eyecaps"]].map(([date, quality]) => log({ type: "shed", animalId: "g", quality, date }));
  let a = build([it("Green", { id: "g", feedDays: 14 })], L).animals[0];
  assert.strictEqual(a.shedAvg, 44); assert.strictEqual(a.badShed, false, "26 days ago: no longer flagged");
  a = build([it("Green", { id: "g", feedDays: 14 })], [...L, log({ type: "shed", animalId: "g", quality: "stuck", date: "2026-12-20" })]).animals[0];
  assert.strictEqual(a.badShed, true); assert.ok(a.alerts.some((x) => x.k === "shed"));
  a = build([it("Green", { id: "g", feedDays: 14 })], [...L, log({ type: "shed", animalId: "g", quality: "eyecaps", date: "2026-12-22" })]).animals[0];
  assert.ok(a.alerts.some((x) => x.text === "Retained Eye Caps: Check Them"));
  a = build([it("Green", { id: "g", feedDays: 14 })], [log({ type: "feed", animalId: "g", date: "2026-12-10" }), log({ type: "blue", animalId: "g", date: "2026-12-18" })]).animals[0];
  assert.strictEqual(a.status, "blue"); assert.strictEqual(a.blueSince, "2026-12-18");
}
// 4. payday feeding: paid Fri Dec 18 2026, every 14 days → feeding Saturdays Dec 19, Jan 2, Jan 16…
{
  const S = { payday: "2026-12-18", payEvery: 14 };
  assert.strictEqual(M.payFeedOnOrAfter("2026-12-20", "2026-12-18", 14, 6), "2027-01-02");
  assert.strictEqual(M.payFeedOnOrAfter("2026-12-19", "2026-12-18", 14, 6), "2026-12-19");
  assert.strictEqual(M.payFeedOnOrAfter("2026-11-01", "2026-12-18", 14, 6), "2026-11-07", "paydays before the anchor too");
  const a14 = it("Ana", { id: "ana", feedDays: 14, sched: "payday" }), a28 = it("Mo", { id: "mo", feedDays: 28, sched: "payday" }), weekly = it("Pip", { id: "pip", feedDays: 7 });
  const L = [log({ type: "feed", animalId: "ana", date: "2026-12-19" }), log({ type: "feed", animalId: "mo", date: "2026-12-19" }), log({ type: "feed", animalId: "pip", date: "2026-12-19" })];
  let m = build([a14, a28, weekly], L, [], S);
  assert.strictEqual(m.animals[0].due, "2027-01-02"); assert.strictEqual(m.animals[1].due, "2027-01-16"); assert.strictEqual(m.animals[2].due, "2026-12-26", "every-N animals unchanged");
  assert.strictEqual(m.pay.next, "2027-01-02"); assert.deepStrictEqual(m.pay.animals.map((a) => a.name), ["Ana"]);
  // the feeding weekday setting moves it (Sunday after payday); a refusal retries after the retry days, not the next payday
  m = build([a14], L, [], { ...S, feedDay: 0 }); assert.strictEqual(m.animals[0].due, "2027-01-03");
  m = build([a14], [log({ type: "refuse", animalId: "ana", date: "2026-12-19" })], [], S); assert.strictEqual(m.animals[0].due, "2026-12-23"); assert.strictEqual(m.animals[0].status, "late");
  // never fed: the next payday Saturday; no payday set: every N days as before
  m = build([a14], [], [], S); assert.strictEqual(m.animals[0].due, "2027-01-02");
  m = build([a14], L); assert.strictEqual(m.animals[0].due, "2027-01-02"); assert.strictEqual(m.pay, null);
  m = build([a14], [log({ type: "feed", animalId: "ana", date: "2026-12-12" })]); assert.strictEqual(m.animals[0].due, "2026-12-26");
}
// 5. quarantine (the polish fields qSince / qDays / qEnded; 60 days when not set): countdown, service last on Today, done → a row to end it; ended → gone
{
  const q = it("New", { id: "new", feedDays: 7, qSince: "2026-12-01", qDays: 90 }), old = it("Old", { id: "old", feedDays: 7 });
  const L = [log({ type: "feed", animalId: "new", date: "2026-12-10" }), log({ type: "feed", animalId: "old", date: "2026-12-17" })];
  let m = build([q, old], L);
  assert.deepStrictEqual({ ...m.animals[0].quarantine }, { start: "2026-12-01", days: 90, day: 24, done: false, ends: "2027-03-01", left: 67 });
  assert.deepStrictEqual(m.todayRows.filter((r) => r.kind === "feed").map((r) => r.a.name), ["Old", "New"], "the quarantined animal (later overdue) still comes last");
  assert.strictEqual(m.todayRows.find((r) => r.a && r.a.name === "New").q, true);
  m = build([it("New", { id: "new", feedDays: 7, qSince: "2026-10-01", qDays: 60 })], []);
  assert.strictEqual(m.animals[0].quarantine.done, true); assert.ok(m.todayRows.some((r) => r.kind === "quarantine" && r.text === "Quarantine Done"));
  assert.ok(m.todayRows.every((r) => !r.q), "a finished quarantine no longer sorts last");
  m = build([it("New", { id: "new", qSince: "2026-10-01", qDays: 60, qEnded: true })], []); assert.strictEqual(m.animals[0].quarantine, null);
  m = build([it("New", { id: "new", qSince: "soon", qDays: -4 })], []); assert.strictEqual(m.animals[0].quarantine, null);
  m = build([it("New", { id: "new", qSince: "2026-12-20" })], []); assert.strictEqual(m.animals[0].quarantine.days, 60);
}
// 6. freezer restocks: the last restock's count and price, newest first
{
  const fz = it("Fuzzies", { id: "fuzzies", name: "Fuzzies", grams: 4 });
  const L = [log({ type: "freezer", item: "fuzzies", kind: "buy", qty: 25, price: 30, date: "2026-11-01" }), log({ type: "freezer", item: "fuzzies", kind: "buy", qty: 50, price: 55, date: "2026-12-12" }), log({ type: "freezer", item: "fuzzies", kind: "pull", qty: 1, date: "2026-12-20" })];
  const f = build([], L, [fz]).freezer[0];
  assert.strictEqual(f.count, 74); assert.strictEqual(f.lastBuy, "2026-12-12"); assert.strictEqual(f.lastBuyQty, 50); assert.strictEqual(f.lastBuyPrice, 55);
  assert.deepStrictEqual(f.restocks.map((l) => l.d.qty), [50, 25]);
}
console.log("test1022 ok");
