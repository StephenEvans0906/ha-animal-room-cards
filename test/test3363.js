// test3363 (R7 19): Clutch Edit with only Eggs Laid changed (8 → 10) keeps the stored Good 6 and Slugs 2 (the stored
// values count as typed on Edit); the save writes only count. On a new clutch Good still fills Slugs, and on Candled
// Good and Slugs still follow each other (R6 #38).
const { J, act, snap, diff, fields, type, bootR6, sleep } = require("./corkbark-r6-rig.js");
const assert = require("assert");
(async () => {
  let T = await bootR6(); const before = snap(T);
  await act(T, "editlog", { uid: "u-c1" });
  assert.deepStrictEqual([T.$("#b_count").value, T.$("#b_good").value, T.$("#b_slugs").value], ["8", "6", "2"]);
  type(T, "b_count", "10"); await sleep(20);
  assert.deepStrictEqual([T.$("#b_good").value, T.$("#b_slugs").value], ["6", "2"], "Good and Slugs stay as saved");
  T.$('#sheethost [data-act="save"]').click(); await sleep(150);
  const d = diff(before, snap(T)); assert.strictEqual(d.length, 1, J(d));
  assert.deepStrictEqual(fields(d[0]), ["count"], `only count changed: ${J(d[0])}`);
  // a new Candled: Good typed fills Slugs
  T = await bootR6();
  await act(T, "editlog", { uid: "u-cd1" });
  type(T, "b_good", "5"); await sleep(20);
  assert.strictEqual(T.$("#b_slugs").value, "3", "Candled Edit: a changed Good still moves Slugs");
  console.log("test3363 ok: Clutch Edit changing only Eggs Laid keeps the stored Good and Slugs");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
