// Brumation, the model (test1442): Brumation entries (start / end) make periods; while one is open the animal's feeding
// is paused (no due or late feed, no Today feed row, not in Coming Up, not counted in freezer weeks), "N Refusals In A
// Row" and "Losing Weight" notes are held back, Today asks for a weigh-in once a week (weight-tracked animals only), and
// the weight change since the start is plain numbers. Ending it brings feeding back, first due a week after the end
// (or one schedule when shorter), and the period goes to the history with its own weight change.
const assert = require("assert");
const M = require("../apps/reptile/www/rmodel.js");
let n = 0;
const it = (o, s) => ({ uid: "u" + ++n, summary: s || "x", description: JSON.stringify(o) });
const A = (o = {}) => it({ id: "noodle", feedDays: 7, freezerItem: "mice", ...o }, "Noodle");
const L = (o, h = 12) => it({ animalId: "noodle", sortKey: Date.parse(`${o.date}T${String(h).padStart(2, "0")}:00:00Z`), ...o });
const fz = [it({ id: "mice", name: "Small Mice" }, "Small Mice")];
const base = [L({ type: "feed", date: "2026-11-01" }), L({ type: "weight", grams: 400, date: "2026-11-20" })];
const start = L({ type: "brum", phase: "start", what: "Started", date: "2026-12-01" });

// before: late for a feed, three refusals, losing weight
const pre = [...base, L({ type: "weight", grams: 390, date: "2026-11-25" }), L({ type: "weight", grams: 380, date: "2026-11-28" }), L({ type: "refuse", date: "2026-11-26" }), L({ type: "refuse", date: "2026-11-27" }), L({ type: "refuse", date: "2026-11-28" })];
let m = M.build({ animals: [A()], log: pre, freezer: fz }, { today: "2026-12-24" });
let a = m.animals[0];
assert.strictEqual(a.status, "late"); assert.ok(a.alerts.some((x) => x.k === "refuse") && a.alerts.some((x) => x.k === "weight"));
assert.ok(m.freezer[0].perWeek > 0);
// brumating: paused, notes held back, weekly weigh-in
m = M.build({ animals: [A()], log: [...pre, start, L({ type: "weight", grams: 372, date: "2026-12-10" })], freezer: fz }, { today: "2026-12-24" });
a = m.animals[0];
assert.strictEqual(a.status, "brum"); assert.strictEqual(a.statusText, "Brumating Since Dec 1, Feeding Paused"); assert.strictEqual(a.due, null);
assert.ok(!a.alerts.some((x) => x.k === "refuse" || x.k === "weight"), "refusal and weight-loss notes paused");
assert.ok(!m.todayRows.some((r) => r.kind === "feed")); assert.ok(!m.upcoming.length);
assert.strictEqual(m.freezer[0].perWeek, 0, "a brumating animal isn't counted for freezer weeks");
assert.strictEqual(a.brum.start, "2026-12-01"); assert.strictEqual(a.brum.day, 24);
assert.strictEqual(a.brum.base.g, 380, "from the newest weight on or before the start"); assert.strictEqual(a.brum.last.g, 372); assert.strictEqual(a.brum.delta, -8);
assert.strictEqual(a.brum.lastWeigh, "2026-12-10"); assert.strictEqual(a.brum.weighNext, "2026-12-17"); assert.strictEqual(a.brum.weighDue, true);
const w = m.todayRows.find((r) => r.kind === "weigh");
assert.ok(w && w.state === "due" && w.text === "Brumation Weigh-In (Last Dec 10)");
assert.ok(M.isDueRow(w) && m.dueCount === 1 && M.widgetData(m).rows[0].text === "Brumation Weigh-In (Last Dec 10)");
// weighed this week: no row
m = M.build({ animals: [A()], log: [...pre, start, L({ type: "weight", grams: 370, date: "2026-12-20" })] }, { today: "2026-12-24" });
assert.ok(!m.todayRows.some((r) => r.kind === "weigh")); assert.strictEqual(m.animals[0].brum.weighNext, "2026-12-27");
// an animal that doesn't track weight isn't asked to weigh
m = M.build({ animals: [A({ trackWeight: false, group: "amphibian" })], log: [start] }, { today: "2026-12-24" });
assert.strictEqual(m.animals[0].status, "brum"); assert.ok(!m.todayRows.some((r) => r.kind === "weigh"));
// feeding not tracked: no "Feeding Paused"
m = M.build({ animals: [A({ feedMode: "none" })], log: [start] }, { today: "2026-12-24" });
assert.strictEqual(m.animals[0].statusText, "Brumating Since Dec 1");
// no weight before (within 60 days) and none after: no change shown
m = M.build({ animals: [A()], log: [L({ type: "weight", grams: 500, date: "2026-06-01" }), start] }, { today: "2026-12-24" });
assert.strictEqual(m.animals[0].brum.delta, null); assert.strictEqual(m.animals[0].brum.base, null);
// a start in the future isn't open yet; a second start while one is open is ignored; an end before the start is ignored
m = M.build({ animals: [A()], log: [...base, L({ type: "brum", phase: "start", date: "2026-12-30" })] }, { today: "2026-12-24" });
assert.notStrictEqual(m.animals[0].status, "brum");
m = M.build({ animals: [A()], log: [...base, start, L({ type: "brum", phase: "start", date: "2026-12-05" }), L({ type: "brum", phase: "end", date: "2026-11-20" }, 13)] }, { today: "2026-12-24" });
assert.strictEqual(m.animals[0].brum.start, "2026-12-01");

// ended: feeding is back, first due a week after the end; the period is in the history
const end = L({ type: "brum", phase: "end", what: "Ended", date: "2026-12-20" }, 13);
m = M.build({ animals: [A()], log: [...pre, start, L({ type: "weight", grams: 372, date: "2026-12-10" }), end], freezer: fz }, { today: "2026-12-24" });
a = m.animals[0];
assert.strictEqual(a.brum, null); assert.strictEqual(a.due, "2026-12-27"); assert.strictEqual(a.status, "ok"); assert.strictEqual(a.statusText, "Next Feed Dec 27");
assert.ok(!m.todayRows.some((r) => r.kind === "weigh"));
assert.strictEqual(a.brumPast.length, 1); assert.strictEqual(a.brumPast[0].days, 20); assert.strictEqual(a.brumPast[0].delta, -8);
assert.ok(a.alerts.some((x) => x.k === "refuse"), "notes come back after it ends");
m = M.build({ animals: [A()], log: [...pre, start, end], freezer: fz }, { today: "2026-12-28" });
assert.strictEqual(m.animals[0].status, "late", "a week after the end with no feed: late again");
// a shorter schedule: one schedule after the end
m = M.build({ animals: [A({ feedDays: 3 })], log: [...base, start, end] }, { today: "2026-12-21" });
assert.strictEqual(m.animals[0].due, "2026-12-23");
// the Feeding Day still rounds it (Saturdays)
m = M.build({ animals: [A()], log: [...base, start, end] }, { today: "2026-12-21", settings: { feedDay: 6 } });
assert.strictEqual(m.animals[0].due, "2027-01-02");
// a feed after the end: the usual rule
m = M.build({ animals: [A()], log: [...base, start, end, L({ type: "feed", date: "2026-12-22" }, 14)] }, { today: "2026-12-24" });
assert.strictEqual(m.animals[0].due, "2026-12-29");
// history: newest first, more than one
m = M.build({ animals: [A()], log: [L({ type: "brum", phase: "start", date: "2025-11-01" }), L({ type: "brum", phase: "end", date: "2026-02-01" }, 13), start, end] }, { today: "2026-12-24" });
assert.deepStrictEqual(m.animals[0].brumPast.map((p) => p.start), ["2026-12-01", "2025-11-01"]);
// care schedules carry on while brumating
m = M.build({ animals: [A({ care: { water: 3 }, careSet: { water: "2026-12-01" } })], log: [start] }, { today: "2026-12-24" });
assert.ok(m.todayRows.some((r) => r.kind === "care"));
// archived: no open brumation
m = M.build({ animals: [A({ archived: true })], log: [start] }, { today: "2026-12-24" });
assert.strictEqual(m.animals[0].brum, null);
console.log("test1442 ok: brumation pauses feeding and notes, weekly weigh-in, plain weight change, restores, history");
