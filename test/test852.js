// Competitor gap 3 (test852, docs/launch/competitor-gaps.md): a Test Timer on the Water Test form (rivals' happy
// reviewers like theirs; liquid kits need 1-5 minute waits). 1 / 3 / 5 Min start a countdown (toast), Stop Timer stops
// it (toast), the time left survives a redraw and closing the form, Time's Up toasts and buzzes, and the form goes
// back to the three buttons. Logging the test still works with a timer running. Other log kinds have no timer.
const assert = require("assert");
const { boot, seed, tick } = require("./app-boot.js");
(async () => {
  const h = await boot(); await seed(h);
  const buzz = []; h.w.navigator.vibrate = (p) => { buzz.push(p); return true; };
  await h.tap(h.RA("[data-open]").find((b) => /Black Rose/.test(b.textContent)), 150);
  await h.tap(h.R('button[data-test="1"]'), 150);
  const box = () => h.R("#ttimer");
  assert.ok(box(), "the Water Test form has the timer");
  assert.deepStrictEqual([...box().querySelectorAll("[data-ttmin]")].map((b) => h.sq(b.textContent)), ["1 Min", "3 Min", "5 Min"]);
  await h.tap(box().querySelector('[data-ttmin="5"]'));
  assert.strictEqual(h.toast(), "⏱️ Timer Started: 5 Min");
  assert.ok(/^⏱️ [45]:\d\d$/.test(h.sq(h.R("#ttleft").textContent)), h.R("#ttleft").textContent);
  // a redraw keeps it
  await h.render(); assert.ok(h.R("#ttleft") && h.R("#ttstop"), "still running after a redraw");
  await h.tap(h.R("#ttstop"));
  assert.strictEqual(h.toast(), "Timer Stopped");
  assert.ok(!h.R("#ttleft") && box().querySelector('[data-ttmin="1"]'), "back to the buttons");
  // Time's Up
  await h.tap(box().querySelector('[data-ttmin="1"]'));
  h.card()._state.testTimer.end = Date.now() + 1200;
  await tick(2400);
  assert.strictEqual(h.toast(), "⏱️ Time's Up: Read Your Test (1 Min)");
  assert.strictEqual(buzz.length, 1, "the phone buzzes");
  assert.ok(!h.R("#ttleft") && box().querySelector('[data-ttmin="3"]'), "the buttons again");
  // closed form: Time's Up still comes
  await h.tap(box().querySelector('[data-ttmin="3"]'));
  h.card()._state.testTimer.end = Date.now() + 1200;
  h.card()._state.open = null; await h.render();
  assert.ok(!h.R("#ttimer"), "form closed");
  await tick(2400);
  assert.strictEqual(h.toast(), "⏱️ Time's Up: Read Your Test (3 Min)");
  // logging with the timer running
  await h.tap(h.RA("[data-open]").find((b) => /Black Rose/.test(b.textContent)), 150);
  await h.tap(h.R('button[data-test="1"]'), 150);
  await h.tap(box().querySelector('[data-ttmin="5"]'));
  const n0 = h.list("log").length;
  const ph = h.R("#f_p_ph"); ph.value = "6.8"; ph.dispatchEvent(new h.w.Event("input", { bubbles: true }));
  await h.tap(h.R("#logbtn"), 250);
  assert.strictEqual(h.list("log").length, n0 + 1, "the test is logged: " + h.toast());
  h.card()._testTimer(0);
  // no timer on other kinds
  const ev = h.R("#ev"); if (ev) { ev.value = "wc"; ev.dispatchEvent(new h.w.Event("change", { bubbles: true })); await tick(80); assert.ok(!h.R("#ttimer"), "no timer on a water change"); }
  console.log("test852 ok: Test Timer on the Water Test form (start, stop, redraw, Time's Up with a buzz, logging still works)");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
