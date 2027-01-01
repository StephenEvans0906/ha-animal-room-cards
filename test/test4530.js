// One reminder per animal / colony (test4530, Stephen 29 Dec 2026; since 1.0.4 only with One Per Animal / One Per Colony
// turned on, the default is one summary a day: test5952). Corkbark and Leaflitter post one notification per
// animal or colony per day, all in one group (Android: group + a groupSummary notification "Corkbark · 3 Animals Due";
// iPhone: the same threadIdentifier, no summary). Ids are stable per animal / colony and day, so a new plan replaces the
// old one; every schedule cancels the old one-a-day ids (7100-7106 / 9100-9113), the ids it set last time and any pending
// reminder of its own. At most 5 a day (most overdue first) plus one "+N More Due Today" of its own, with the summary saying
// how many more (Siphon's rule, Stephen Jan 1 2027; was 30 and the rest only in the summary); 60 in all (iPhone keeps 64):
// a day that doesn't fit gets one notification for the day.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
const iso = require("./iso-boot.js");
const fakeLN = () => {
  const ln = { pending: new Map(), cancelled: [], listeners: {} };
  ln.requestPermissions = async () => ({ display: "granted" });
  ln.registerActionTypes = async () => {};
  ln.getPending = async () => ({ notifications: [...ln.pending.values()] });
  ln.cancel = async ({ notifications }) => { const ids = notifications.map((n) => n.id); ln.cancelled.push(ids); ids.forEach((id) => ln.pending.delete(id)); };
  ln.schedule = async ({ notifications }) => { for (const n of JSON.parse(JSON.stringify(notifications))) { assert.ok(!ln.pending.has(n.id), "never two with one id"); ln.pending.set(n.id, n); } };
  ln.addListener = (ev, fn) => { ln.listeners[ev] = fn; };
  return ln;
};
const day = (n) => n.extra.wall.slice(0, 10);
(async () => {
  // ---- Corkbark ----
  const ln = fakeLN();
  // an older version's one-a-day reminder and a stray of ours still pending (an update)
  ln.pending.set(7102, { id: 7102, title: "2 Things Due Today", extra: { tab: "today" } });
  ln.pending.set(123456789, { id: 123456789, title: "Old", extra: { rem: "cb" } });
  ln.pending.set(5555, { id: 5555, title: "Not ours", extra: {} });
  const t = await boot({}, new Date(2026, 11, 24, 15, 0).getTime(), (w) => { w.Capacitor = { isNativePlatform: () => false, Plugins: { LocalNotifications: ln } }; });
  t.R.db.settings.pro = true;
  await t.addAnimal("Noodle", { a_feed: "4" });
  await t.addAnimal("Ziggy", { a_feed: "2", a_care_mist: "1" });
  await t.addAnimal("Bean", { a_feed: "4" });
  for (const n of ["Noodle", "Ziggy", "Bean"]) { await t.click(t.$$('[data-act="animal"]').find((b) => b.textContent.includes(n))); await t.click('.qgrid [data-act="quickfeed"], .k-qmenu [data-act="quickfeed"]'); await t.click('[data-act="back"]'); }
  await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:settings"]'); await t.click('[data-act="remon"][data-v="1"]'); await t.sleep(80);
  await t.click('[data-act="remeach"][data-v="1"]'); await t.sleep(80); // (One Per Animal, off by default since 1.0.4: test5952)
  const all = () => [...ln.pending.values()].filter((n) => n.extra && n.extra.rem === "cb");
  assert.ok(!ln.pending.has(7102) && !ln.pending.has(123456789), "the old one-a-day reminder and a stray of ours are gone");
  assert.ok(ln.pending.has(5555), "someone else's is left alone");
  const d28 = all().filter((n) => day(n) === "2026-12-28"), sum = d28.find((n) => n.groupSummary), kids = d28.filter((n) => !n.groupSummary);
  assert.deepStrictEqual(kids.map((n) => n.title).sort(), ["Bean: 1 Thing Due Today", "Noodle: 1 Thing Due Today", "Ziggy: 2 Things Due Today"], JSON.stringify(d28.map((n) => n.title)));
  assert.ok(sum && sum.title === "Corkbark · 3 Animals Due", sum && sum.title);
  assert.ok(/Bean/.test(sum.body) && /Noodle/.test(sum.body) && /Ziggy/.test(sum.body) && sum.inboxList.length === 3 && !sum.actionTypeId && !sum.extra.animal);
  assert.ok(d28.every((n) => n.group === "corkbark.reminders" && n.threadIdentifier === "corkbark.reminders"), "one group (Android) and one thread (iPhone)");
  assert.ok(kids.every((n) => n.actionTypeId === "cb-feed"), "every animal with a feed due: Fed / Refused");
  const d25 = all().filter((n) => day(n) === "2026-12-25");
  assert.ok(d25.length === 1 && d25[0].title === "Ziggy: 1 Thing Due Today" && d25[0].actionTypeId === "cb-care", "one animal alone that day: no summary, its Done");
  // stable ids: planned again, the same ids (replaced, never added)
  const ids0 = all().map((n) => n.id).sort();
  await t.R.scheduleReminders();
  assert.deepStrictEqual(all().map((n) => n.id).sort(), ids0, "the same ids after planning again");
  assert.strictEqual(new Set(ids0).size, ids0.length);
  assert.ok(ln.cancelled[ln.cancelled.length - 1].length >= ids0.length, "the last plan's ids were cancelled first");
  // reminders off: all of them go
  await t.click('[data-act="remon"][data-v="0"]'); await t.sleep(80);
  assert.strictEqual(all().length, 0, "Off cancels every per-animal reminder");
  assert.ok(ln.pending.has(5555));

  // the cap: 35 animals due at once → the 5 most overdue, one +30 More Due Today, and the summary says so; nearer days first, a day that doesn't fit gets one
  const ln2 = fakeLN();
  const u = await boot({}, new Date(2026, 11, 24, 15, 0).getTime(), (w) => { w.Capacitor = { isNativePlatform: () => false, Plugins: { LocalNotifications: ln2 } }; });
  u.R.db.settings.pro = true;
  for (let i = 1; i <= 35; i++) await u.addAnimal(`Gecko ${String(i).padStart(2, "0")}`, { a_feed: "7" });
  u.R.db.settings.remind = { on: true, hour: 8, each: true };
  const plan = u.R.reminderPlan();
  const byDay = {}; plan.forEach((n) => { (byDay[day(n)] = byDay[day(n)] || []).push(n); });
  const first = Object.keys(byDay).sort()[0], f = byDay[first];
  const mo = f.filter((n) => /^\+\d+ More Due Today$/.test(n.title));
  assert.strictEqual(f.filter((n) => !n.groupSummary && !mo.includes(n)).length, 5, `5 shown on ${first}`);
  assert.ok(mo.length === 1 && mo[0].title === "+30 More Due Today" && !mo[0].actionTypeId, `one +30 More Due Today (${JSON.stringify(mo)})`);
  const s = f.find((n) => n.groupSummary);
  assert.ok(s && /35 Animals Due$/.test(s.title) && /Showing The First 5, 30 More In The App/.test(s.body) && /^\+30 More: Open Today$/.test(s.inboxList[s.inboxList.length - 1]) && s.summaryText === "Showing 5 Of 35", JSON.stringify(s));
  assert.ok(plan.length <= 60, `at most 60 in all (${plan.length})`);
  const later = Object.keys(byDay).sort().slice(1);
  assert.ok(later.length && later.every((d) => byDay[d].length === 7 || (byDay[d].length === 1 && /35 Animals Due Today/.test(byDay[d][0].title) && !byDay[d][0].actionTypeId)), "later days: the same 7, or one notification each with no button when they don't fit: " + later.map((d) => `${d}:${byDay[d].length}`));
  assert.strictEqual(new Set(plan.map((n) => n.id)).size, plan.length, "no two with one id");

  // iPhone: the thread stacks them, no summary notification
  const ln3 = fakeLN();
  const v = await boot({}, new Date(2026, 11, 24, 15, 0).getTime(), (w) => { w.Capacitor = { isNativePlatform: () => false, getPlatform: () => "ios", Plugins: { LocalNotifications: ln3 } }; });
  await v.addAnimal("Noodle", { a_feed: "4" }); await v.addAnimal("Bean", { a_feed: "4" });
  v.R.db.settings.remind = { on: true, hour: 8, each: true };
  const p3 = v.R.reminderPlan();
  assert.ok(p3.length && !p3.some((n) => n.groupSummary) && p3.every((n) => n.threadIdentifier === "corkbark.reminders" && n.extra.animal), "iPhone: per animal, one thread, no summary");

  // ---- Leaflitter ----
  const a = await iso.boot();
  const L = a.w.Capacitor.Plugins.LocalNotifications;
  L.getPending = async () => ({ notifications: [...a.pending.values()] });
  await a.w.IsoApp.samples(); await iso.tick(250);
  a.pending.set(9104, { id: 9104, title: "🪲 3 Colonies To Tend Today", extra: { wall: "2026-12-28T09:00" } });
  a.pending.set(987654321, { id: 987654321, title: "Old", extra: { rem: "lf" } });
  a.w.localStorage.setItem("isopod/remind", "on");
  a.w.localStorage.setItem("isopod/remEach", "1"); // (One Per Colony, off by default since 1.0.4: test5952)
  await a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: { species: "Rubber Ducky", event: "Misted & Fed", date: "2026-12-10" } });
  await iso.tick(1500);
  const lf = () => [...a.pending.values()].filter((n) => n.extra && n.extra.rem === "lf");
  assert.ok(!a.pending.has(9104) && !a.pending.has(987654321), "Leaflitter: the old one-a-day id and a stray are gone");
  const c31 = lf().filter((n) => day(n) === "2026-12-28"), s31 = c31.find((n) => n.groupSummary);
  assert.strictEqual(c31.filter((n) => !n.groupSummary).length, 3, "one per colony");
  assert.ok(s31 && s31.title === "Leaflitter · 3 Colonies To Tend" && c31.every((n) => n.group === "leaflitter.reminders" && n.threadIdentifier === "leaflitter.reminders"), JSON.stringify(s31));
  assert.ok(lf().length <= 60, `Leaflitter: at most 60 (${lf().length})`);
  const lids = lf().map((n) => n.id).sort();
  await a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: { species: "Dairy Cow", event: "Note", note: "x" } });
  await iso.tick(1500);
  assert.deepStrictEqual(lf().map((n) => n.id).sort(), lids, "Leaflitter: the same ids after planning again");
  console.log("test4530 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
