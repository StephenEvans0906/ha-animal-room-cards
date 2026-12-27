// R9 findings 2, 13 (Siphon's part) and 22 (S 10) (test3441), the apps' copy of fish_tank_update (fishlogic.js):
//  - a Regular Dose renamed onto another dose's name is refused, like other duplicate names; its entries never move onto
//    the other dose (two histories never merge)
//  - Away Dates: the form's own limits (up to 120 days, not over a year ago, leave within 2 years, 20 trips, one trip per id,
//    an id that is a short word, no new junk fields); Seasonal Schedules: months and Every are numbers (true or [4] isn't),
//    a rule is on / alt only; a dose unit is stored trimmed
//  - two equipment names swapped in one save trade their Seasonal Schedules rules and their Filter Clean entries
const assert = require("assert");
const FL = require("../app/www/fishlogic.js");
const J = JSON.stringify;
const it = (uid, summary, d) => ({ uid, summary, status: "needs_action", description: J(d) });
const NOW = Date.parse("2026-12-20T10:00:00Z");
const P = (ops, uid) => JSON.parse((ops.find((o) => o.uid === uid) || {}).description || "null");

// ---- 2: dose rename onto another dose's name ----
let tanks = [it("t1", "Doses", { id: "doses", name: "Doses", doses: [{ what: "Easy Green", amount: 1, unit: "mL", every: 3 }, { what: "Potassium", amount: 2, unit: "mL", every: 7 }] })];
let log = [it("l1", "Doses · Dose · Easy Green", { id: "l1", tankId: "doses", type: "dose", date: "2026-12-18", what: "Easy Green" }), it("l2", "Doses · Dose · Potassium", { id: "l2", tankId: "doses", type: "dose", date: "2026-12-10", what: "Potassium" })];
let r = FL.fishTankUpdate({ tanks, log }, { tank: "Doses", changes: { doses: [{ what: "Easy Green", amount: 1, unit: "mL", every: 3 }, { what: "Easy Green", amount: 2, unit: "mL", every: 7, renamedFrom: "Potassium" }] } }, { now: NOW });
assert.strictEqual(r.result.ok, false, J(r.result));
assert.ok(/Easy Green.*twice/i.test(r.result.error), r.result.error);
assert.strictEqual(r.ops.length, 0);
// a rename to a free name still moves its entries (R8); two doses saved twice before still save
r = FL.fishTankUpdate({ tanks, log }, { tank: "Doses", changes: { doses: [{ what: "Easy Green", amount: 1, unit: "mL", every: 3 }, { what: "Potassium Plus", amount: 2, unit: "mL", every: 7, renamedFrom: "Potassium" }] } }, { now: NOW });
assert.ok(r.result.ok, J(r.result)); assert.strictEqual(P(r.ops, "l2").what, "Potassium Plus");
const twice = [it("t1", "Doses", { id: "doses", name: "Doses", doses: [{ what: "Prime", every: 7 }, { what: "prime", every: 3 }] })];
r = FL.fishTankUpdate({ tanks: twice, log: [] }, { tank: "Doses", changes: { doses: [{ what: "Prime", every: 7 }, { what: "prime", every: 4 }] } }, { now: NOW });
assert.ok(r.result.ok, "rows saved twice before still save: " + J(r.result));

// ---- 13: Away Dates, Seasonal Schedules, units ----
const base = it("t2", "Reef", { id: "reef", name: "Reef", doses: [{ what: "Prime", amount: 2, unit: "mL" }], away: [{ id: "aw-1", from: "2026-12-28", to: "2027-01-03", room: true }] });
const up = (changes, source = "ha") => FL.fishTankUpdate({ tanks: [base], log: [] }, { tank: "Reef", changes }, { now: NOW, source }).result;
const trip = (x) => ({ id: "aw-2", from: "2027-01-10", to: "2027-01-12", ...x });
for (const [ch, re] of [
  [{ away: [trip({ from: "2027-01-01", to: "2029-12-31" })] }, /Up To 120 Days/],
  [{ away: [trip({ from: "1990-01-01", to: "1990-01-05" })] }, /Over A Year Ago/],
  [{ away: [trip({ from: "2029-06-01", to: "2029-06-05" })] }, /Next 2 Years/],
  [{ away: Array.from({ length: 21 }, (_, i) => trip({ id: `aw-${i}` })) }, /Up To 20 Trips/],
  [{ away: [trip({ id: {} })] }, /Each Trip Needs An Id/],
  [{ away: [trip({ id: "x" }), trip({ id: "x", from: "2027-02-01", to: "2027-02-03" })] }, /Two Trips Have The Id "x"/],
  [{ away: [trip({ junk: "x".repeat(500) })] }, /A Trip Can Only Have id, from, to, note And room/],
  [{ seasons: { wc: { on: [true] } } }, /Months For wc Must Be 1 To 12/],
  [{ seasons: { wc: { on: [[4]] } } }, /Months For wc Must Be 1 To 12/],
  [{ seasons: { wc: { alt: { m: [12], every: true } } } }, /Every \(Days\) For wc Must Be 1 To 3,650/],
  [{ seasons: { wc: { on: [4], why: "x".repeat(500) } } }, /Can Only Have on And alt/],
]) for (const src of ["ha", "app"]) { const x = up(ch, src); assert.strictEqual(x.ok, false, `${src} ${J(ch).slice(0, 80)}: ${J(x)}`); assert.ok(re.test(x.error), `${J(ch).slice(0, 80)}: ${x.error}`); }
assert.ok(up({ away: [base && JSON.parse(base.description).away[0], trip({})] }).ok, "a good trip beside the saved one");
assert.ok(up({ seasons: { wc: { on: ["4", 5] }, "gear:winter filter": { alt: { m: [12, 1], every: 10 } } } }).ok);
let u = FL.fishTankUpdate({ tanks: [base], log: [] }, { tank: "Reef", changes: { doses: [{ what: "Prime", amount: 2, unit: " mL " }] } }, { now: NOW, source: "ha" });
assert.ok(u.result.ok); assert.strictEqual(JSON.parse(u.ops[0].description).doses[0].unit, "mL");
u = FL.fishLog({ tanks: [base], log: [] }, { tank: "Reef", type: "dose", what: "Prime", amount: 2, extra: { unit: "mL\n" } }, { now: NOW, source: "ha" });
assert.ok(u.result.ok, J(u.result)); assert.strictEqual(JSON.parse(u.ops[0].description).unit, "mL");

// ---- 22 S 10: swapping two equipment names trades their rules and entries ----
tanks = [it("t3", "Swap", { id: "swap", name: "Swap", equipmentList: [{ name: "Left", kind: "hob", every: 30 }, { name: "Right", kind: "sponge", every: 14 }], seasons: { "gear:left": { alt: { m: [12], every: 10 } }, "gear:right": { alt: { m: [12], every: 4 } } } })];
log = [it("f1", "Swap · Filter Clean · Left", { id: "f1", tankId: "swap", type: "filter", date: "2026-12-05", what: "Left" }), it("f2", "Swap · Filter Clean · Right", { id: "f2", tankId: "swap", type: "filter", date: "2026-12-06", what: "Right" })];
r = FL.fishTankUpdate({ tanks, log }, { tank: "Swap", changes: { equipmentList: [{ name: "Right", kind: "hob", every: 30, renamedFrom: "Left" }, { name: "Left", kind: "sponge", every: 14, renamedFrom: "Right" }] } }, { now: NOW });
assert.ok(r.result.ok, J(r.result));
const tk = JSON.parse(r.ops.find((o) => o.list === "tanks").description);
assert.deepStrictEqual(tk.seasons, { "gear:right": { alt: { m: [12], every: 10 } }, "gear:left": { alt: { m: [12], every: 4 } } }, J(tk.seasons));
assert.deepStrictEqual([P(r.ops, "f1").what, P(r.ops, "f2").what], ["Right", "Left"], "each piece's cleans go with it");
// a rule left under the new name by a piece gone before is replaced by the renamed piece's own
tanks = [it("t4", "E", { id: "e", name: "E", equipmentList: [{ name: "Old Filter", every: 30 }], seasons: { "gear:old filter": { alt: { m: [12], every: 10 } }, "gear:new filter": { alt: { m: [12], every: 5 } } } })];
r = FL.fishTankUpdate({ tanks, log: [] }, { tank: "E", changes: { equipmentList: [{ name: "New Filter", every: 30, renamedFrom: "Old Filter" }] } }, { now: NOW });
assert.deepStrictEqual(JSON.parse(r.ops.find((o) => o.list === "tanks").description).seasons, { "gear:new filter": { alt: { m: [12], every: 10 } } });
console.log("test3441: fish_tank_update refuses a dose rename onto a taken name, trips and rules the forms refuse; swaps trade rules");
