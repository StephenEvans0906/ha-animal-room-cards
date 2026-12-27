// The Home Assistant voice scripts' JS copies (app/www/fishlogic.js; D9 finding 14) refuse junk instead of storing it:
// fish_log's count, pct, price and extra numbers ("twelve" saved 0, an Added of -5 lowered the row, "$12" saved $0), a
// blank name on an Added (made a row the card hides), and fish_tank_update's volume, sizes and schedules ("75g",
// "weekly", "-7"). Only the fields a call changes are checked, so a tank with older text ("7 days") still saves.
// The YAML side: docs/playbook/ha-prompt-2026-12-27-d9-scripts.md.
const assert = require("assert");
const FL = require("../app/www/fishlogic.js");
const J = JSON.stringify;
const NOW = Date.UTC(2026, 11, 20, 17);
const tank = (d) => ({ uid: "u-br", summary: "Black Rose", status: "needs_action", description: J({ id: "black-rose", name: "Black Rose", group: "Fish", wcDays: "7 days", volume: 20, livestock: [{ name: "Ember Tetras", count: 12 }], updated: 1, v: 1, ...d }) });
const lists = () => ({ tanks: [tank()], log: [], supplies: [], deleted: [] });
const log = (a) => FL.fishLog(lists(), { tank: "Black Rose", date: "2026-12-20", ...a }, { now: NOW }).result;
const upd = (ch) => FL.fishTankUpdate(lists(), { tank: "Black Rose", changes: ch }, { now: NOW });
const no = (r, msg) => { assert.strictEqual(r.ok, false, J(r)); assert.strictEqual(r.error, msg); };
const yes = (r) => { assert.ok(r.ok, J(r)); return r; };
const rec = (a) => { const r = FL.fishLog(lists(), { tank: "Black Rose", date: "2026-12-20", ...a }, { now: NOW }); assert.ok(r.result.ok, J(r.result)); return JSON.parse(r.ops.find((o) => o.list === "log").description); };

for (const v of ["twelve", "75g", "½", "🐟", "12/26", "12.7", "$12", "   ", "0x10", "1e3"]) no(log({ type: "added", what: "Ember Tetras", count: v }), "Count Must Be A Whole Number");
no(log({ type: "added", what: "Ember Tetras", count: "1,5" }), "Use A Period For Decimals (3.5)");
no(log({ type: "added", what: "Ember Tetras", count: "-5" }), "Count Can't Be Negative");
no(log({ type: "loss", what: "Ember Tetras", count: -5 }), "Count Can't Be Negative");
no(log({ type: "added", what: "Ember Tetras", count: 99999999 }), "Count Must Be 0 To 100,000");
assert.strictEqual(rec({ type: "added", what: "Ember Tetras", count: "3" }).count, 3, "a number as text is fine");
assert.strictEqual(rec({ type: "added", what: "Ember Tetras", count: "1,250" }).count, 1250, "thousands comma");
assert.strictEqual(rec({ type: "added", what: "Ember Tetras", count: 0 }).count, 0);
no(log({ type: "added", what: "   ", count: 2 }), "Say Which Animal");
no(log({ type: "wc", pct: "abc" }), "Percent Must Be A Whole Number");
no(log({ type: "wc", pct: "-5" }), "Percent Can't Be Negative");
no(log({ type: "wc", pct: 0 }), "Percent Must Be 1 To 100");
no(log({ type: "wc", pct: "99999999" }), "Percent Must Be 1 To 100");
assert.strictEqual(rec({ type: "wc", pct: "30%" }).pct, 30);
no(log({ type: "sale", what: "Ember Tetras", count: 1, price: "twelve" }), "Price Must Be A Number");
no(log({ type: "sale", what: "Ember Tetras", count: 1, price: "-5" }), "Price Can't Be Negative");
no(log({ type: "sale", what: "Ember Tetras", count: 1, price: "12,5" }), "Use A Period For Decimals (3.5)");
no(log({ type: "sale", what: "Ember Tetras", count: 1, price: "1.234" }), "Price Can Have Up To 2 Decimals");
assert.strictEqual(rec({ type: "sale", what: "Ember Tetras", count: 1, price: "$12" }).price, 12, "$12 is $12, never $0");
assert.strictEqual(rec({ type: "sale", what: "Ember Tetras", count: 1, price: "$1,250.50" }).price, 1250.5);
// extra numbers: test values within what a kit can give, top off amounts, dose amounts
no(log({ type: "test", extra: { p_temp: "abc" } }), "Temp Must Be A Number");
no(log({ type: "test", extra: { p_ph: "34" } }), "pH 34 Is Not Possible (0 To 14)");
no(log({ type: "test", extra: { p_temp: "-5" } }), "Temp -5 Is Not Possible (32 To 120)"); // (R6: its own range)
no(log({ type: "test", extra: { p_no3: "7,5" } }), "Use A Period For Decimals (3.5)");
let e = rec({ type: "test", extra: { p_temp: "78", p_ph: 7.2, p_orp: "-40", time: "09:30" } });
assert.deepStrictEqual([e.p_temp, e.p_ph, e.p_orp, e.time], [78, 7.2, -40, "09:30"], "numbers as numbers; a custom value may be below 0");
no(log({ type: "topoff", extra: { gal: "2 gal" } }), "Gallons Must Be A Number");
no(log({ type: "topoff", extra: { gal: 0 } }), "Gallons Must Be More Than 0, Up To 100,000");
no(log({ type: "topoff", extra: { in: "-1" } }), "Inches Can't Be Negative");
assert.strictEqual(rec({ type: "topoff", extra: { gal: "2.5" } }).gal, 2.5);
no(log({ type: "dose", what: "Prime", extra: { amount: "two", unit: "mL" } }), "Amount Must Be A Number");
assert.strictEqual(rec({ type: "dose", what: "Prime", extra: { amount: "2", unit: "mL" } }).amount, 2);

// fish_tank_update: what the call changes must be readable
no(upd({ volume: "75g" }).result, "Volume Must Be A Number");
no(upd({ volume: "-5" }).result, "Volume Can't Be Negative");
no(upd({ volume: 0 }).result, "Volume Must Be More Than 0, Up To 100,000");
no(upd({ volume: "1,5" }).result, "Use A Period For Decimals (3.5)");
no(upd({ dimL: "abc" }).result, "Length Must Be A Number");
no(upd({ wcDays: "weekly" }).result, "Water Change Every Must Be A Whole Number");
no(upd({ testDays: "-7" }).result, "Test Every Can't Be Negative");
no(upd({ feedDays: "daily" }).result, "Feed Every Must Be A Whole Number");
no(upd({ topDays: "3d" }).result, "Top Off Every Must Be A Whole Number");
no(upd({ wcDays: 99999 }).result, "Water Change Every Must Be 0 To 3,650");
no(upd({ started: "abc" }).result, "Started Must Be A Date (YYYY-MM-DD)");
no(upd({ started: "2026-02-30" }).result, "Started Must Be A Date (YYYY-MM-DD)");
const saved = (r) => { yes(r.result); return JSON.parse(r.ops.find((o) => o.list === "tanks").description); };
let t = saved(upd({ volume: "29", wcDays: "14" }));
assert.strictEqual(t.volume, 29); assert.strictEqual(t.wcDays, 14);
t = saved(upd({ volume: "", testDays: null, size: "  40g   Breeder ", started: "12/26/2025" }));
assert.strictEqual(t.volume, ""); assert.strictEqual(t.size, "40g Breeder"); assert.strictEqual(t.started, "12/26/2025");
// older text it doesn't change is kept as it was, and the save goes through
t = saved(upd({ wcDays: "7 days", notes: "new note" }));
assert.strictEqual(t.wcDays, "7 days"); assert.strictEqual(t.notes, "new note");
// a new tank is checked the same way
no(FL.fishTankUpdate(lists(), { add: true, tank: "New One", changes: { volume: "abc" } }, { now: NOW }).result, "Volume Must Be A Number");
t = saved(FL.fishTankUpdate(lists(), { add: true, tank: "New One", changes: { volume: "10", wcDays: 7 } }, { now: NOW }));
assert.strictEqual(t.volume, 10);
console.log("test3172 ok");
