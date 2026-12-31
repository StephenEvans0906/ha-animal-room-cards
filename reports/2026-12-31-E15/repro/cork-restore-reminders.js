// E15, Rule 0 for sip-restore-reminders.js: Corkbark (E12 #1, the owner's release blocker; its fix waits with E8-E14) and
// Leaflitter, a backup with reminders on restored on a phone whose notifications were never allowed ("prompt").
// REPO=<checkout> node cork-restore-reminders.js
const path = require("path"), REPO = process.env.REPO || "/root/w/e15w";
const { boot, sleep } = require(path.join(REPO, "test/reptile-app-rig.js"));
const J = JSON.stringify;
(async () => {
  let asked = 0, sched = 0;
  const setup = (w) => { w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { LocalNotifications: { async checkPermissions() { return { display: "prompt" }; }, async requestPermissions() { asked++; return { display: "prompt" }; }, async schedule({ notifications }) { sched += notifications.length; return {}; }, async cancel() {}, async getPending() { return { notifications: [] }; }, async registerActionTypes() {}, addListener() { return { remove() {} }; } }, App: { addListener() { return { remove() {} }; }, async getInfo() { return { version: "1.0.2" }; } } } }; };
  const T = await boot({}, Date.parse("2026-12-24T15:00:00"), setup);
  const R = T.R;
  const rec = (summary, d) => ({ uid: "u-" + summary, summary, status: "needs_action", description: J(d) });
  const doc = { format: "reptile-room-backup", version: 1, lists: { animals: [rec("Rex", { id: "rex", name: "Rex", species: "Ball Python", feedDays: 7 })], log: [], freezer: [], supplies: [], deleted: [] }, settings: { remind: { on: true, hour: 9 } } };
  R.importText(J(doc)); await sleep(200);
  const go = T.$('#sheethost [data-act="save"]') || [...T.w.document.querySelectorAll("#sheethost button")].find((b) => /^Restore$/.test(b.textContent.trim()));
  if (go) { go.click(); await sleep(600); }
  console.log(`${REPO}: Corkbark restore with reminders on, notifications never allowed: settings.remind = ${J(R.db.settings.remind)}; permission asked ${asked}; notifications scheduled ${sched}; toast "${T.toast()}"`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
