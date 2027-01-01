// Siphon Pro's per-task reminders never pile up (test5951; 1.0.4, sims c-breeder / l-weekly25 found 9-137 notifications a
// night in the other apps). A day with more than 5 tasks due at once sends the 5 most overdue as their own notifications
// plus one "+N More Due Today" (the plan's more: N; Stephen, Jan 1 2027, was the one summary only). Days with 5 or fewer
// keep one per task. The rig lowers the limit to 2 (SIPHON_REM_GROUP_MAX) so the seed's days show both cases.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { boot, seed } = require("./app-boot.js");
const J = JSON.stringify;
(async () => {
  const plans = [];
  const stubs = (w) => {
    w.localStorage.setItem("fishroom/pref.reminders", J({ on: true, time: "23:59" }));
    w.SIPHON_REM_GROUP_MAX = 2;
    w.Capacitor.Plugins.LocalNotifications = { async requestPermissions() { return { display: "granted" }; }, async checkPermissions() { return { display: "granted" }; }, async schedule() {}, async cancel() {}, async getPending() { return { notifications: [] }; } };
    w.Capacitor.Plugins.SiphonReminders = { async set({ plan }) { plans.push(JSON.parse(plan)); return { ok: true, next: 0 }; }, async status() { return { ok: true, enabled: true, next: 0 }; }, async openSettings() {}, async test() {}, addListener() { return { remove() {} }; } };
  };
  const h = await boot({ before: stubs });
  await seed(h); await h.tick(300);
  const p = plans[plans.length - 1], card = h.card();
  assert.ok(p && p.pro === true && !p.free && p.days.length, "a Pro plan");
  let grouped = 0, each = 0;
  for (const d of p.days) {
    const due = card.widgetRows(d.date).filter((r) => !r.sitter).length;
    if (due > 2) {
      assert.strictEqual(d.tasks.length, 2, `${d.date}: ${due} due, the 2 most overdue: ${J(d.tasks.map((r) => r.key))}`);
      assert.strictEqual(d.more, due - 2, `${d.date}: +${due - 2} More Due Today`);
      const lates = card.widgetRows(d.date).filter((r) => !r.sitter).map((r) => +r.late || 0).sort((x, y) => y - x);
      assert.strictEqual(J(d.tasks.map((r) => +r.late || 0)), J(lates.slice(0, 2)), `${d.date}: the most overdue first (${J(lates)})`);
      assert.ok(d.lines.length && d.remind, J(d)); grouped++;
    }
    else { assert.strictEqual(d.tasks.length, due, `${d.date}: one per task`); assert.ok(!d.more, `${d.date}: no +N More`); if (due) each++; }
  }
  assert.ok(grouped > 0, `some day has more than the limit: ${J(p.days.map((d) => [d.date, d.tasks.length]))}`);
  void each;
  const app = fs.readFileSync(path.join(__dirname, "..", "app/www/app.js"), "utf8");
  assert.ok(/const REM_GROUP_MAX = [^\n]*: 5;/.test(app) && app.includes("if (tasks.length > REM_GROUP_MAX) { more = tasks.length - REM_GROUP_MAX;"), "the limit is 5");
  const jv = fs.readFileSync(path.join(__dirname, "..", "app/android/app/src/main/java/io/github/stephenevans0906/fishroom/SiphonReminders.java"), "utf8");
  assert.ok(/int more = d\.optInt\("more", 0\);\s*if \(more > 0 && n > 0\) \{ postMore\(ctx, more\);/.test(jv) && jv.includes('"+" + more + " More Due Today"'), "the native side posts +N More Due Today");
  console.log("test5951 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
