// Siphon: Android Back on the main screen asks first (test6151): "Press Back Again To Leave", and only a second Back within
// 2 seconds leaves. A tap in between, or waiting more than 2 seconds, starts over. Back inside the app still steps back.
const assert = require("assert");
const { boot } = require("./app-boot.js");
(async () => {
  const h = await boot();
  const { $, tap, back, left, toast, tick } = h;
  assert.strictEqual(await back(), true, "first Back stays");
  assert.ok(/Press Back Again To Leave/.test(toast()), toast());
  assert.strictEqual(left.n, 0);
  assert.strictEqual(await back(), false, "second Back leaves");
  assert.strictEqual(left.n, 1);
  // a tap in between starts over
  assert.strictEqual(await back(), true);
  await tap($("nav_today"));
  assert.strictEqual(await back(), true, "after a tap, Back asks again");
  assert.strictEqual(left.n, 1);
  // more than 2 s later: asks again
  await tick(2100);
  assert.strictEqual(await back(), true, "after 2 s, Back asks again");
  assert.strictEqual(await back(), false);
  assert.strictEqual(left.n, 2);
  // Back from More goes to Tanks (it doesn't count toward leaving)
  await tap($("nav_more"));
  assert.strictEqual(await back(), true);
  assert.strictEqual(left.n, 2);
  console.log("test6151: all passed"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
