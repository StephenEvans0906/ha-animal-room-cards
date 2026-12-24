// Reptile app (apps/reptile): the model. Feeding due dates (any day / a feeding weekday, refusal retry, in blue, after a
// shed), the freezer count (Recount + Bought − Pulled), alerts, care schedules, the Today list and the widget rows.
const assert = require("assert");
const M = require("../apps/reptile/www/rmodel.js");
const it = (summary, d, uid) => ({ uid: uid || "u-" + summary + Math.random(), summary, description: JSON.stringify(d) });
let k = 0;
const log = (d) => it("x", { sortKey: Date.parse(d.date) + (++k), ts: Date.parse(d.date) + k, ...d });
const lists = (animals, logs, freezer = []) => ({ animals, log: logs, freezer });
const T = "2026-12-24"; // a Thursday
// 1. fed 7 days ago, every 7: due today; fed 8 days ago: late; fed today: next in 7
{
  const a = it("Noodle", { id: "noodle", feedDays: 7 });
  let m = M.build(lists([a], [log({ type: "feed", animalId: "noodle", date: "2026-12-17" })]), { today: T });
  assert.strictEqual(m.animals[0].status, "due"); assert.strictEqual(m.animals[0].statusText, "Feed Due Today");
  m = M.build(lists([a], [log({ type: "feed", animalId: "noodle", date: "2026-12-16" })]), { today: T });
  assert.strictEqual(m.animals[0].status, "late"); assert.ok(/Overdue Since Yesterday/.test(m.animals[0].statusText), m.animals[0].statusText);
  m = M.build(lists([a], [log({ type: "feed", animalId: "noodle", date: T })]), { today: T });
  assert.strictEqual(m.animals[0].due, "2026-12-31"); assert.strictEqual(m.animals[0].status, "ok");
  // a refusal: offered again after retryDays (default 4, setting 2)
  m = M.build(lists([a], [log({ type: "refuse", animalId: "noodle", date: "2026-12-22" })]), { today: T });
  assert.strictEqual(m.animals[0].due, "2026-12-26");
  m = M.build(lists([a], [log({ type: "refuse", animalId: "noodle", date: "2026-12-22" })]), { today: T, settings: { retryDays: 2 } });
  assert.strictEqual(m.animals[0].status, "due");
  // feeding weekday Saturday: fed Sat Dec 19, every 7 → Sat Dec 26
  m = M.build(lists([a], [log({ type: "feed", animalId: "noodle", date: "2026-12-19" })]), { today: T, settings: { feedDay: 6 } });
  assert.strictEqual(m.animals[0].due, "2026-12-26");
  // in blue pauses; a shed after blue → due the day after the shed
  m = M.build(lists([a], [log({ type: "feed", animalId: "noodle", date: "2026-12-01" }), log({ type: "blue", animalId: "noodle", date: "2026-12-10" })]), { today: T });
  assert.strictEqual(m.animals[0].status, "blue"); assert.strictEqual(m.todayRows.filter((r) => r.kind === "feed").length, 0);
  m = M.build(lists([a], [log({ type: "feed", animalId: "noodle", date: "2026-12-01" }), log({ type: "blue", animalId: "noodle", date: "2026-12-10" }), log({ type: "shed", animalId: "noodle", date: "2026-12-20", quality: "clean" })]), { today: T });
  assert.strictEqual(m.animals[0].due, "2026-12-21"); assert.strictEqual(m.animals[0].status, "late");
  // never fed / no schedule
  m = M.build(lists([a, it("Rex", { id: "rex", noFeedTracking: true })], []), { today: T });
  assert.strictEqual(m.animals[0].statusText, "No Feeds Logged Yet"); assert.strictEqual(m.animals[1].statusText, "No Feeding Schedule");
  assert.strictEqual(m.dueCount, 0);
}
// 2. freezer: recount 10, bought 20, pulled 3 → 27; a recount after resets; low by threshold and by weeks left
{
  const fz = it("Small Rats", { id: "small_rats", name: "Small Rats", low: 5 });
  const a = it("Noodle", { id: "noodle", feedDays: 7, freezerItem: "small_rats" });
  const L = [log({ type: "freezer", item: "small_rats", kind: "count", qty: 10, date: "2026-12-01" }), log({ type: "freezer", item: "small_rats", kind: "buy", qty: 20, price: 40, date: "2026-12-02" })];
  for (let i = 0; i < 3; i++) L.push(log({ type: "freezer", item: "small_rats", kind: "pull", qty: 1, animalId: "noodle", date: "2026-12-1" + i }));
  let m = M.build(lists([a], L, [fz]), { today: T });
  assert.strictEqual(m.freezer[0].count, 27); assert.strictEqual(m.freezer[0].low, false); assert.strictEqual(Math.round(m.freezer[0].weeks), 27);
  L.push(log({ type: "freezer", item: "small_rats", kind: "count", qty: 1, date: "2026-12-20" }));
  m = M.build(lists([a], L, [fz]), { today: T });
  assert.strictEqual(m.freezer[0].count, 1); assert.strictEqual(m.freezer[0].low, true);
  assert.ok(m.todayRows.some((r) => r.kind === "freezer" && /Small Rats: 1 Left/.test(r.text)));
  // money: the freezer buy counts as spent this month
  assert.strictEqual(m.money.month.out, 40); assert.strictEqual(m.money.month.net, -40);
}
// 3. alerts: 3 refusals, losing weight over 3 weighings, retained shed; care due and late on Today; widget rows
{
  const a = it("Gus", { id: "gus", feedDays: 10, care: { mist: 1, water: 3 } });
  const L = [log({ type: "feed", animalId: "gus", date: "2026-11-01" }), ...["2026-12-10", "2026-12-14", "2026-12-18"].map((d) => log({ type: "refuse", animalId: "gus", date: d })),
    log({ type: "weight", animalId: "gus", grams: 300, date: "2026-11-01" }), log({ type: "weight", animalId: "gus", grams: 290, date: "2026-11-15" }), log({ type: "weight", animalId: "gus", grams: 280.5, date: "2026-12-01" }),
    log({ type: "shed", animalId: "gus", quality: "retained", date: "2026-12-20" }), log({ type: "care", care: "water", animalId: "gus", date: "2026-12-19" }), log({ type: "care", care: "mist", animalId: "gus", date: "2026-12-23" })];
  const m = M.build(lists([a], L), { today: T }), g = m.animals[0];
  assert.deepStrictEqual(g.alerts.map((x) => x.k), ["refuse", "weight", "shed"]);
  assert.ok(/−19\.5 g Over 3 Weighings/.test(g.alerts[1].text), g.alerts[1].text);
  const water = g.careDue.find((c) => c.k === "water"), mist = g.careDue.find((c) => c.k === "mist");
  assert.strictEqual(water.late, 2); assert.strictEqual(mist.late, 0);
  assert.ok(m.todayRows.some((r) => r.text === "Fresh Water: 2 Days Late")); assert.ok(m.todayRows.some((r) => r.text === "Misting Due Today"));
  assert.strictEqual(m.todayRows[0].state, "late");
  const w = M.widgetData(m);
  assert.strictEqual(w.header, `${m.dueCount} Due Today`); assert.ok(w.rows.length >= 2 && w.rows.length <= 6); assert.ok(w.rows.every((r) => r.name && r.text && r.state));
  assert.strictEqual(M.widgetData(M.build(lists([], [])), { today: T }).empty, "Add Your First Animal");
}
// 4. bad records never stop the model
{
  const m = M.build({ animals: [{ uid: "a", summary: "Odd", description: "not json" }, it("N", { id: 5, feedDays: "x", care: [1] })], log: [{ uid: "l", summary: "", description: "{" }, it("x", { type: 7, date: "nope" })], freezer: [{ uid: "f", summary: "S", description: "[]" }] }, { today: T });
  assert.strictEqual(m.animals.length, 2); assert.strictEqual(m.freezer.length, 1);
}
// 5. units: grams with ounces; money
assert.strictEqual(M.fmtWeight(412), "412 g (14.5 oz)"); assert.strictEqual(M.fmtWeight(35.25), "35.3 g (1.24 oz)");
assert.strictEqual(M.money(1250.5), "$1,250.50"); assert.strictEqual(M.money(-3), "−$3");
assert.strictEqual(M.titleCase("uvb bulb"), "UVB Bulb"); assert.strictEqual(M.titleCase("calcium with d3"), "Calcium With D3"); assert.strictEqual(M.titleCase("small rats"), "Small Rats");
console.log("test900 ok");
