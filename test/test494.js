// First Five Minutes (test494): Android back stays sane in the first run. In the setup it goes back a step (step 1's back
// asks before closing a half-done setup, as ✕ does); during the tour it ends the tour and leaves the tank open; the
// first-entry moment closes first. app.js goBack asks the card (_onbBack) before its usual Cancel / ✕ buttons.
const assert = require("assert");
const { boot, tick, read } = require("./onb-boot");
(async () => {
  const app = read("app/www/app.js");
  const i1 = app.indexOf("card._onbBack && card._onbBack()"), i2 = app.indexOf('for (const id of ["lecancel", "edcancel", "mvcancel", "plhistclose"])'); // (Redesign B: ✕ is tapped after the tank page's tab step)
  assert.ok(i1 > 0 && i2 > i1, "goBack asks the card first, before its Cancel / ✕ buttons");
  const e = await boot({}, { tipsSeen: false });
  const c = e.card(), s = c._state;
  assert.strictEqual(c._onbBack(), false, "the welcome: nothing to step back from (the app leaves)");
  e.R("guidestart").click(); await tick();
  e.R("gd_name").value = "Back Test"; e.R("gdnext").click(); await tick();
  e.root().querySelector('[data-gdkind="planted"]').click(); await tick();
  e.R("gdnext").click(); await tick();
  assert.strictEqual(s.gd.step, 2);
  assert.strictEqual(c._onbBack(), true); await tick();
  assert.ok(s.modal === "guide" && s.gd.step === 1, "back: step 2");
  assert.ok(e.root().querySelector('[data-gdkind="planted"]').classList.contains("on"), "the pick kept");
  assert.strictEqual(c._onbBack(), true); await tick();
  assert.strictEqual(s.gd.step, 0, "back: step 1");
  assert.strictEqual(e.R("gd_name").value, "Back Test", "the name kept");
  assert.strictEqual(c._onbBack(), false, "step 1: the app's usual ✕ (asks once on a half-done setup)");
  // ...which asks once (the app clicks ✕ with _viaBack)
  c._viaBack = true; e.R("close").click(); c._viaBack = false; await tick();
  assert.ok(s.modal === "guide" && /Tap ✕ again to close/i.test(e.toast()), "asks once");
  // the tour: back ends it, the tank stays open
  e.R("gdnext").click(); await tick(); e.R("gdnext").click(); await tick(); e.R("gdnext").click(); await tick(500);
  e.R("gddone").click(); await tick(400);
  assert.ok(e.R("coach"));
  assert.strictEqual(c._onbBack(), true); await tick(300);
  assert.ok(!e.R("coach") && s.open && e.R("ov"), "tour over, tank still open");
  assert.strictEqual(e.w.localStorage.getItem("fishroom/pref.tourSeen"), "1", "counts as seen");
  assert.strictEqual(c._onbBack(), false, "then the usual back (✕ closes the tank)");
  console.log("test494 ok");
  process.exit(0);
})().catch((err) => { console.error("FAIL test494", err); process.exit(1); });
