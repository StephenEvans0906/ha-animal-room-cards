// R6 findings 25 and 41 (the Home Assistant scripts' JS copies, app/www/fishlogic.js): fish_log refuses a sale fee,
// a test time (not kept unless HH:MM), a treatment's days, a cause and a category the forms would refuse (a top-level days is the course
// length); fish_tank_update checks the list rows it changes (livestock -5 or a nameless row, doses, gear every / last /
// kind, water ranges a kit can't have) and qDays, group, a numeric Started that isn't a day ("13/45/2024"). Rows and
// text the record already had still save. fish_move says one thing for every count it can't move.
// The YAML side: docs/playbook/ha-prompt-2026-12-27-r6-siphon.md.
const assert = require("assert");
const FL = require("../app/www/fishlogic.js");
const J = JSON.stringify;
const NOW = Date.UTC(2026, 11, 20, 17);
const T0 = { id: "black-rose", name: "Black Rose", group: "Fish", wcDays: 7, volume: 20, livestock: [{ name: "Ember Tetras", count: 12 }, { name: "Otos", count: "lots" }, { count: 4 }],
  doses: [{ what: "Prime", amount: 2, unit: "mL", every: 7 }], equipmentList: [{ name: "Canister", kind: "canister", every: "monthly", last: "12/01/2026" }], waterParams: [{ k: "ph", lo: "6.5-7.0" }], updated: 1, v: 1 };
const lists = () => ({ tanks: [{ uid: "u-br", summary: "Black Rose", status: "needs_action", description: J(T0) }, { uid: "u-b", summary: "Beta", status: "needs_action", description: J({ id: "beta", name: "Beta", livestock: [] }) }], log: [], supplies: [], deleted: [] });
const log = (a) => FL.fishLog(lists(), { tank: "Black Rose", date: "2026-12-20", ...a }, { now: NOW });
const upd = (ch) => FL.fishTankUpdate(lists(), { tank: "Black Rose", changes: ch }, { now: NOW }).result;
const no = (r, msg) => { assert.strictEqual(r.ok, false, J(r)); assert.strictEqual(r.error, msg); };
const yes = (r) => { assert.ok(r.ok, J(r)); return r; };
const sale = { type: "sale", what: "Ember Tetras", count: 1, price: 10, cat: "Fish" };
for (const [f, msg] of [["abc", "Fees Must Be A Number"], ["-5", "Fees Can't Be Negative"], ["99999999", "Fees Must Be 0 To 1,000,000"], ["1,5", "Use A Period For Decimals (3.5)"]]) no(log({ ...sale, extra: { fee: f } }).result, msg);
const fee = log({ ...sale, extra: { fee: "$3" } }); yes(fee.result); assert.strictEqual(JSON.parse(fee.ops.find((o) => o.list === "log").description).fee, 3, "$3 is read as 3");
for (const t of ["25:99", "abc", "7pm"]) { const r = log({ type: "test", extra: { time: t, p_ph: 7 } }); yes(r.result); assert.ok(!("time" in JSON.parse(r.ops.find((o) => o.list === "log").description)), `${t} isn't kept`); }
yes(log({ type: "test", extra: { time: "07:45", p_ph: 7 } }).result);
for (const [d, msg] of [["abc", "Days Must Be A Whole Number"], ["-5", "Days Can't Be Negative"], ["0", "Days Must Be 1 To 3,650"], ["99999", "Days Must Be 1 To 3,650"]]) {
  no(log({ type: "treat", what: "Paraguard", days: d }).result, msg); no(log({ type: "treat", what: "Paraguard", extra: { days: d } }).result, msg);
}
const tr = log({ type: "treat", what: "Paraguard", days: "7" }); yes(tr.result); assert.strictEqual(JSON.parse(tr.ops.find((o) => o.list === "log").description).days, 7, "a top-level days is the course length");
no(log({ ...sale, cat: "🐟" }).result, "Category Must Be A Word (Like Fish Or Food)");
no(log({ type: "loss", what: "Ember Tetras", count: 1, extra: { cause: "abc" } }).result, "Cause Must Be One Of: disease, age, jumped, water, aggression, new, unknown, other");
yes(log({ type: "loss", what: "Ember Tetras", count: 1, extra: { cause: "Jumped" } }).result);
const dose = log({ type: "dose", what: "Prime", extra: { amount: 2, unit: "   " } }); yes(dose.result); assert.ok(!("unit" in JSON.parse(dose.ops.find((o) => o.list === "log").description)), "a unit of spaces is none");
// fish_tank_update
const ls = T0.livestock;
no(upd({ livestock: [{ name: "Ember Tetras", count: -5 }, ...ls.slice(1)] }), "Count For Ember Tetras Can't Be Negative");
no(upd({ livestock: [...ls, { name: "   ", count: 3 }] }), "A Livestock Row Needs A Name");
yes(upd({ livestock: ls.concat([{ name: "Neons", count: 6 }]) })); // ("lots" and the nameless row the record had still save)
no(upd({ doses: [{ what: "Prime", amount: "abc", unit: "mL" }] }), "Dose Amount For Prime Must Be A Number");
no(upd({ doses: [{ what: "Prime", amount: 0, unit: "mL" }] }), "Dose Amount For Prime Must Be More Than 0");
no(upd({ doses: [{ what: "Prime", amount: 2, unit: "mL", every: -7 }] }), "Every (Days) For Prime Must Be 0 To 3,650");
no(upd({ equipmentList: [{ name: "Canister", kind: "canister", every: "abc" }] }), "Every (Days) For Canister Must Be 0 To 3,650");
no(upd({ equipmentList: [{ name: "Canister", kind: "canister", every: 30, last: "12/26" }] }), "Last Done For Canister Must Be A Date (YYYY-MM-DD)");
no(upd({ equipmentList: [{ name: "Canister", kind: "🐟", every: 30 }] }), "Kind For Canister Must Be A Word (Like Canister Or Heater)");
yes(upd({ equipmentList: [...T0.equipmentList, { name: "HOB", kind: "hob", every: 14, last: "2026-12-01" }] }));
no(upd({ waterParams: [{ k: "ph", lo: 6, hi: 34 }] }), "Max For pH Must Be 0 To 14");
no(upd({ waterParams: [{ k: "temp", lo: "abc", hi: 80 }] }), "Min For Temp Must Be A Number");
no(upd({ waterParams: [{ k: "temp", lo: -5, hi: 80 }] }), "Min For Temp Must Be 32 To 120");
yes(upd({ waterParams: [...T0.waterParams, { k: "temp", lo: 72, hi: 80 }] }));
no(upd({ qDays: "abc" }), "Quarantine Days Must Be A Whole Number");
no(upd({ group: "🐟" }), "Group Must Be One Of: Fish, Amphibian, Invert, Shrimp, Other");
no(upd({ started: "13/45/2024" }), "Started Must Be A Date (YYYY-MM-DD)");
for (const s of ["Spring 2024", "12/26/2025", "2025-12-26"]) yes(upd({ started: s }));
// fish_move: one wording for 0 and for too many
for (const n of [0, -2, 1.5, 99999999]) assert.strictEqual(FL.fishMove(lists(), { from: "Black Rose", to: "Beta", what: "Ember Tetras", count: n }, { now: NOW }).result.error, "Count Must Be A Whole Number From 1 To 100,000", String(n));
console.log("test3254 ok");
