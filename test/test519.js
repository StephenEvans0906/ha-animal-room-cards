// Redesign B (test519): the tap shield after a popup closes (a real tap's second half must not open what was underneath)
// runs on the monotonic clock. It used Date.now(), so a phone clock set back (a network time fix, a manual change)
// right after a popup closed held every real tap outside a popup until the clock caught up: on the emulator, minutes
// of tank cards that wouldn't open. The shield is 450ms of performance.now(), whatever Date says.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot({ pro: true }); await seed(h);
  const { R, card, w } = h;
  await h.tap(h.$("nav_tanks"));
  const t = card()._model().tanks[0];
  await h.tap(R(`[data-open="${t.uid}"]`));
  assert.ok(R("#ov"), "the tank opened");
  const realNow = w.Date.now;
  w.Date.now = () => realNow() + 2 * 864e5; // the clock is 2 days ahead when the popup closes
  try { await h.tap(R("#close")); } finally { w.Date.now = realNow; } // and then set back
  assert.ok(!R("#ov"), "the tank closed");
  const left = card()._shieldUntil - w.performance.now();
  assert.ok(left > 0 && left <= 450, `the shield is under half a second of the monotonic clock (${left})`);
  const src = require("fs").readFileSync(require("path").join(__dirname, "..", "cards", "shared.js"), "utf8");
  assert.ok(/performance\.now\(\) < \(this\._shieldUntil/.test(src), "the click guard reads the same clock");
  // every other tap guard too (the audit): tooSoon in the app, _once (quick buttons) and its reptile / isopod copies,
  // Today's two-tap check, Discard and the armed confirmations: none reads the wall clock
  await h.tap(R("#close")).catch(() => {});
  const c = card(); c._lastTap = null;
  await c._once("t519", async () => true)();
  assert.ok(c._lastTap && Math.abs(c._lastTap.at - w.performance.now()) < 2000, "_once stamps the monotonic clock");
  const fs = require("fs"), path = require("path");
  const guard = /_discardAt|L\.warned|L\.at\b|_lastTap = \{|_lastUndo = \{|todayArm|_wOk|\bW\.at\b|_armAt|tooSoon|\bfbAt\b|signoutArmed|restoreArmed|autoArmed|fbOffArmed|_shieldUntil/;
  for (const f of ["cards/animal-room-cards.js", "cards/applayout.js", "cards/isopod-room-card.js", "cards/reptile-room-card.js", "cards/shared.js", "app/www/app.js"]) {
    const bad = fs.readFileSync(path.join(__dirname, "..", f), "utf8").split("\n").filter((l) => guard.test(l) && /Date\.now\(\)/.test(l));
    assert.deepStrictEqual(bad, [], `${f}: a tap guard on the wall clock`);
  }
  console.log("test519 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
