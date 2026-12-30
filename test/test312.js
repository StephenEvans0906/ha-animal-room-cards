// Reminders you can act on (test312): Log It on a notification puts the row on the widget's queue (ReminderReceiver,
// exactly what a second tap on the widget writes), dated today; Siphon logs it once with one Undo toast (at the next
// open, or a moment after the tap when it's open), never twice, and keeps it queued when it can't save. Then the
// Android wiring: receivers in the manifest, immutable PendingIntents, the buttons, channel, exact alarm rule.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const ymd = (t) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
const JAVA = "app/android/app/src/main/java/io/github/stephenevans0906/fishroom/";

(async () => {
  const files = {};
  const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J(d) });
  const ago = new Date(); ago.setDate(ago.getDate() - 10);
  files["fishroom/tanks.json"] = J([rec("Blue Dreams", { id: "bd", name: "Blue Dreams", group: "Shrimp", wcDays: 7, feedDays: 1, food: "pellets", updated: 1, v: 1 })]);
  files["fishroom/log.json"] = J([rec("wc", { id: "l1", tankId: "bd", type: "wc", pct: 40, date: ymd(ago), sortKey: 1, updated: 1, v: 1 })]);
  for (const n of ["supplies", "deleted"]) files[`fishroom/${n}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  w.fetch = async (u) => { if (String(u) === "build.json") return { json: async () => ({ number: 1 }) }; throw new Error("x"); };
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  w.localStorage.setItem("fishroom/pref.reminders", J({ on: true, time: "23:59" }));
  let failLog = false; const wq = { queue: [], open: null }, putBacks = [], plans = [], listeners = {};
  w.Capacitor = {
    isNativePlatform: () => true,
    Plugins: {
      Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { if (failLog && /log\.json/.test(p)) throw new Error("No space left on device"); files[p] = data; return { uri: p }; } },
      Share: {}, Browser: { async open() {}, async close() {} },
      App: { addListener() {}, async getLaunchUrl() {}, async minimizeApp() {}, async exitApp() {} },
      CapacitorHttp: { async request() { throw new Error("offline"); } },
      SiphonWidget: { async refresh() { return { ok: true }; }, async takeQueue() { const r = { queue: J(wq.queue), open: wq.open ? J(wq.open) : "" }; wq.queue = []; wq.open = null; return r; }, async putBack({ queue }) { const b = JSON.parse(queue); putBacks.push(b); for (const it of b) if (!wq.queue.some((x) => x.key === it.key)) wq.queue.push(it); return { ok: true }; } },
      LocalNotifications: { async requestPermissions() { return { display: "granted" }; }, async checkPermissions() { return { display: "granted" }; }, async schedule() {}, async cancel() {}, async getPending() { return { notifications: [] }; } },
      SiphonReminders: { async set({ plan }) { plans.push(JSON.parse(plan)); return { ok: true, next: 0 }; }, async status() { return { ok: true, enabled: true, next: 0 }; }, async openSettings() {}, async test() {}, addListener(n, fn) { listeners[n] = fn; return { remove() {} }; } },
    },
  };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(3000); // app start: the plan is set
  const today = ymd(new Date());
  const plan = plans[plans.length - 1];
  assert.ok(plan && plan.pro, "a plan was set at start");
  const d0 = plan.days.find((d) => d.date === today), wc = d0.tasks.find((r) => r.key === "wc|bd"), feed = d0.tasks.find((r) => r.key === "feed|bd");
  assert.ok(wc && feed, J(d0.tasks));
  // what ReminderReceiver.queue writes for Log It (the row as the plan gave it, minus the snooze mark; dated today)
  const logIt = (row) => { if (!wq.queue.some((x) => x.key === row.key)) { const clean = { ...row }; delete clean.snooze; wq.queue.push({ key: row.key, row: clean, at: Date.now(), date: today, from: "reminder" }); } };
  const logs = () => JSON.parse(files["fishroom/log.json"]).map((x) => JSON.parse(x.description));
  const n0 = logs().length;

  // Log It with Siphon open: the listener takes the queue once the notification's Undo time is over, logs it once
  logIt(wc); logIt(wc); // a second tap (or the widget) never adds it twice
  assert.strictEqual(wq.queue.length, 1);
  assert.ok(typeof listeners.reminderQueued === "function", "the app listens for Log It taps");
  listeners.reminderQueued({ undoMs: 50 });
  await tick(400);
  assert.strictEqual(wq.queue.length, 1, "not taken during the notification's Undo time");
  await tick(1200);
  assert.strictEqual(wq.queue.length, 0, "taken");
  const added = logs().filter((d) => d.type === "wc" && d.date === today);
  assert.strictEqual(logs().length, n0 + 1, "logged once");
  assert.ok(added.length === 1 && added[0].tankId === "bd" && added[0].pct === 40, `the usual %, today: ${J(added)}`);
  const msg = w.document.getElementById("toasttext").textContent;
  assert.ok(/✅ Logged From Reminder: Blue Dreams · 40% Water Change/.test(msg), msg); // (from: "reminder": test4520)
  const undo = w.document.getElementById("toastact");
  assert.ok(undo && !undo.classList.contains("hidden") && /Undo/.test(undo.textContent), "one Undo toast");
  // taking again (a resume) logs nothing more
  await w.SiphonWidgetTake(); await tick(100);
  assert.strictEqual(logs().length, n0 + 1, "never twice");
  // Undo takes the entry back out
  undo.click(); await tick(600);
  assert.strictEqual(logs().filter((d) => d.type === "wc" && d.date === today).length, 0, `undone: ${w.document.getElementById("toasttext").textContent}`);
  // after the log the plan is set again without it (the native side takes the notification down)
  await tick(2600);

  // Log It with Siphon closed: the tick waits on the queue; it's logged at the next open, dated the day it was tapped
  const yest = new Date(); yest.setDate(yest.getDate() - 1);
  wq.queue.push({ key: feed.key, row: feed, at: Date.now() - 864e5, date: ymd(yest), from: "reminder" });
  await w.SiphonWidgetTake(); await tick(100);
  const fed = logs().filter((d) => d.type === "feed");
  assert.ok(fed.length === 1 && fed[0].date === ymd(yest) && fed[0].what === "pellets", `fed yesterday: ${J(fed)}`);

  // can't save (storage full): back on the queue, still ticked, never lost
  failLog = true; logIt(wc);
  await w.SiphonWidgetTake(); await tick(100); failLog = false;
  assert.ok(putBacks.length === 1 && putBacks[0][0].key === "wc|bd" && putBacks[0][0].from === "reminder", J(putBacks));
  assert.strictEqual(wq.queue.length, 1, "still queued");
  await w.SiphonWidgetTake(); await tick(100);
  assert.strictEqual(logs().filter((d) => d.type === "wc" && d.date === today).length, 1, "logged on the next try, once");

  // ---- the Android side ----
  const man = read("app/android/app/src/main/AndroidManifest.xml");
  assert.ok(/<receiver android:name="\.ReminderReceiver" android:exported="false" \/>/.test(man), "action receiver in the manifest, not exported");
  assert.ok(/<receiver android:name="\.ReminderBootReceiver" android:exported="true">[\s\S]*?BOOT_COMPLETED[\s\S]*?MY_PACKAGE_REPLACED[\s\S]*?<\/receiver>/.test(man), "alarm set again after a restart or update");
  assert.ok(/RECEIVE_BOOT_COMPLETED/.test(man));
  assert.ok(/android:name="\.ReminderOpenActivity"\s+android:exported="false"/.test(man), "the Open screen");
  assert.ok(/SCHEDULE_EXACT_ALARM" tools:node="remove"/.test(man), "still no exact-alarm permission");
  const rem = read(`${JAVA}SiphonReminders.java`), rcv = read(`${JAVA}ReminderReceiver.java`), plug = read(`${JAVA}SiphonRemindersPlugin.java`), open = read(`${JAVA}ReminderOpenActivity.java`);
  // every PendingIntent is immutable
  for (const [n, src] of [["SiphonReminders", rem], ["ReminderReceiver", rcv], ["SiphonRemindersPlugin", plug]]) {
    const calls = [...src.matchAll(/PendingIntent\.get(Broadcast|Activity|Service)\(([^;]*);/g)];
    for (const c of calls) assert.ok(/FLAG_IMMUTABLE/.test(c[2]) && !/FLAG_MUTABLE/.test(c[2]), `${n}: ${c[0]}`);
    if (n === "SiphonReminders") assert.ok(calls.length >= 4, "the reminders' intents were checked");
  }
  // the buttons, the confirmation, the channel (Title Case)
  for (const s of ['"Log It"', '"In 2 Hours"', '"Tomorrow"', '"Open"', '"Phone Reminders"', '"Test Reminder"', '"Logged \\u2713 \\u00B7 Tap To Undo"']) assert.ok(rem.includes(s), `SiphonReminders.java has ${s}`);
  assert.ok(/addAction[\s\S]*ACTION_LOG/.test(rem) && /ACTION_SNOOZE \+ "\.TOMORROW"/.test(rem), "Log It and two snoozes");
  assert.ok(/open \? openTask/.test(rem) && /PendingIntent\.getActivity\(ctx, \("open"/.test(rem), "Open is an activity (Android blocks starting the app from a broadcast)");
  assert.ok(/setTimeoutAfter\(LOGGED_MS\)/.test(rem) && /LOGGED_MS = 6000/.test(rem), "Logged goes away after a few seconds");
  assert.ok(/LATER_MS = 2 \* 60 \* 60 \* 1000L/.test(rem), "2 hours");
  assert.ok(/setGroup\(GROUP\)/.test(rem) && /setGroupSummary\(true\)/.test(rem) && /GROUP_ALERT_SUMMARY/.test(rem), "bundled, one sound for the batch");
  assert.ok(/canScheduleExactAlarms\(\)/.test(rem) && /setAndAllowWhileIdle/.test(rem) && /setExactAndAllowWhileIdle/.test(rem), "exact only when Android allows it");
  // Log It: the widget's queue, the same entry WidgetTapActivity makes, written at once, never twice
  assert.ok(/synchronized \(SiphonWidget\.class\)/.test(rcv) && /SiphonReminders\.queuedOn\(q, key, date\)/.test(rcv) && /\.put\("key", key\)\.put\("row", clean\)\.put\("at", now\)\.put\("date", date\)/.test(rcv), "queued like a widget tick");
  assert.ok(/SiphonWidget\.prefs\(ctx\)\.edit\(\)\.putString\("queue", q\.toString\(\)\)\.commit\(\)/.test(rcv), "written at once");
  assert.ok(/new SimpleDateFormat\("yyyy-MM-dd", Locale\.US\)/.test(rcv), "dated today");
  assert.ok(/SiphonWidget\.updateAll\(ctx\)/.test(rcv), "the widget redraws");
  assert.ok(/optString\("open"\)\.isEmpty\(\)\) return/.test(rcv), "a test row is never queued");
  assert.ok(!/goAsync\(\)/.test(rcv), "no held broadcast (it would hold back the next button tap)");
  assert.ok(/SiphonReminders\.queuedOn\(q, key, date\)/.test(rcv) && /covered\(q, r, d\.optString\("date"\)\)/.test(rem) && /queuedOn\(q, key, date\) \|\| queuedSince\(q, key, row\.optString\("due"/.test(rem), "a tick counts for its own day, or since the task became due (no second entry from a later reminder)");
  assert.ok(/Not Logged \\u00B7 Tap To Open Siphon/.test(rcv) && /Already Logged In Siphon \\u00B7 Undo It There/.test(rcv), "a Log It or Undo that can't work says so");
  assert.ok(/synchronized \(SiphonWidget\.class\) \{ \/\/ a reminder/.test(read(`${JAVA}SiphonWidgetPlugin.java`)), "takeQueue can't lose a tick written at the same moment");
  assert.ok(/cancelAll\(ctx\);\n[\s\S]{0,40}int n = 0/.test(rem) || /a new day: yesterday's leftovers go/.test(rem), "a new day's reminder isn't a silent update");
  assert.ok(/putString\("open", new JSONObject\(\)\.put\("tank", tank\)\.put\("open", open\)/.test(open), "Open leaves the widget's open note");
  // the plugin: what app.js calls, and the event it listens for
  for (const m of ["set", "status", "test", "openSettings"]) assert.ok(new RegExp(`@PluginMethod\\s+public void ${m}\\(PluginCall call\\)`).test(plug), `plugin method ${m}`);
  assert.ok(/notifyListeners\("reminderQueued"/.test(plug) && /addListener\("reminderQueued"/.test(read("app/www/app.js")), "the Log It event");
  assert.ok(/ACTION_APP_NOTIFICATION_SETTINGS/.test(plug), "Android's notification settings for Siphon");
  const main = read(`${JAVA}MainActivity.java`);
  assert.ok(main.indexOf("registerPlugin(SiphonRemindersPlugin.class)") > 0 && main.indexOf("registerPlugin(SiphonRemindersPlugin.class)") < main.indexOf("super.onCreate"), "plugin registered before the bridge starts");
  console.log("test312 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
