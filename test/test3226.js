// D9 #24 (Leaflitter): the JS copies of script.isopod_log (IsopodLogic.isoLog) and script.isopod_add (IsoScripts.isopodAdd)
// refuse what the forms refuse, naming the field: prices and fees ("-5", "abc", "1,5", "999999999"), How Many, Treatment days,
// a Count Update's count, a date that isn't one or is ahead; "$1,250.50" and "12/20/2026" are read. The matching YAML is in
// docs/playbook/ha-prompt-2026-12-27-d9-isopod.md. From Duet's d9L-voice.js.
const assert = require("assert");
const L = require("../app/www/isopodlogic.js");
global.window = global; window.IsopodLogic = L;
const S = require("../apps/isopod/src/isoscripts.js");
const J = JSON.stringify, TODAY = "2026-12-24";
const bin = (d) => ({ description: J(d), status: "needs_action" });
const log = (input) => L.isoLog(bin({ count: 40, added: "2026-12-01" }), { species: "Zz", ...input }, { now: 1798106400000, today: TODAY });
let n = 0; const refuse = (input, err) => { const r = log(input); assert.deepStrictEqual([r.ok, r.error], [false, err], `${J(input)} → ${J(r)}`); n++; };
for (const p of ["abc", "75g", "½", "12/26", "25 each"]) refuse({ event: "Sold", quantity: "5", price: p }, "Price Must Be A Number");
refuse({ event: "Sold", quantity: "5", price: "-5" }, "Price Can't Be Negative");
refuse({ event: "Sold", quantity: "5", price: "1,5" }, "Price: Use A Period For Decimals (3.5)");
refuse({ event: "Sold", quantity: "5", price: "999999999" }, "Price Must Be 0 To 1,000,000");
refuse({ event: "Sold", quantity: "5", price: "12", fee: "-5" }, "Fees Can't Be Negative");
refuse({ event: "Sold", quantity: "5", price: "12", fee: "999999999" }, "Fees Must Be 0 To 1,000,000");
refuse({ event: "Bought", quantity: "5", price: "-5" }, "Price Can't Be Negative");
refuse({ event: "Count Update", quantity: "999999999" }, "Count Must Be 0 To 100,000");
for (const q of ["-5", "abc", "12/26"]) refuse({ event: "Count Update", quantity: q }, "Count Must Be A Number, A Range Like 20-30, Or 1.5k");
refuse({ event: "Count Update", quantity: "1,5" }, "Count: Use A Period For Decimals (3.5)");
refuse({ event: "Sold", quantity: "999999999" }, "How Many Must Be 0 To 100,000");
refuse({ event: "Loss", quantity: "abc" }, "How Many Must Be A Whole Number");
refuse({ event: "Treatment", quantity: "999999999", note: "x" }, "Days Must Be 1 To 3,650");
refuse({ event: "Treatment", quantity: "a week", note: "x" }, "Days Must Be A Whole Number");
for (const d of ["12/26", "abc", "-5", "2026-02-30"]) refuse({ event: "Protein", date: d }, "Date Must Be A Date Like 2026-12-26");
refuse({ event: "Protein", date: "2027-01-05" }, "Date Can't Be In The Future");
// read as what they plainly say
let r = log({ event: "Sold", quantity: "5", price: "$1,250.50", fee: "$1.50" });
assert.ok(r.ok && r.entry.price === 1250.5 && r.entry.fee === 1.5, J(r));
r = log({ event: "Protein", date: "12/20/2026" }); assert.ok(r.ok && r.entry.date === "2026-12-20", J(r));
r = log({ event: "Sold", quantity: "1,500", price: "30" }); assert.ok(r.ok && r.entry.qty === 1500, J(r));
r = log({ event: "Sold", quantity: "5", price: "0" }); assert.ok(r.ok && r.entry.price === 0, `a $0 sale keeps its 0: ${J(r)}`);
// isopod_add
const lists = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
const add = (d) => S.isopodAdd(lists(), { species: "Zebra", ...d }, { now: 1, today: TODAY }).result;
for (const [d, err] of [[{ count: "999999999" }, "Rough Count Must Be 0 To 100,000"], [{ count: "-5" }, "Rough Count Can't Be Negative"], [{ count: "abc" }, "Rough Count Must Be A Number, A Range Like 20-30, Or 1.5k"], [{ count: "1,5" }, "Rough Count: Use A Period For Decimals (3.5)"],
  [{ starterPrice: "-5" }, "Starter Price Can't Be Negative"], [{ starterPrice: "25 each" }, "Starter Price Must Be A Number"], [{ starterSize: "10 adults" }, "Starter Size Must Be A Whole Number"], [{ starterSize: "999999999" }, "Starter Size Must Be 0 To 100,000"]]) {
  assert.deepStrictEqual([add(d).ok, add(d).error], [false, err], J(d)); n++;
}
const ok = S.isopodAdd(lists(), { species: "Zebra", count: "40 adults", starterPrice: "1,250.50", starterSize: "1,000" }, { now: 1, today: TODAY });
const d = JSON.parse(ok.ops[0].description);
assert.ok(ok.result.ok && d.count === "40 adults" && d.starterPrice === 1250.5 && d.starterSize === 1000, J(d));
console.log(`test3226: all passed (${n} refusals)`);
