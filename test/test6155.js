// Leaflitter: Android Back on the main screen asks first (test6155): "Press Back Again To Leave", and only a second Back
// within 2 seconds leaves. A tap in between, or waiting more than 2 seconds, starts over. Back inside the app still steps back.
const { boot, check, done, tick } = require("./iso-boot.js");
(async () => {
  const a = await boot();
  await a.back();
  check(a.left.n === 0 && a.toast() === "Press Back Again To Leave", "first Back asks");
  await a.back();
  check(a.left.n === 1, "second Back leaves");
  await a.back();
  await a.tab("colonies");
  await a.back();
  check(a.left.n === 1, "after a tap, Back asks again");
  await tick(2100);
  await a.back();
  check(a.left.n === 1, "after 2 s, Back asks again");
  await a.back();
  check(a.left.n === 2, "then leaves");
  await a.tab("more");
  await a.back();
  check(a.left.n === 2 && a.$(".iso-app").dataset.page === "colonies", "Back from More goes to Colonies");
  await a.back();
  check(a.left.n === 2 && a.toast() === "Press Back Again To Leave", "then asks");
  done("test6155");
})().catch((e) => { console.error(e); process.exit(1); });
