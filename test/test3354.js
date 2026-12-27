// R7 finding 22 (the Home Assistant scripts' JS copies, app/www/fishlogic.js): fish_log refuses a date past tomorrow, a
// type the card doesn't have, a Sale / Purchase of 0, a Dose / Feed / Treatment amount of 0, a Dose with no product, and
// a Top Off or Water Change more than the tank holds or a Top Off more than it is tall. fish_tank_update refuses words in
// yes / no fields, two livestock or equipment rows with one name (ignoring case), nameless gear and dose rows, button words
// the card doesn't have, an Added that isn't a day up to today, a future Last, an Every over 3,650 days, a water range key
// that isn't a word, Min above Max, and a plant with no id. Rows and values the tank already had still save (a renamed
// row keeps its "2 mL"). The YAML side: docs/playbook/ha-prompt-2026-12-27-r7-siphon.md.
const assert = require("assert");
const FL = require("../app/www/fishlogic.js");
const J = JSON.stringify;
const NOW = Date.UTC(2026, 11, 20, 17);
const T0 = { id: "br", name: "Black Rose", group: "Fish", wcDays: 7, volume: 20, dimL: 24, dimW: 12, dimH: 16,
  livestock: [{ name: "Ember Tetras", count: 12 }, { name: "Otos", count: 3 }, { name: "otos", count: 2 }],
  doses: [{ what: "Prime", amount: "2 mL", unit: "mL", every: 7 }, { what: "   ", amount: 1 }],
  equipmentList: [{ name: "Canister", kind: "canister", every: 30, act: "Polished", added: "abc" }],
  waterParams: [{ k: "ph", lo: 6.5, hi: 7.5 }, { k: "ph2", name: "pH Probe", lo: "6,5" }], plants2: [{ name: "Java Fern" }], quarantine: "abc", updated: 1, v: 1 };
const lists = () => ({ tanks: [{ uid: "u-br", summary: "Black Rose", status: "needs_action", description: J(T0) }], log: [], supplies: [], deleted: [] });
const log = (a) => FL.fishLog(lists(), { tank: "Black Rose", date: "2026-12-20", ...a }, { now: NOW, tz: -420, source: "ha" }).result;
const upd = (ch) => FL.fishTankUpdate(lists(), { tank: "Black Rose", changes: ch }, { now: NOW, tz: -420, source: "ha" }).result;
const no = (r, msg) => { assert.strictEqual(r.ok, false, J(r)); assert.strictEqual(r.error, msg); };
const yes = (r) => assert.ok(r.ok, J(r));
// fish_log
no(log({ type: "wc", pct: 30, date: "2027-03-01" }), "⚠️ That Date Is In The Future");
yes(log({ type: "wc", pct: 30, date: "2026-12-21" })); // (tomorrow is fine, as in the forms)
assert.ok(FL.fishLog(lists(), { tank: "Black Rose", type: "wc", pct: 30, date: "2027-03-01" }, { now: NOW }).result.ok, "the app's own call: its forms check dates");
no(log({ type: "xyz" }), "Type Must Be One Of: wc, topoff, test, loss, birth, filter, dose, sale, count, added, note, trim, molt, berried, expense, feed, treat, spawn, fry, health");
yes(log({ type: "health", what: "Otos" }));
no(log({ type: "expense", what: "Food", count: 0, price: 5 }), "Count Must Be 1 To 100,000");
no(log({ type: "sale", what: "Ember Tetras", count: 0, price: 5, cat: "Fish" }), "Count Must Be 1 To 100,000");
for (const ty of ["dose", "feed", "treat"]) no(log({ type: ty, what: "Prime", extra: { amount: 0 } }), "Amount Must Be More Than 0, Up To 1,000,000");
no(log({ type: "dose", extra: { amount: 2 } }), "Say Which Product");
no(log({ type: "treat", what: "  " }), "Say Which Medicine");
no(log({ type: "topoff", extra: { gal: 500 } }), "Top Off Can't Be More Than Black Rose Holds (20 gal)");
no(log({ type: "topoff", extra: { in: 40 } }), "Top Off Can't Be More Than Black Rose Is Tall (16 in)");
no(log({ type: "wc", pct: 30, extra: { gal: 50 } }), "Water Change Can't Be More Than Black Rose Holds (20 gal)");
yes(log({ type: "topoff", extra: { gal: 1, in: 1 } }));
// fish_tank_update
no(upd({ archived: "yes" }), "Archived Must Be True Or False");
no(upd({ quarantine: "no" }), "Quarantine Tank Must Be True Or False");
yes(upd({ archived: true })); yes(upd({ quarantine: "abc", notes: "x" })); // (what it already had saves)
const ls = T0.livestock, gear = T0.equipmentList, doses = T0.doses, wp = T0.waterParams;
yes(upd({ livestock: [...ls, { name: "Neons", count: 6 }] })); // (the two rows it had, unchanged, save)
yes(upd({ livestock: [ls[0], ls[1], { name: "otos", count: 5 }] })); // (a count changed on the pair it had)
no(upd({ livestock: [...ls, { name: "OTOS", count: 2 }] }), '"otos" is in the livestock list twice. Put them on one row.');
no(upd({ equipmentList: [...gear, { name: "canister", kind: "hob" }] }), '"canister" is in the equipment list twice. Give each a different name.');
no(upd({ equipmentList: [...gear, { name: "   ", kind: "heater" }] }), "An Equipment Row Needs A Name");
no(upd({ equipmentList: [...gear, { name: "HOB", kind: "hob", act: "Polished2" }] }), "Button For HOB Must Be One Of: Cleaned, Refilled, Replaced, Changed, Bulb Changed, Checked, Serviced, Done");
no(upd({ equipmentList: [...gear, { name: "HOB", kind: "hob", act2: "Wiped" }] }), "Second Button For HOB Must Be One Of: Cleaned, Refilled, Replaced, Changed, Bulb Changed, Checked, Serviced, Done");
for (const a of ["abc", "2027-06-01"]) no(upd({ equipmentList: [...gear, { name: "HOB", kind: "hob", added: a }] }), "Added For HOB Must Be A Date Up To Today (YYYY-MM-DD)");
yes(upd({ equipmentList: [...gear, { name: "HOB", kind: "hob", added: "12/01/2026" }] }));
no(upd({ equipmentList: [...gear, { name: "HOB", kind: "hob", last: "2027-06-01" }] }), "Last Done For HOB Is In The Future");
no(upd({ equipmentList: [...gear, { name: "HOB", kind: "hob", every: "9999 months" }] }), "Every (Days) For HOB Must Be 0 To 3,650");
yes(upd({ equipmentList: [...gear, { name: "HOB", kind: "hob", every: "30 weeks" }] }));
yes(upd({ equipmentList: [{ ...gear[0], name: "Big Canister" }] })); // (a renamed row keeps "Polished" and "abc")
no(upd({ doses: [...doses, { what: "  ", amount: 2 }] }), "A Dose Row Needs A Product");
yes(upd({ doses: [{ ...doses[0], what: "Seachem Prime" }, doses[1]] })); // (a renamed row keeps "2 mL")
no(upd({ waterParams: [...wp, { k: "🐟", lo: 1 }] }), "A Water Value Needs A Key Made Of Letters (Like ph Or c_copper)");
no(upd({ waterParams: [{ k: "ph", lo: 8, hi: 6 }, wp[1]] }), "pH: Min Is Higher Than Max");
yes(upd({ waterParams: [wp[0], { ...wp[1], hi: 8 }] }));
no(upd({ plants2: [...T0.plants2, { name: "Moss" }] }), "Each Plant Needs An Id And A Name");
yes(upd({ plants2: [...T0.plants2, { id: "p1", name: "Moss" }] }));
console.log("test3354 ok");
