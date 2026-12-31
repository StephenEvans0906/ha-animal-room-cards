// Leaflitter: "Press Back Again To Leave" goes away when its 2 seconds are up (test6171), so it never shows while a Back
// would only ask again (night sim, Dec 31 2026: the toast's 3 s minimum kept it up past the window).
const { boot, check, done, tick } = require("./iso-boot.js");
(async () => {
  const a = await boot();
  await a.back();
  check(a.toast() === "Press Back Again To Leave", "first Back asks");
  await tick(1700);
  check(a.toast() === "Press Back Again To Leave", "still showing inside the 2 s");
  await tick(500);
  check(a.toast() === "", `gone once the 2 s are up (${a.toast()})`);
  check(a.left.n === 0, "nothing left");
  done("test6171");
})().catch((e) => { console.error(e); process.exit(1); });
