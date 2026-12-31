// Reptile app: the daily reminder. Off by default; On asks for permission (refused: a toast, stays off); one
// notification a day (1.0.4: one summary, One Per Animal off) at the chosen hour for the next 14 days, with the due feeds and care, none on days with
// nothing due; no hour between 10 PM and 7 AM can be chosen or scheduled; every save reschedules (old ones cancelled first);
// tapping the notification opens Today.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
const fakeLN = (grant = "granted") => {
  const ln = { scheduled: [], cancelled: [], listeners: {}, grant };
  ln.requestPermissions = async () => ({ display: ln.grant });
  ln.cancel = async ({ notifications }) => { ln.cancelled.push(notifications.map((n) => n.id)); const ids = notifications.map((n) => n.id); ln.scheduled = ln.scheduled.filter((n) => !ids.includes(n.id)); };
  ln.schedule = async ({ notifications }) => { ln.scheduled.push(...notifications); };
  ln.addListener = (ev, fn) => { ln.listeners[ev] = fn; };
  return ln;
};
(async () => {
  const ln = fakeLN("denied");
  // the phone clock: Thursday Dec 24 2026, 3 PM
  const t = await boot({}, new Date(2026, 11, 24, 15, 0).getTime(), (w) => { w.Capacitor = { isNativePlatform: () => false, Plugins: { LocalNotifications: ln } }; });
  await t.addAnimal("Noodle", { a_feed: "7" });
  await t.addAnimal("Ziggy", { a_feed: "2", a_care_mist: "1" });
  assert.strictEqual(t.R.reminderPlan().length, 0, "off by default");
  await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:settings"]');
  await t.click('[data-act="remon"][data-v="1"]'); await t.sleep(30);
  assert.ok(/Turn Them On In Android Settings/.test(t.toast()), t.toast()); assert.ok(!(t.R.db.settings.remind || {}).on);
  ln.grant = "granted";
  await t.click('[data-act="remon"][data-v="1"]'); await t.sleep(50);
  assert.strictEqual(t.toast(), "✅ Daily Reminder On: 8 AM");
  // feeds: Noodle fed today (next Dec 31), Ziggy fed today (next Dec 26); misting daily from today
  await t.click('[data-act="tab"][data-t="animals"]');
  for (const n of ["Noodle", "Ziggy"]) { await t.click(t.$$('[data-act="animal"]').find((b) => b.textContent.includes(n))); await t.click('.qgrid [data-act="quickfeed"], .k-qmenu [data-act="quickfeed"]'); await t.click('[data-act="back"]'); }
  await t.sleep(30);
  const plan = t.R.reminderPlan();
  // today's 8 AM has passed: Dec 25..30 only (7 days from today, today skipped)
  assert.ok(plan.every((n) => n.schedule.at.getHours() === 8 && n.schedule.at.getMinutes() === 0));
  const byDay = Object.fromEntries(plan.map((n) => [n.schedule.at.getDate(), n]));
  assert.ok(!byDay[24], "today's hour is gone");
  // (one summary a day by default since 1.0.4, test5952; only Ziggy is due on these days, so one each)
  assert.ok(plan.filter((n) => n.schedule.at.getMonth() === 11 && n.schedule.at.getDate() <= 26).length === 2, "one notification a day for Ziggy alone");
  assert.strictEqual(byDay[25].title, "1 Animal Due Today"); assert.strictEqual(byDay[25].body, "Misting for Ziggy.");
  assert.strictEqual(byDay[26].title, "1 Animal Due Today"); assert.strictEqual(byDay[26].body, "Feed Ziggy. Misting for Ziggy.");
  assert.ok(new Set(plan.map((n) => n.id)).size === plan.length);
  // scheduled on the fake phone, old ones cancelled first, every time
  assert.strictEqual(ln.scheduled.length, plan.length + 1); assert.ok(ln.cancelled.length >= 3); // (+1: the last one, 14 days on, asking to open the app: E3 #1, test6605)
  assert.ok(ln.cancelled.every((ids) => [7100, 7101, 7102, 7103, 7104, 7105, 7106].every((id) => ids.includes(id))), "the old one-a-day ids are always cancelled too");
  // a day with nothing due: no misting, Noodle only → only feed days
  await t.click('[data-act="animal"]'); await t.click('.appbar [data-act="editanimal"]');
  t.fill("a_care_mist", ""); await t.click('[data-act="save"]'); await t.click('[data-act="back"]');
  await t.click(t.$$('[data-act="animal"]').find((b) => b.textContent.includes("Ziggy"))); await t.click('.appbar [data-act="editanimal"]'); t.fill("a_care_mist", ""); await t.click('[data-act="save"]'); await t.sleep(30);
  const days = [...t.R.reminderPlan().map((n) => n.schedule.at.getDate())];
  // Dec 25 has nothing due; from Dec 26 Ziggy stays due (late) until fed, so each day reminds
  assert.deepStrictEqual(days, [26, 27, 28, 29, 30, 31, 1, 2, 3, 4, 5, 6], "only the days with a feed due (14 days ahead): " + days);
  // the hour: 9 PM allowed, nothing in quiet hours offered; a stored quiet hour is never used
  await t.click('[data-act="back"]'); await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:settings"]');
  const hours = t.$$('[data-act="remhour"]').map((b) => +b.dataset.v);
  assert.ok(hours.length && hours.every((h) => h >= 7 && h < 22), "hours offered: " + hours);
  await t.click('[data-act="remhour"][data-v="21"]'); await t.sleep(30); assert.strictEqual(t.toast(), "✅ Daily Reminder On: 9 PM");
  assert.ok(t.R.reminderPlan().every((n) => n.schedule.at.getHours() === 21));
  t.R.db.settings.remind = { on: true, hour: 23 };
  assert.ok(t.R.reminderPlan().every((n) => n.schedule.at.getHours() === 8), "a quiet hour falls back to 8 AM");
  t.R.db.settings.remind = { on: true, hour: 5 };
  assert.ok(t.R.reminderPlan().every((n) => { const h = n.schedule.at.getHours(); return h >= 7 && h < 22; }));
  // Off cancels everything
  t.R.db.settings.remind = { on: true, hour: 8 };
  await t.click('[data-act="remon"][data-v="0"]'); await t.sleep(50);
  assert.strictEqual(t.toast(), "✅ Daily Reminder Off"); assert.strictEqual(ln.scheduled.length, 0);
  // tapping a notification opens Today
  ln.listeners.localNotificationActionPerformed({}); await t.sleep(10);
  assert.ok(t.$('[data-t="today"][aria-current="page"]'));
  console.log("test904 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
