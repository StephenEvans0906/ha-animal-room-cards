// Stephen, 31 Dec 2026 (Duet E14 #2, test6656): logging a due job from Today is free in Siphon, as Today is in Corkbark
// and Leaflitter. On Siphon Free, Today's rows have the Done button (tap twice logs it, with Undo), groups too, and there's
// no "Log These From Here With Siphon Pro" footer; the Pro sheet and the listings no longer list it as Pro.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, seed } = require("./app-boot.js");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
(async () => {
  const h = await boot({ pro: false }); await seed(h);
  const { card, R, RA, tick } = h;
  assert.strictEqual(h.w.SiphonPro.active, false);
  card()._state.appTab = "today"; await h.render();
  assert.ok(!R("#todaypro"), "no Pro footer on Today");
  const ck = RA("button[data-todaycheck]")[0];
  assert.ok(ck, "Free has Today's Done buttons");
  const key = ck.dataset.todaycheck, logN = () => h.list("log").length, n0 = logN();
  ck.click(); await tick(100);
  assert.match(h.toast(), /^Tap Again To Log: /);
  await tick(400);
  R(`button[data-todaycheck="${key}"]`).click(); await tick(300);
  assert.strictEqual(logN(), n0 + 1, `logged on Free: ${h.toast()}`);
  assert.ok(!h.w.document.querySelector("#prosheet:not(.hidden)"), "no Pro sheet");
  // wording
  assert.ok(!/Log Today's tasks right on Today/.test(read("app/www/index.html")), "not on the Pro sheet");
  for (const f of ["store/listing.md", "store/ios/listing.md", "site/press/index.html"]) assert.ok(!/logging tasks on the widget and Today/.test(read(f)), f);
  assert.ok(/Log Today's tasks right on Today \(tap a task's circle twice\)<\/th><td><span class="yes"/.test(read("site/index.html")), "the site's table: free");
  console.log("test6656 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
