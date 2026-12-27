// Corkbark Maintenance Days on the Pet Sitter Sheet (rsitter.js feedDays / tasksOf): the trip's feed and care days are
// the moved days the model would show, worked out from each day before (as if done the day it fell due); Keep Exact
// Date and no Maintenance Days keep the old days.
const assert = require("assert");
const M = require("../apps/reptile/www/rmodel.js");
const CS = require("../apps/reptile/www/rsitter.js");
const SS = require("../app/www/sitter.js");
const animal = (uid, name, d) => ({ uid, summary: name, description: JSON.stringify({ id: uid, group: "snake", feedMode: "schedule", ...d }) });
const lists = { animals: [animal("rex", "Rex", { feedDays: 10, care: { substrate: 10 }, careSet: { substrate: "2026-12-21" } }), animal("ex", "Exact", { feedDays: 10, keepExact: true })],
  log: ["rex", "ex"].map((a, i) => ({ uid: "f" + i, summary: "x", description: JSON.stringify({ id: "f" + i, type: "feed", animalId: a, date: "2026-12-21", sortKey: Date.parse("2026-12-21") }) })) };
const from = "2026-12-28", to = "2027-01-12"; // Back Jan 12: away up to Jan 11
const sat = { maint: { days: [6], mode: "closest" } };
const run = (st) => { const m = M.build(lists, { today: "2026-12-26", settings: st }); return { m, rex: m.byId.rex, ex: m.byId.ex }; };
// on: Dec 31 → Sat Jan 2, then Jan 12 → Sat Jan 9 (3 back vs 4 ahead)
let { rex, ex } = run(sat);
assert.deepStrictEqual(CS.feedDays(rex, sat, from, to).list, ["2027-01-02", "2027-01-09"]);
const t = CS.tasksOf(rex, { from, to, settings: sat })[0];
assert.deepStrictEqual(SS.dates(t, from, to), ["2027-01-02", "2027-01-09"]);
// the model agrees: fed Jan 2, the next feed is Jan 9
const l2 = { ...lists, log: lists.log.concat({ uid: "f9", summary: "x", description: JSON.stringify({ id: "f9", type: "feed", animalId: "rex", date: "2027-01-02", sortKey: Date.parse("2027-01-02") }) }) };
assert.strictEqual(M.build(l2, { today: "2027-01-02", settings: sat }).byId.rex.due, "2027-01-09");
// the whole item: feed days as SitterSheet reads them
const it = CS.item(rex, { from, to, settings: sat });
assert.deepStrictEqual(SS.dates(it.feed, from, to), ["2027-01-02", "2027-01-09"]);
// Keep Exact Date: Dec 31, Jan 10
assert.deepStrictEqual(CS.feedDays(ex, sat, from, to).list, ["2026-12-31", "2027-01-10"]);
// off: as before
({ rex } = run({}));
assert.deepStrictEqual(CS.feedDays(rex, {}, from, to).list, ["2026-12-31", "2027-01-10"]);
const t0 = CS.tasksOf(rex, { from, to, settings: {} })[0];
assert.deepStrictEqual(SS.dates(t0, from, to), ["2026-12-31", "2027-01-10"]); assert.ok(!t0.on);
// live feeder cultures (rfeeders.js view) move too: Feed / Water every 7 from Dec 21
const F = require("../apps/reptile/www/rfeeders.js");
const md = M.maintOf(sat), sn = (d, last, ev) => M.maintSnap(d, md, { today: "2026-12-27", lastDone: last, every: ev });
const cv = F.view({ id: "c1", name: "Dubia", kind: "dubia", started: "2026-12-01", care: 7, lastCare: "2026-12-21", level: "ok" }, "2026-12-27", sn);
assert.strictEqual(cv.careDue, "2027-01-02", "Dec 28 → Sat Dec 26 is before today while Dec 28 isn't late → Sat Jan 2");
assert.strictEqual(F.view({ id: "c1", name: "Dubia", kind: "dubia", started: "2026-12-01", care: 7, lastCare: "2026-12-21", level: "ok" }, "2026-12-27").careDue, "2026-12-28");
console.log("test2933 ok");
