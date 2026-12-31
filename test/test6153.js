// Corkbark: Android Back on the main screen asks first (test6153): "Press Back Again To Leave", and only a second Back
// within 2 seconds leaves. A tap in between, or waiting more than 2 seconds, starts over. Back inside the app still steps back.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
(async () => {
  const backs = []; let left = 0;
  const T = await boot({}, undefined, (w) => {
    w.Capacitor = { isNativePlatform: () => false, getPlatform: () => "android", Plugins: { App: { addListener: (n, f) => { if (n === "backButton") backs.push(f); }, getLaunchUrl: async () => null, exitApp() { left++; } } } };
  });
  const { click, toast, setNow } = T;
  let t = Date.parse("2026-12-24T15:00:00");
  const back = async () => { backs.forEach((f) => f()); await sleep(30); };
  assert.strictEqual(backs.length, 1);
  await back();
  assert.strictEqual(toast(), "Press Back Again To Leave");
  assert.strictEqual(left, 0, "first Back stays");
  await back();
  assert.strictEqual(left, 1, "second Back leaves");
  // a tap in between starts over
  await back();
  await click('[data-act="tab"][data-t="animals"]');
  await back();
  assert.strictEqual(left, 1, "after a tap, Back asks again");
  // more than 2 s later: asks again
  t += 2500; setNow(t);
  await back();
  assert.strictEqual(left, 1, "after 2 s, Back asks again");
  await back();
  assert.strictEqual(left, 2);
  // Back from More goes to Animals (it doesn't count toward leaving)
  await click('[data-act="tab"][data-t="more"]');
  await back();
  assert.strictEqual(left, 2);
  await back();
  assert.strictEqual(left, 2, "back on Animals: asks first");
  console.log("test6153: all passed"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
