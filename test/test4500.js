// Corkbark reminder buttons (test4500): one reminder per animal per day (test4530); a feed due has Fed / Refused (its
// other jobs in the text), one care job alone Done (Capacitor action types, registered before scheduling, foreground so
// iPhone opens the app); the day's summary (several animals) has no buttons. extra.animal: a tap opens that animal's page, a grouped reminder opens Today. Fed and Done
// log through Today's own buttons (the same entry, the toast with Undo, the reminders planned again); the same press
// delivered twice logs once; a job no longer due logs nothing; Refused opens Today's Refused form.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
const fakeLN = () => {
  const ln = { scheduled: [], types: null, listeners: {} };
  ln.requestPermissions = async () => ({ display: "granted" });
  ln.registerActionTypes = async ({ types }) => { ln.types = JSON.parse(JSON.stringify(types)); };
  ln.cancel = async ({ notifications }) => { const ids = notifications.map((n) => n.id); ln.scheduled = ln.scheduled.filter((n) => !ids.includes(n.id)); };
  ln.schedule = async ({ notifications }) => { assert.ok(ln.types, "action types are registered before anything is scheduled"); ln.scheduled.push(...JSON.parse(JSON.stringify(notifications))); };
  ln.addListener = (ev, fn) => { ln.listeners[ev] = fn; };
  return ln;
};
const D = (d, h = 8, m = 5) => new Date(2026, 11, d, h, m).getTime();
const day = (n) => n.extra.wall.slice(0, 10);
(async () => {
  // 1. one animal: its feed day has Fed / Refused
  const ln = fakeLN();
  const t = await boot({}, D(24, 15, 0), (w) => { w.Capacitor = { isNativePlatform: () => false, Plugins: { LocalNotifications: ln } }; });
  await t.addAnimal("Noodle", { a_feed: "5" });
  await t.click(t.$$('[data-act="animal"]').find((b) => b.textContent.includes("Noodle"))); await t.click('.qgrid [data-act="quickfeed"], .k-qmenu [data-act="quickfeed"]'); await t.click('[data-act="back"]');
  await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:settings"]'); await t.click('[data-act="remon"][data-v="1"]'); await t.sleep(60);
  await t.click('[data-act="remeach"][data-v="1"]'); await t.sleep(80); // (One Per Animal, off by default since 1.0.4: test5952)
  const noodle = t.R.model.animals.find((a) => a.name === "Noodle");
  assert.deepStrictEqual(ln.types.map((x) => [x.id, x.actions.map((a) => [a.id, a.title, a.foreground])]), [["cb-feed", [["fed", "Fed", true], ["refused", "Refused", true]]], ["cb-care", [["done", "Done", true]]]]);
  const n29 = ln.scheduled.find((n) => day(n) === "2026-12-29");
  assert.ok(n29 && /Feed Noodle/.test(n29.body), JSON.stringify(ln.scheduled));
  assert.strictEqual(n29.actionTypeId, "cb-feed"); assert.strictEqual(n29.extra.animal, noodle.id); assert.strictEqual(n29.extra.tab, "today");
  const feeds = () => t.R.model.byId[noodle.id].logs.filter((l) => l.d.type === "feed");
  const ref = feeds()[0].d; // what Today's Fed (quickFeed) wrote on Dec 24
  // Dec 29, the reminder's Fed (Android hands the press over twice: a cold start, the listener added late)
  t.setNow(D(29)); t.R.refresh(); t.R.render();
  const ev = { actionId: "fed", notification: n29 };
  ln.listeners.localNotificationActionPerformed(ev); ln.listeners.localNotificationActionPerformed(JSON.parse(JSON.stringify(ev))); await t.sleep(200);
  assert.strictEqual(feeds().length, 2, "logged once: " + feeds().length);
  const got = feeds().find((l) => l.d.date === "2026-12-29").d;
  assert.deepStrictEqual(Object.keys(got).filter((k) => !["id", "date", "at", "ts", "stamp", "sortKey", "updated"].includes(k)).sort(), Object.keys(ref).filter((k) => !["id", "date", "at", "ts", "stamp", "sortKey", "updated"].includes(k)).sort(), "the same entry as Today's Fed: " + JSON.stringify([got, ref]));
  assert.strictEqual(got.type, "feed");
  assert.ok(/^✅ Logged: Noodle Fed/.test(t.toast()), t.toast()); assert.ok(!t.$("#toastact").classList.contains("hidden"), "with Undo");
  assert.strictEqual(t.R.ui.animal, noodle.id, "the app is on Noodle's page");
  await t.sleep(50);
  assert.ok(!ln.scheduled.some((n) => /Feed Noodle/.test(n.body) && day(n) === "2026-12-29"), "the reminders were planned again");
  // a later delivery of it (the page reloaded): still once
  ln.listeners.localNotificationActionPerformed(ev); await t.sleep(120);
  assert.strictEqual(feeds().length, 2);
  // a Fed from another reminder for a feed already logged: nothing logged, said so
  ln.listeners.localNotificationActionPerformed({ actionId: "fed", notification: { ...n29, id: 7106 } }); await t.sleep(120);
  assert.strictEqual(feeds().length, 2); assert.ok(/Nothing To Log: Noodle Isn't Due A Feed Now/.test(t.toast()), t.toast());
  // Refused: Today's Refused form for Noodle
  ln.listeners.localNotificationActionPerformed({ actionId: "refused", notification: { ...n29, id: 7105, extra: { ...n29.extra, day: "2027-01-01" } } }); await t.sleep(80);
  assert.ok(t.R.ui.sheet && t.R.ui.sheet.type === "refuse" && t.R.ui.sheet.id === noodle.id, "Today's Refused form for Noodle: " + JSON.stringify(t.R.ui.sheet));
  assert.strictEqual(t.R.model.byId[noodle.id].logs.filter((l) => l.d.type === "refuse").length, 0, "nothing logged until it is saved");

  // 2. two animals: a care day for one has Done, a day for one animal with two jobs has no buttons (opens it), a day for
  // both is grouped (opens Today)
  const ln2 = fakeLN();
  const u = await boot({}, D(24, 15, 0), (w) => { w.Capacitor = { isNativePlatform: () => false, Plugins: { LocalNotifications: ln2 } }; });
  await u.addAnimal("Noodle", { a_feed: "4" });
  await u.addAnimal("Ziggy", { a_feed: "2", a_care_mist: "1" });
  for (const n of ["Noodle", "Ziggy"]) { await u.click(u.$$('[data-act="animal"]').find((b) => b.textContent.includes(n))); await u.click('.qgrid [data-act="quickfeed"], .k-qmenu [data-act="quickfeed"]'); await u.click('[data-act="back"]'); }
  await u.click('[data-act="tab"][data-t="more"]'); await u.click('[data-act="more:settings"]'); await u.click('[data-act="remon"][data-v="1"]'); await u.sleep(60); await u.click('[data-act="remeach"][data-v="1"]'); await u.sleep(80);
  const z = u.R.model.animals.find((a) => a.name === "Ziggy"), on = (d) => ln2.scheduled.find((n) => day(n) === d);
  const d25 = on("2026-12-25"), d26 = on("2026-12-26"), d31 = ln2.scheduled.find((n) => day(n) === "2026-12-28" && n.groupSummary);
  const d28 = ln2.scheduled.filter((n) => day(n) === "2026-12-28" && !n.groupSummary);
  assert.strictEqual(d25.body, "Misting for Ziggy."); assert.strictEqual(d25.actionTypeId, "cb-care"); assert.strictEqual(d25.extra.animal, z.id); assert.ok(d25.extra.care);
  assert.strictEqual(d26.body, "Feed Ziggy. Misting for Ziggy."); assert.strictEqual(d26.actionTypeId, "cb-feed", "a feed and care: Fed / Refused"); assert.strictEqual(d26.extra.animal, z.id);
  assert.deepStrictEqual(d28.map((n) => [n.extra.animal, n.actionTypeId]).sort(), [[u.R.model.animals.find((a) => a.name === "Noodle").id, "cb-feed"], [z.id, "cb-feed"]].sort(), "Dec 28: one each, both with Fed");
  assert.ok(d31 && /Noodle/.test(d31.body) && /Ziggy/.test(d31.body)); assert.strictEqual(d31.actionTypeId, undefined, "the summary: no button"); assert.strictEqual(d31.extra.animal, undefined);
  // taps
  ln2.listeners.localNotificationActionPerformed({ actionId: "tap", notification: d26 }); await u.sleep(40);
  assert.strictEqual(u.R.ui.animal, z.id, "a one-animal reminder opens its page");
  ln2.listeners.localNotificationActionPerformed({ actionId: "tap", notification: d31 }); await u.sleep(40);
  assert.ok(u.$('[data-t="today"][aria-current="page"]') && !u.R.ui.animal, "the summary opens Today");
  // Done on Dec 25, twice delivered: one care entry, as Today's Done writes it
  u.setNow(D(25)); u.R.refresh(); u.R.render();
  const cares = () => u.R.model.byId[z.id].logs.filter((l) => l.d.type === "care");
  ln2.listeners.localNotificationActionPerformed({ actionId: "done", notification: d25 }); ln2.listeners.localNotificationActionPerformed({ actionId: "done", notification: d25 }); await u.sleep(200);
  assert.strictEqual(cares().length, 1, "logged once"); assert.ok(/^✅ Logged: Ziggy Mist/.test(u.toast()), u.toast());
  const viaRem = cares()[0].d;
  // Today's Done the next day writes the same shape
  u.setNow(D(26)); u.R.refresh(); u.R.render();
  await u.click('[data-act="tab"][data-t="today"]'); await u.click(`[data-act="caredone"][data-id="${z.id}"]`); await u.sleep(60);
  const viaToday = cares().find((l) => l.d.date === "2026-12-26").d;
  const shape = (d) => JSON.stringify({ ...d, id: 0, date: 0, at: 0, ts: 0, stamp: 0, sortKey: 0, updated: 0 });
  assert.strictEqual(shape(viaRem), shape(viaToday), "the reminder's Done is Today's Done");
  // a gone animal: nothing logged, Today
  ln2.listeners.localNotificationActionPerformed({ actionId: "done", notification: { ...d25, id: 7104, extra: { ...d25.extra, animal: "nope" } } }); await u.sleep(60);
  assert.ok(/Not Logged: That Animal Isn't On This Phone/.test(u.toast()));
  console.log("test4500 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
