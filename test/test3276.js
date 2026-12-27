// test3276 (R6 #32, part C 15): reptilelogic.js (the copy of script.reptile_log / reptile_update) refuses junk, naming the
// field (readArg, the same rule as fishlogic.js): weights 0 / -1500, a feed dated 2099 or "yesterday", 999°F, a course of
// -3 days, a dose "lots", a sale of 0, a type "bogus"; Feeds Every "abc" / -3 / 0.5, Acquired 2099 or "not a date", sex
// "🐍", targets [90, 80] / "hot", care -2, prey % [50, 5], a name of only spaces, gear "UVB". Nothing is written. Plain
// values still save ("1,250" g as 1250, "$12"), and only the fields a call changes are checked: an animal saved with
// "every 10 days" still takes a note.
const assert = require("assert");
const L = require("../app/www/reptilelogic.js");
const P = JSON.parse;
const now = Date.parse("2026-12-21T19:00:00Z");
const lists = () => ({ "todo.reptiles": [{ uid: "u1", summary: "Rex", description: JSON.stringify({ id: "rex", name: "Rex", feedDays: "every 10 days", tgt: { tDay: "84-88" }, sex: "male" }) }], "todo.reptile_freezer": [{ uid: "f1", summary: "Small Rat", description: JSON.stringify({ id: "small_rat", name: "Small Rat" }) }] });
const upd = (changes) => L.update(lists(), { animal: "Rex", changes }, now);
const log = (x) => L.log(lists(), x, now);
const no = (plan, err) => { assert.strictEqual(plan.result.ok, false, JSON.stringify(plan.result)); assert.strictEqual(plan.result.error, err); assert.strictEqual(plan.adds.length + plan.updates.length, 0, "nothing written"); };
no(upd({ feedDays: "abc" }), "Feeds Every Must Be A Whole Number");
no(upd({ feedDays: -3 }), "Feeds Every Can't Be Negative");
no(upd({ feedDays: 0.5 }), "Feeds Every Must Be A Whole Number");
no(upd({ acquired: "2099-01-01" }), "Acquired Can't Be In The Future");
no(upd({ acquired: "not a date" }), "Acquired Must Be A Date (YYYY-MM-DD)");
no(upd({ sex: "🐍" }), "Sex Must Be Male, Female Or Unknown");
no(upd({ qDays: "forever" }), "Quarantine Days Must Be A Whole Number");
no(upd({ qSince: "12/01/2026" }), "Quarantine Since Must Be A Date (YYYY-MM-DD)");
no(upd({ tgt: { tDay: [90, 80] } }), "Day Temp: Min Is More Than Max");
no(upd({ tgt: { rhDay: [50, 900] } }), "Day Humidity Must Be 0 To 100");
no(upd({ tgt: { tNight: "hot" } }), "Night Temp Must Be [Min, Max]");
no(upd({ care: { mist: -2 } }), "Care Every Can't Be Negative");
no(upd({ preyPct: [50, 5] }), "Prey Size: Min Must Be Above 0 And Not More Than Max");
no(upd({ name: "   " }), "Give The Animal A Name");
no(upd({ gear: "UVB" }), "Gear Must Be A List");
no(upd({ bulbs: [{ id: "x", kind: "uvb", installed: "2099-01-01" }] }), "Bulb Went In Can't Be In The Future");
no(L.update(lists(), { animal: "Pip", add: true, changes: { sex: "Mael" } }, now), "Sex Must Be Male, Female Or Unknown");
no(log({ type: "weight", animal: "Rex", grams: 0 }), "Weight Must Be 0.01 To 100,000");
no(log({ type: "weight", animal: "Rex", grams: -1500 }), "Weight Can't Be Negative");
no(log({ type: "weight", animal: "Rex" }), "Weight: Give The Grams");
no(log({ type: "feed", animal: "Rex", grams: 1e9 }), "Prey Weight Must Be 0.01 To 100,000");
no(log({ type: "feed", animal: "Rex", count: -2 }), "How Many Can't Be Negative");
no(log({ type: "feed", animal: "Rex", date: "2099-01-01" }), "Date Can't Be In The Future");
no(log({ type: "feed", animal: "Rex", date: "yesterday" }), "Date Must Be A Date (YYYY-MM-DD)");
no(log({ type: "reading", animal: "Rex", extra: { tempF: 999 } }), "Temp Must Be -40 To 150");
no(log({ type: "reading", animal: "Rex", extra: { rh: -5 } }), "Humidity Can't Be Negative");
no(log({ type: "med", animal: "Rex", what: "Baytril", extra: { days: -3 } }), "Course Can't Be Negative");
no(log({ type: "med", animal: "Rex", what: "Baytril", extra: { doseMl: "lots" } }), "Dose Must Be A Number");
no(log({ type: "sale", what: "Hatchling", price: 100, count: 0 }), "How Many Must Be 1 To 100,000");
no(log({ type: "sale", what: "Hatchling", price: -100 }), "Price Can't Be Negative");
no(log({ type: "freezer", item: "small_rat", kind: "buy", qty: -10 }), "How Many Can't Be Negative");
no(log({ type: "bogus", animal: "Rex" }), "Unknown Entry Type bogus");
no(log({ type: "weight", animal: "Rex", grams: "3,5" }), "Use A Period For Decimals (3.5)");
// plain values still save, as numbers
let p = log({ type: "weight", animal: "Rex", grams: "1,250" }); assert.ok(p.result.ok); assert.strictEqual(P(p.adds[0].description).grams, 1250);
p = log({ type: "expense", what: "Heat Tape", price: "$12" }); assert.ok(p.result.ok); assert.strictEqual(P(p.adds[0].description).price, 12);
p = log({ type: "reading", animal: "Rex", extra: { tempF: "86°F", rh: "60%" } }); assert.ok(p.result.ok); assert.deepStrictEqual([P(p.adds[0].description).tempF, P(p.adds[0].description).rh], [86, 60]);
p = log({ type: "feed", animal: "Rex", date: "2026-12-20", count: "2" }); assert.ok(p.result.ok); assert.strictEqual(P(p.adds[0].description).count, 2);
// only what changes is checked: old text stays
p = upd({ notes: "Calm" }); assert.ok(p.result.ok, p.result.error); assert.strictEqual(P(p.updates[0].description).feedDays, "every 10 days");
p = upd({ feedDays: "every 10 days" }); assert.ok(p.result.ok, "the same old value isn't a change");
p = upd({ sex: "F", acquired: "Spring 2024", hatched: "12/26", tgt: { tDay: ["80", "86°F"] }, care: { mist: "2" } }); assert.ok(p.result.ok, p.result.error);
const r = P(p.updates[0].description); assert.deepStrictEqual([r.sex, r.acquired, r.tgt.tDay, r.care.mist], ["F", "Spring 2024", [80, 86], 2]);
console.log("test3276 ok: reptilelogic refuses junk naming the field; plain and old values still save");
