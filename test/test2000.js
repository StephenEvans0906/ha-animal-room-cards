// Time Of Day On Water Tests (test2000, docs/playbook/siphon-gaps-2026-12.md #1, Free): the Water Test form has a Time
// box (default now, editable); the test keeps it as `time` ("HH:MM") and its sort key is that time on its day, so two
// tests on one day are listed, graphed and read as "latest" in the order they were taken, not the order typed. The
// Recent list and Last Tested show the time; an older test without one shows none. Edit Entry changes or clears it.
const assert = require("assert");
const { boot, seed, tick } = require("./app-boot.js");
(async () => {
  const h = await boot({ pro: false }); await seed(h);
  const open = async () => { await h.tap(h.RA("[data-open]").find((b) => /Black Rose/.test(b.textContent)), 150); await h.tap(h.R('button[data-test="1"]'), 150); };
  const put = (id, v) => { const el = h.R(`#${id}`); el.value = v; el.dispatchEvent(new h.w.Event("input", { bubbles: true })); };
  await open();
  assert.ok(h.R("#ftime"), "the Water Test form has a Time box");
  assert.strictEqual(h.R("#ftime").type, "time");
  assert.strictEqual(h.R("#ftime").value, "10:00", "it starts at the time now");
  assert.ok(h.R("#ftime").closest("label").textContent.includes("Time"), "labelled Time");
  // logged at 7:45 PM first, then a 6:00 AM test of the same day typed later
  put("ftime", "19:45"); put("f_p_ph", "7.1"); await h.tap(h.R("#logbtn"), 250);
  assert.ok(/✅/.test(h.toast()), h.toast());
  assert.strictEqual(h.R("#ftime") && h.R("#ftime").value, "10:00", "after logging, the form's time is back on now");
  await open(); put("ftime", "06:00"); put("f_p_ph", "6.5"); await h.tap(h.R("#logbtn"), 250);
  const tests = h.recs("log").filter((x) => x.d.type === "test" && x.d.date === "2026-12-20");
  assert.deepStrictEqual(tests.map((x) => x.d.time).sort(), ["06:00", "19:45"], "both kept their time");
  const at = (hh, mm) => new h.w.Date(2026, 11, 20, hh, mm).getTime();
  assert.strictEqual(tests.find((x) => x.d.time === "06:00").d.sortKey, at(6, 0), "the saved sort key is the time taken");
  assert.strictEqual(tests.find((x) => x.d.time === "19:45").d.sortKey, at(19, 45));
  // the latest reading is the evening one, though it was typed first
  const t = h.card()._model().tanks.find((x) => x.name === "Black Rose");
  assert.strictEqual(t.latest.ph.v, 7.1, "latest pH is the 7:45 PM test");
  assert.strictEqual(t.lastTest._d.time, "19:45");
  // shown: Recent lines and Last Tested
  const line = h.card()._formatLog(t.lastTest, { hideTank: true });
  assert.ok(/^Dec 20 · 7:45 PM · Test · pH 7\.1/.test(line), line);
  const old = t.tests.find((l) => l._d.date === "2026-12-18");
  assert.ok(!/AM|PM/.test(h.card()._formatLog(old, {})), "an older test shows no time");
  await h.tap(h.RA("[data-open]").find((b) => /Black Rose/.test(b.textContent)), 150); await h.tap(h.R('[data-ttab="water"]'), 100);
  assert.ok(/Last Tested Today · 7:45 PM/.test(h.sq(h.root().textContent)), "Last Tested says the time: " + h.sq(h.root().textContent).match(/Last Tested.{0,40}/));
  // a cleared box: no time (as older entries)
  await open(); put("ftime", ""); put("f_p_ph", "6.9"); await h.tap(h.R("#logbtn"), 250);
  const plain = h.recs("log").filter((x) => x.d.type === "test" && x.d.date === "2026-12-20" && x.d.p_ph === 6.9)[0];
  assert.ok(plain && !("time" in plain.d), "no time saved when the box is cleared");
  // Edit Entry: change the morning test's time to 8:15 PM: it becomes the latest
  const morning = h.list("log").find((x) => JSON.parse(x.description).time === "06:00");
  const editIt = async (uid) => { await h.tap(h.RA("[data-open]").find((b) => /Black Rose/.test(b.textContent)), 150); await h.tap(h.R('[data-ttab="log"]'), 100); await h.tap(h.R(`[data-editlog="${uid}"]`), 100); };
  await editIt(morning.uid);
  assert.ok(h.R("#le_time") && h.R("#le_time").type === "time", "Edit Entry has a Time box");
  assert.strictEqual(h.R("#le_time").value, "06:00");
  h.R("#le_time").value = "20:15"; await h.tap(h.R("#lesave"), 250);
  assert.ok(/✅ Saved/.test(h.toast()), h.toast());
  const ed = h.recs("log").find((x) => x.d.id === JSON.parse(morning.description).id);
  assert.strictEqual(ed.d.time, "20:15"); assert.strictEqual(ed.d.sortKey, at(20, 15), "the sort key follows the new time");
  assert.strictEqual(h.card()._model().tanks.find((x) => x.name === "Black Rose").latest.ph.v, 6.5, "now the latest");
  // a nonsense time is refused
  // (a time box can't hold one; a typed value reaching the rule is refused)
  assert.ok(/⚠️ Pick A Time/.test(h.card()._editCheck({ ...ed.d, time: "25:99" }, ed.d)), "refused");
  await editIt(morning.uid);
  // cleared in Edit Entry: the time is gone
  h.R("#le_time").value = ""; await h.tap(h.R("#lesave"), 250);
  assert.ok(!("time" in h.recs("log").find((x) => x.d.id === ed.d.id).d), "cleared");
  // other kinds have no Time box
  await h.tap(h.RA("[data-open]").find((b) => /Black Rose/.test(b.textContent)), 150);
  const ev = h.R("#ev"); if (ev) { ev.value = "wc"; ev.dispatchEvent(new h.w.Event("change", { bubbles: true })); await tick(80); assert.ok(!h.R("#ftime"), "no Time box on a water change"); }
  console.log("test2000 ok: Time Of Day on water tests (form default, saved time, same-day order, latest reading, Recent and Last Tested, Edit Entry)");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
