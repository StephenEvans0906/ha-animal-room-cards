// Siphon's reminders (test4520): they already have Log It / snoozes (native SiphonReminders, test312). Now a tap on a task
// notification (one tank) opens that tank's page on both phones: Android's content intent goes through
// ReminderOpenActivity with {tank, open: "tank"} (a water test still opens its form), iPhone's default action
// Goto.tank(tank, form: "tank"); the day's summary (several tanks) still opens Today. Log It's toast on the next open says
// "Logged From Reminder". An older shell without SiphonReminders: its one daily summary opens Today when tapped.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { boot, seed } = require("./app-boot.js");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const JAVA = "app/android/app/src/main/java/io/github/stephenevans0906/fishroom/";
(async () => {
  // ---- Android: the task's tap ----
  const rem = read(`${JAVA}SiphonReminders.java`), open = read(`${JAVA}ReminderOpenActivity.java`);
  const post = rem.slice(rem.indexOf("static void postTask("), rem.indexOf("static JSONObject withWhen("));
  assert.ok(/setContentIntent\(open \? openTask\(ctx, row\) : row\.optString\("tank"\)\.isEmpty\(\) \? openApp\(ctx, ID_TASK\) : openTask\(ctx, row\)\)/.test(post), "a task with a tank: its tap opens the tank");
  const ot = rem.slice(rem.indexOf("static PendingIntent openTask("), rem.indexOf("static void postLogged("));
  assert.ok(/String form = row\.optString\("open"\)\.isEmpty\(\) \? "tank" : row\.optString\("open"\)/.test(ot) && /putExtra\("open", form\)/.test(ot), "no form of its own: the tank's page");
  assert.ok(/new JSONObject\(\)\.put\("tank", tank\)\.put\("open", open\)/.test(open), "ReminderOpenActivity leaves the widget's open note");
  const sum = rem.slice(rem.indexOf("static void postSummary("), rem.indexOf("static void postTask("));
  assert.ok(/setContentIntent\(openApp\(ctx, ID_SUMMARY\)\)/.test(sum), "the day's summary still opens Today");
  assert.ok(/putExtra\("today", true\)/.test(rem.slice(rem.indexOf("static PendingIntent openApp("))), "openApp: the today note");
  // ---- iPhone ----
  const ios = read("app/ios/App/App/SiphonNotifications.swift");
  assert.ok(/if let tank = row\["tank"\] as\? String, !tank\.isEmpty \{ Goto\.tank\(tank, form: form\.isEmpty \? "tank" : form\)\.leave\(\) \} else \{ Goto\.today\.leave\(\) \}/.test(ios), "iPhone: a task's tap opens its tank, the summary Today");
  assert.ok(/act\("log", "Log It"\)/.test(ios) && /act\("open", "Open", \.foreground\)/.test(ios), "iPhone keeps Log It and Open (long press)");
  assert.ok(!/strip|HomeAssistant|haauth/i.test(ios), "nothing here depends on the Home Assistant code the iPhone build strips");

  // ---- the app: the open note a task's tap leaves opens that tank's page ----
  const h = await boot(); await seed(h); await h.tick(300);
  const t = h.card()._model().tanks.find((x) => !x.archived);
  const files = { ...h.files };
  const g = await boot({ files, widgetOpen: JSON.stringify({ tank: t.id, open: "tank" }) }); await g.tick(1200);
  assert.strictEqual(g.card()._state.open, t.uid, "the tank's page is open");
  assert.notStrictEqual(g.card()._state.ev, "test", "on its page, not the test form");
  // a water test's Open: still its form
  const g2 = await boot({ files: { ...h.files }, widgetOpen: JSON.stringify({ tank: t.id, open: "test" }) }); await g2.tick(1200);
  assert.ok(g2.card()._state.open === t.uid && g2.card()._state.ev === "test", "a water test opens its form");
  // the summary's today note: Today
  const g3 = await boot({ files: { ...h.files }, widgetOpen: JSON.stringify({ today: true }) }); await g3.tick(1200);
  assert.strictEqual(g3.$("nav_today").getAttribute("aria-selected"), "true", "the summary opens Today");
  // Log It's toast: "From Reminder" (a widget tick still says Widget)
  const app = read("app/www/app.js");
  assert.ok(/rem \? `✅ Logged From Reminder: \$\{done\.join\(" · "\)\}` : `✅ Logged From Widget: /.test(app), "Log It's toast names the reminder");

  // ---- an older shell (LocalNotifications only): the daily summary's tap opens Today ----
  const ls = {};
  const o = await boot({ files: { ...h.files }, before: (w) => {
    w.Capacitor.Plugins.LocalNotifications = { async requestPermissions() { return { display: "granted" }; }, async checkPermissions() { return { display: "granted" }; }, async schedule() {}, async cancel() {}, async getPending() { return { notifications: [] }; }, addListener(ev, fn) { ls[ev] = fn; return { remove() {} }; } };
  } });
  await o.tick(600);
  assert.ok(typeof ls.localNotificationActionPerformed === "function", "listens for taps");
  assert.strictEqual(o.$("nav_today").getAttribute("aria-selected"), "false");
  ls.localNotificationActionPerformed({ actionId: "tap", notification: { id: 7099 } }); await o.tick(80);
  assert.strictEqual(o.$("nav_today").getAttribute("aria-selected"), "false", "the test reminder (7099) isn't a day's reminder");
  ls.localNotificationActionPerformed({ actionId: "tap", notification: { id: 7003 } }); await o.tick(80);
  assert.strictEqual(o.$("nav_today").getAttribute("aria-selected"), "true", "a day's summary opens Today");
  console.log("test4520 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
