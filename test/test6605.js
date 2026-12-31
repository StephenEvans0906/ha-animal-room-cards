// test6605 (E3 #1, all three apps): phone reminders are planned 14 days ahead from the last time the app was opened; if it
// stays closed that long they used to just stop, with no word. Now one last notification, the day after the plan ends
// (day 14, at the reminder time), asks to open the app ("Open <App> To Keep Reminders Coming"), each new plan moves it
// on, turning reminders off cancels it, and each app's reminder settings say reminders are planned 2 weeks ahead.
const assert = require("assert");
const J = JSON.stringify;
const day14 = (now, hh, mm) => { const t = new Date(now); t.setDate(t.getDate() + 14); return new Date(t.getFullYear(), t.getMonth(), t.getDate(), hh, mm, 0, 0).getTime(); };
(async () => {
  // ---- Siphon (the native reminders' builds): its own notification, id 7014, beside the plan the native side posts ----
  {
    const { boot, seed } = require("./app-boot.js");
    const sched = new Map(), plans = [];
    const stubs = (w) => {
      w.localStorage.setItem("fishroom/pref.reminders", J({ on: true, time: "18:30" }));
      w.Capacitor.Plugins.LocalNotifications = { async requestPermissions() { return { display: "granted" }; }, async checkPermissions() { return { display: "granted" }; },
        async schedule({ notifications }) { notifications.forEach((n) => sched.set(n.id, n)); }, async cancel({ notifications }) { notifications.forEach((n) => sched.delete(n.id)); }, async getPending() { return { notifications: [...sched.values()] }; } };
      w.Capacitor.Plugins.SiphonReminders = { async set({ plan }) { plans.push(JSON.parse(plan)); return { ok: true, next: 0 }; }, async status() { return { ok: true, enabled: true, next: 0 }; }, async openSettings() {}, async test() {}, addListener() { return { remove() {} }; } };
    };
    const h = await boot({ before: stubs });
    await seed(h); await h.tick(400);
    const n = sched.get(7014);
    assert.ok(n, `Siphon: the last one is set: ${J([...sched.keys()])}`);
    assert.strictEqual(n.title, "Siphon"); assert.ok(/^Open Siphon To Keep Reminders Coming/.test(n.body), n.body);
    assert.strictEqual(new Date(n.schedule.at).getTime(), day14(Date.now(), 18, 30), "Siphon: day 14 at the reminder time");
    assert.strictEqual(n.isExactNotification, false, "not an exact alarm");
    assert.ok(plans.length && plans.every((p) => p.days.every((d) => !d.nudge)), "the native plan is as it was");
    assert.ok(/planned 2 weeks ahead each time you open Siphon/.test(h.$("remhorizon").textContent), "Phone Reminders says so");
    // off: cancelled
    await h.tick(600); h.$("remtoggle").click(); await h.tick(600);
    assert.ok(!JSON.parse(h.w.localStorage.getItem("fishroom/pref.reminders")).on, "turned off");
    assert.ok(!sched.has(7014), "Siphon: reminders off, the last one is cancelled too");
  }
  // ---- Corkbark ----
  {
    const { boot } = require("./reptile-app-rig.js");
    const ln = { pending: new Map() };
    ln.requestPermissions = async () => ({ display: "granted" }); ln.registerActionTypes = async () => {};
    ln.getPending = async () => ({ notifications: [...ln.pending.values()] });
    ln.cancel = async ({ notifications }) => { notifications.forEach((n) => ln.pending.delete(n.id)); };
    ln.schedule = async ({ notifications }) => { for (const n of JSON.parse(JSON.stringify(notifications))) ln.pending.set(n.id, n); };
    ln.addListener = () => {};
    const now = new Date(2026, 11, 20, 15, 0).getTime();
    const t = await boot({}, now, (w) => { w.Capacitor = { isNativePlatform: () => false, Plugins: { LocalNotifications: ln } }; });
    await t.addAnimal("Ash", { a_feed: "7" });
    await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:settings"]');
    assert.ok(/planned 2 weeks ahead each time you open Corkbark/.test(t.$("#remhorizon") ? t.$("#remhorizon").textContent : ""), "Corkbark's Daily Reminder says so");
    await t.click('[data-act="remon"][data-v="1"]'); await t.sleep(80);
    const nudges = () => [...ln.pending.values()].filter((n) => n.extra && n.extra.nudge);
    assert.strictEqual(nudges().length, 1, `Corkbark: one last one: ${J(nudges())}`);
    const z = nudges()[0];
    assert.strictEqual(z.title, "Open Corkbark To Keep Reminders Coming"); assert.strictEqual(z.extra.rem, "cb"); assert.strictEqual(z.isExactNotification, false);
    assert.strictEqual(z.extra.day, "2027-01-03", "Corkbark: day 14");
    assert.ok(!t.w.__reminders.some((n) => n.extra && n.extra.nudge), "the plan itself is as it was");
    await t.click('[data-act="remon"][data-v="0"]'); await t.sleep(80);
    assert.strictEqual(nudges().length, 0, "Corkbark: off, cancelled");
  }
  // ---- Leaflitter ----
  {
    const iso = require("./iso-boot.js");
    const a = await iso.boot();
    await a.w.IsoApp.samples(); await iso.tick(250);
    a.w.localStorage.setItem("isopod/remind", "on");
    await a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: { species: "Rubber Ducky", event: "Note", note: "x" } });
    await iso.tick(1500);
    const nudges = () => [...a.pending.values()].filter((n) => n.extra && n.extra.nudge);
    assert.strictEqual(nudges().length, 1, `Leaflitter: one last one: ${J([...a.pending.values()].map((n) => n.extra))}`);
    const z = nudges()[0];
    assert.strictEqual(z.title, "Open Leaflitter To Keep Reminders Coming"); assert.strictEqual(z.extra.rem, "lf"); assert.strictEqual(z.isExactNotification, false);
    const d0 = new a.w.Date(); d0.setDate(d0.getDate() + 14); // (the rig's clock)
    assert.strictEqual(z.extra.day, `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, "0")}-${String(d0.getDate()).padStart(2, "0")}`, "Leaflitter: day 14");
  }
  console.log("test6605 ok: one last reminder on day 14 asks to open the app (Siphon, Corkbark, Leaflitter)");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
