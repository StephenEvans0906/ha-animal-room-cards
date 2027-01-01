// test6803 (E10 #9): a fraction saves as many decimals as its box shows (3, and 4 under 0.1: "1/3" → 0.333, "1/16" →
// 0.0625, "1/32" → 0.0313; the rule test6652 checks too), and that value typed back into the same box is taken (it was
// "Can Have Up To 3 Decimals"); any other 4-decimal number over 0.1 still is refused, and 5 decimals always are. A fraction too small to keep a digit ("1/100000") is refused, never saved as 0. ARC.readNum serves
// Siphon and Leaflitter; Corkbark's numIn has no decimals limit, so it never refused these (Rule 0, checked in test5935).
const assert = require("assert");
const { rig, tank, J } = require("./r6s-rig.js");
(async () => {
  const R = await rig({ "fishroom/tanks.json": J([tank("u-p", "75 Planted", {})]) }, true), A = R.h.w.ARC;
  for (const k of ["pos", "amount"]) {
    const n = (t) => A.readNum(t, k, "Amount");
    for (const [f, v] of [["1/3", 0.333], ["2/3", 0.667], ["1/16", 0.0625], ["1/32", 0.0313], ["1/64", 0.0156]]) {
      assert.strictEqual(n(f).v, v, `${k} ${f}`);
      assert.strictEqual(n(String(v)).v, v, `${k}: ${v} typed back is taken`);
    }
    assert.ok(/3 Decimals/.test(n("0.1234").err || ""), k + ": another 4-decimal number is still refused");
    assert.ok(/3 Decimals/.test(n("0.06251").err || ""), k + ": 5 decimals are refused");
    assert.ok(/Too Small To Save/.test(n("1/100000").err || ""), k + ": a tiny fraction isn't saved as 0");
    assert.strictEqual(n("0.125").v, 0.125);
  }
  assert.strictEqual(A.readNum("0/5", "amount", "Amount").v, 0, "0/5 is 0 where 0 is allowed");
  console.log("ok test6803");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
