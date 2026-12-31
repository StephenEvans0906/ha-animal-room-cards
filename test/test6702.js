// Duet E12 #1 / E16 blocker 1 (Stephen: release blocker): a Corkbark restore with the Daily Reminder on, on a phone never asked
// for notifications, asks once (rapp.js remCheck, the same path for Restore From A File and a Cloud Backup restore: doRestore).
// Allowed: the restore toast as before, reminders set. Refused: the restore toast keeps Undo Restore and says reminders are
// blocked, and Settings shows the blocked line with where to turn them on. Never a second ask in the same session.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const S = require("../apps/reptile/www/rstore.js");
const item = (summary, d) => ({ uid: `u-${d.id}`, summary, status: "needs_action", description: JSON.stringify(d) });
const backup = JSON.stringify({ format: S.FORMAT, version: 1, lists: { animals: [item("Ash", { id: "ash", name: "Ash", feedEvery: 7, lastFed: "2026-12-20" })], log: [], freezer: [], supplies: [], deleted: [] }, settings: { remind: { on: true, hour: 8 } } });
const phone = (answer) => {
  const ln = { perm: "prompt", asked: 0, checkPermissions: async () => ({ display: ln.perm }), requestPermissions: async () => { ln.asked++; if (ln.perm === "prompt") ln.perm = answer; return { display: ln.perm }; }, schedule: async () => {}, cancel: async () => {}, getPending: async () => ({ notifications: [] }), registerActionTypes: async () => {}, addListener: () => {} };
  return ln;
};
const restore = async (t) => {
  t.R.importText(backup); await sleep(50);
  const go = t.$$(".sheet button").find((b) => b.dataset.act === "save");
  assert.ok(go, "the Restore This Backup? sheet"); go.click();
  for (let i = 0; i < 40 && !/Restored/.test(t.toast()); i++) await sleep(50);
};
(async () => {
  for (const answer of ["granted", "denied"]) {
    const ln = phone(answer);
    const t = await boot({}, Date.parse("2026-12-31T15:00:00"), (w) => { w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { LocalNotifications: ln } }; });
    await restore(t);
    assert.strictEqual(ln.asked, 1, `${answer}: asked once`);
    assert.ok(/^✅ Restored 1 Animal/.test(t.toast()), t.toast());
    assert.ok(!t.$("#toastact").classList.contains("hidden"), `${answer}: Undo Restore stays on the toast`);
    if (answer === "granted") assert.ok(!/Blocked/.test(t.toast()), t.toast());
    else assert.ok(/🔕 Reminders Blocked: Turn On Notifications In Android Settings/.test(t.toast()), t.toast());
    await t.R.scheduleReminders(); await sleep(50);
    assert.strictEqual(ln.asked, 1, `${answer}: never asked twice`);
    await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:settings"]');
    assert.strictEqual(!!t.$("#remblocked"), answer === "denied", `${answer}: Settings' blocked line`);
    if (answer === "denied") assert.ok(/blocked/.test(t.$("#remblocked").textContent) && /Android Settings/.test(t.$("#remblocked").textContent));
  }
  console.log("test6702 ok: a restore with reminders on asks for notifications once; refused, the toast and Settings say blocked");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
