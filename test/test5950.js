// Siphon Free's daily summary reminder (test5950; 1.0.4). A Free user can turn on ONE daily summary at the time they pick:
// the plan sent to the native SiphonReminders has one entry per day with something due, one line ("3 Jobs Due Today: 30%
// Water Change · Black Rose, …") and no tasks, so nothing has Log It or Snooze. The native schedulers post a day with no
// tasks as one summary on its own (Android SiphonReminders.postDay: single; iOS ReminderSchedule.items: single, no
// category, so no buttons): checked here in their source. Pro keeps the per-task plan. More says "Daily Summary".
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { boot, seed } = require("./app-boot.js");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
(async () => {
  const plans = [];
  const stubs = (w) => {
    w.fetch = async (u) => { if (/build\.json/.test(String(u))) return { json: async () => ({ number: 5, store: "play", proForAll: false }) }; throw new Error("x"); };
    w.localStorage.setItem("fishroom/pref.reminders", J({ on: true, time: "23:59", wasPro: false })); // (turned on with Siphon Free)
    w.Capacitor.Plugins.NativePurchases = { async isBillingSupported() { return { isBillingSupported: true }; }, async getProducts() { return { products: [] }; }, async getPurchases() { return { purchases: [] }; }, async acknowledgePurchase() { return {}; }, addListener() { return { remove() {} }; } };
    w.Capacitor.Plugins.LocalNotifications = { async requestPermissions() { return { display: "granted" }; }, async checkPermissions() { return { display: "granted" }; }, async schedule() {}, async cancel() {}, async getPending() { return { notifications: [] }; } };
    w.Capacitor.Plugins.SiphonReminders = { async set({ plan }) { plans.push(JSON.parse(plan)); return { ok: true, next: 0 }; }, async status() { return { ok: true, enabled: true, next: 0 }; }, async openSettings() {}, async test() {}, addListener() { return { remove() {} }; } };
  };
  const h = await boot({ before: stubs, pro: false, extra: ["app/www/billing.js"] });
  const w = h.w;
  await seed(h); await h.tick(400);
  assert.strictEqual(w.SiphonPro.active, false, "Siphon Free");
  const p = plans[plans.length - 1];
  assert.ok(p && p.pro === true && p.free === true && p.single === true && p.time === "23:59", `the free plan: ${J(p)}`);
  assert.ok(p.days.length >= 1 && p.days.length <= 14, `one entry a day: ${p.days.length}`);
  assert.strictEqual(new Set(p.days.map((d) => d.date)).size, p.days.length, "never two entries for one day");
  for (const d of p.days) {
    assert.ok(d.tasks.length === 0, `no tasks (no Log It, no Snooze): ${J(d)}`);
    assert.ok(d.remind === true && d.lines.length === 1 && /^\d+ Jobs? Due Today: \S/.test(d.lines[0]), `one summary line: ${J(d)}`);
    assert.ok(!/\bWC\b|\btick/i.test(d.lines[0]), d.lines[0]);
  }
  // the line names today's tasks as Today / the widget list them (count, then "Task · Tank", 4 named at most)
  const rows = h.card().widgetRows().filter((r) => !r.sitter), d0 = p.days[0];
  assert.ok(d0.lines[0].startsWith(`${rows.length} Job${rows.length === 1 ? "" : "s"} Due Today: ${rows[0].title} · ${rows[0].sub}`), `${d0.lines[0]} vs ${J(rows.map((r) => r.title))}`);
  if (rows.length > 4) assert.ok(d0.lines[0].endsWith(`, +${rows.length - 4} More`), d0.lines[0]);
  // the screen: what Free gets, the time picker, no per-task settings; More: "Daily Summary · 11:59 PM"
  assert.ok(!/Pro Has Ended/.test(h.$("toasttext").textContent), "never told Pro ended when it never had Pro");
  assert.ok(!h.$("remfree").classList.contains("hidden") && /one summary a day/.test(h.$("remfree").textContent), h.$("remfree").textContent);
  assert.ok(!h.$("remtime").classList.contains("hidden") && h.$("remopts").classList.contains("hidden"));
  w.document.getElementById("nav_more") && w.document.getElementById("nav_more").click(); await h.tick(150);
  assert.ok(/Phone Reminders\s*Daily Summary · 11:59 PM/.test(h.sq(h.$("dataview").textContent)), "More's status line");
  // the native side: a day with no tasks is one notification, the summary on its own, with no buttons
  const java = read("app/android/app/src/main/java/io/github/stephenevans0906/fishroom/SiphonReminders.java");
  assert.ok(java.includes('boolean single = p.optBoolean("single", false) || tasks == null || tasks.length() == 0;'), "Android: no tasks = one summary");
  assert.ok(/if \(!single\) \{[\s\S]{0,400}postTask/.test(java), "Android: tasks (Log It / Snooze) only when not single");
  const swift = read("app/ios/App/Shared/SiphonReminders.swift");
  assert.ok(swift.includes('if single || tasks.isEmpty || tasks.count + 1 > room - after { out.append(summary); room -= 1; continue }'), "iOS: no tasks = one summary");
  assert.ok(/let summary = Item\(.*category: "", thread: thread, sound: true, key: "", row: nil\)/.test(swift), "iOS: the summary has no buttons");
  // the app: Free plans from remFreePlan, Pro from remPlan
  const app = read("app/www/app.js");
  assert.ok(app.includes("pro ? remPlan(p, Date.now()) : remFreePlan(p, Date.now())"), "Pro keeps the per-task plan");
  console.log("test5950 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
