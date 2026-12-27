// R6 part S POLISH (Edit Tank): a water target's refusal names its kit range for every bad value (-5 and 99999999 alike:
// "⚠️ Min For Temp Must Be 32 To 120", never "Can't Be Below 0" or "0 To 1,000,000"), and a dose row's amount typed as 0
// is refused ("More Than 0"), while a dose row left as drawn still saves as it was.
const assert = require("assert");
const { rig, tank, J } = require("./r6s-rig.js");
(async () => {
  const R = await rig({ "fishroom/tanks.json": J([tank("u-a", "Alpha", { volume: 20, waterParams: [{ k: "temp", lo: 72, hi: 80 }, { k: "ph", lo: 6.5, hi: 7.5 }], doses: [{ what: "Prime", amount: 2, unit: "mL", every: 7 }, { what: "Old", amount: 0, unit: "mL" }] })]) });
  const row = (h, kind, i) => h.RA(`#rows_${kind} .erow`)[i];
  for (const [v, msg] of [["-5", "⚠️ Min For Temp Must Be 32 To 120"], ["99999999", "⚠️ Min For Temp Must Be 32 To 120"], ["1,5", "⚠️ Use A Period For Decimals (3.5)"]]) {
    const r = await R.editTank("u-a", (h) => { const el = h.RA("#rows_wp .r-lo").find((e) => e.value === "72"); assert.ok(el, "temp min box"); R.type(el, v); });
    assert.strictEqual(r.toast, msg, v); assert.deepStrictEqual(r.changed, []);
  }
  let r = await R.editTank("u-a", (h) => R.type(row(h, "dose", 0).querySelector(".r-amt"), "0"));
  assert.strictEqual(r.toast, "⚠️ Dose Amount For Prime Must Be More Than 0, Up To 1,000,000"); assert.deepStrictEqual(r.changed, []);
  r = await R.editTank("u-a");
  assert.strictEqual(r.toast, "No Changes", "the old 0 row left as drawn saves");
  R.h.w.close();
  console.log("test3257 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
