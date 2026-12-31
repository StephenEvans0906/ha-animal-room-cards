// Corkbark: "Press Back Again To Leave" goes away when its 2 seconds are up (test6170), so it never shows while a Back
// would only ask again (night sim, Dec 31 2026: the toast stayed 3.5 s).
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
(async () => {
  const backs = []; let left = 0;
  const T = await boot({}, undefined, (w) => {
    w.Capacitor = { isNativePlatform: () => false, getPlatform: () => "android", Plugins: { App: { addListener: (n, f) => { if (n === "backButton") backs.push(f); }, getLaunchUrl: async () => null, exitApp() { left++; } } } };
  });
  const shown = () => (T.w.document.getElementById("toast").classList.contains("hidden") ? "" : T.toast());
  const back = async () => { backs.forEach((f) => f()); await sleep(30); };
  await back();
  assert.strictEqual(shown(), "Press Back Again To Leave");
  await sleep(1700);
  assert.strictEqual(shown(), "Press Back Again To Leave", "still showing inside the 2 s");
  await sleep(500);
  assert.strictEqual(shown(), "", "gone once the 2 s are up");
  assert.strictEqual(left, 0);
  console.log("test6170: all passed"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
