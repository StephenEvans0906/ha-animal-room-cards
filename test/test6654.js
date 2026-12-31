// Duet E12 #2-#5 (test6654): Siphon's reminders and widget queue.
// - #4: Siphon Free's daily summary names a low supply (the card promises "…or a supply runs low"), and when today's time
//   has passed it goes on the next summary still to come.
// - #5: the kinds left out and quiet days chosen with Pro still apply to Free's summary; Phone Reminders says so and
//   "Remind Me About Everything, Every Day" clears them.
// - #2: on Free, a Log It ticked on a reminder (or the widget) that the phone showed as "Logged ✓" is logged, not dropped;
//   Siri's Mark Done stays Pro.
// - #3: a tick taken after the same job was logged meanwhile logs nothing ("Nothing To Log: … Isn't Due Now").
const assert = require("assert");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
(async () => {
  const files = {
    "fishroom/tanks.json": J([rec("Reef", { id: "rf", name: "Reef", group: "Fish", wcDays: 7, feedDays: 1, food: "Pellets", livestock: [], added: "2026-11-01" })]),
    "fishroom/log.json": J([rec("wc", { id: "l1", tankId: "rf", type: "wc", pct: 20, date: "2026-12-10", sortKey: 1 }), rec("fd", { id: "l2", tankId: "rf", type: "feed", what: "Pellets", date: "2026-12-19", sortKey: 2 })]),
    "fishroom/supplies.json": J([rec("Prime", { id: "s1", name: "Prime", qty: 1, low: 2 })]),
    "fishroom/deleted.json": "[]",
  };
  const wq = { queue: [] };
  const h = await boot({ pro: false, files, now: "2026-12-20T07:00:00", before: (w) => {
    w.localStorage.setItem("fishroom/pref.reminders", J({ on: true, time: "09:00", wasPro: false }));
    w.Capacitor.Plugins.LocalNotifications = { async requestPermissions() { return { display: "granted" }; }, async checkPermissions() { return { display: "granted" }; }, async schedule() {}, async cancel() {}, async getPending() { return { notifications: [] }; }, addListener() { return { remove() {} }; } };
    w.Capacitor.Plugins.SiphonReminders = { async set() { return { ok: true, next: 0 }; }, async status() { return { ok: true, enabled: true, next: 0 }; }, async openSettings() {}, async test() {}, addListener() { return { remove() {} }; } };
    w.Capacitor.Plugins.SiphonWidget = { async refresh() { return { ok: true }; }, async takeQueue() { const r = { queue: J(wq.queue), open: "" }; wq.queue = []; return r; }, async putBack() { return { ok: true }; } };
  } });
  const { w, $, card, tick } = h;
  const at = (hh) => new w.Date(`2026-12-20T${hh}:00`).getTime();
  // #4: the low supply is on Free's summary
  let plan = w.SiphonRemFreePlan({ on: true, time: "09:00" }, at("07:00"));
  const d0 = plan.days.find((d) => d.date === "2026-12-20");
  assert.ok(d0 && d0.lines.some((l) => /^Supply Low: Prime/.test(l)), `today's summary names Prime: ${J(plan.days.slice(0, 2))}`);
  assert.ok(d0.lines.some((l) => /Jobs? Due Today/.test(l)), "and the jobs");
  // today's time has passed: tomorrow's summary carries it
  plan = w.SiphonRemFreePlan({ on: true, time: "06:00" }, at("07:00"));
  const d1 = plan.days.find((d) => d.date === "2026-12-21");
  assert.ok(d1 && d1.lines.some((l) => /^Supply Low: Prime/.test(l)), `carried to tomorrow: ${J(plan.days.slice(0, 2))}`);
  // #5: Pro's choices (no feeding, no Sundays: Dec 20 2026 is a Sunday) still apply on Free
  w.localStorage.setItem("fishroom/pref.remopts", J({ kinds: { feed: false }, quiet: [0] }));
  plan = w.SiphonRemFreePlan({ on: true, time: "09:00" }, at("07:00"));
  assert.ok(!plan.days.some((d) => d.lines.some((l) => /Feed/.test(l))), `no feeding: ${J(plan.days.map((d) => d.lines))}`);
  const sun = plan.days.find((d) => d.date === "2026-12-20"), sun2 = plan.days.find((d) => d.date === "2026-12-27");
  assert.ok((!sun || sun.remind === false) && (!sun2 || sun2.remind === false), "no reminder on Sundays");
  // ...said on Phone Reminders, with a way to clear them (the time changed: Phone Reminders is drawn again)
  $("remtime").value = "09:30"; $("remtime").dispatchEvent(new w.Event("change")); await tick(150);
  assert.ok(!$("remkept").classList.contains("hidden"), "the kept choices are said on Free");
  assert.strictEqual(h.sq($("remkepttext").textContent), "Your Choices From Siphon Pro Still Apply: No Feeding · No Reminders On Sundays.");
  await h.tap($("remkeptclear"), 150);
  assert.deepStrictEqual(JSON.parse(w.localStorage.getItem("fishroom/pref.remopts")).quiet, [], "cleared");
  assert.ok($("remkept").classList.contains("hidden"), "and the line goes");
  assert.match(h.toast(), /The Daily Summary Covers Everything, Every Day/);
  // #2: a reminder's Log It on Free is logged (the phone said "Logged ✓")
  const logN = () => JSON.parse(files["fishroom/log.json"]).length;
  const rows = card().widgetRows();
  const wc = rows.find((r) => r.key === "wc|rf");
  assert.ok(wc && wc.log, `a water change row with its log: ${J(rows)}`);
  const n0 = logN();
  wq.queue = [{ key: wc.key, row: wc, at: Date.now(), date: "2026-12-20", from: "reminder" }];
  await w.SiphonWidgetTake(); await tick(150);
  assert.strictEqual(logN(), n0 + 1, `logged on Free: ${h.toast()}`);
  assert.match(h.toast(), /Logged From Reminder: /);
  // #3: the same tick again (logged meanwhile): nothing logged twice
  wq.queue = [{ key: wc.key, row: wc, at: Date.now(), date: "2026-12-20", from: "reminder" }];
  await w.SiphonWidgetTake(); await tick(150);
  assert.strictEqual(logN(), n0 + 1, "not logged twice");
  assert.match(h.toast(), /Nothing To Log: .*Isn't Due Now/);
  // Siri's Mark Done stays Pro
  const fd = card().widgetRows().find((r) => r.key === "feed|rf");
  wq.queue = [{ key: fd.key, row: fd, at: Date.now(), date: "2026-12-20", from: "siri" }];
  await w.SiphonWidgetTake(); await tick(150);
  assert.strictEqual(logN(), n0 + 1, "Siri on Free: not logged");
  assert.match(h.toast(), /Mark Done With Siri Comes With Siphon Pro/);
  console.log("test6654 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
