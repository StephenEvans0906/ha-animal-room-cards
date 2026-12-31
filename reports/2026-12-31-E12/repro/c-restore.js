// E12 Corkbark: a backup with the daily reminder on, restored (1) on the same phone (no doubles?) and (2) on a new phone
// that has never been asked for notifications (a reinstall, or a phone change: Android 13+ and iPhone start with them not
// allowed until asked). Leaflitter is checked the same way for Rule 0 (its restore asks).
//   TZ=America/Phoenix REPO=<checkout> node c-restore.js
const { cork } = require("./c-lib");
const L = require("./l-boot");
const log = (...a) => console.log(...a);
const ok = (c, m, x = "") => { log(`${c ? "✓" : "✗"} ${m}${x ? ` | ${x}` : ""}`); return c; };
const byDay = (list) => { const m = {}; list.forEach((n) => { const d = n.extra.wall.slice(0, 10); m[d] = (m[d] || 0) + 1; }); return m; };
(async () => {
  const a = await cork("2027-01-04T06:00:00");
  await a.addAnimal("Ash", { a_feed: "7", a_lastfed: "2026-12-30" });
  await a.addAnimal("Bo", { a_feed: "5", a_lastfed: "2027-01-02" });
  await a.click('[data-act="tab"][data-t="more"]'); await a.click('[data-act="more:settings"]'); await a.click('[data-act="remon"][data-v="1"]'); await a.sleep(120);
  const backup = await a.R.db.exportBackup(new Date("2027-01-04T06:10:00"));
  log(`#### Corkbark: backup made with ${a.ln.list().length} reminders pending (${JSON.stringify(a.R.db.settings.remind)})`);
  // (1) the same phone: restore the backup
  a.R.importText(backup); await a.sleep(100);
  const go = a.$('#sheethost [data-act="save"]'); if (go) { go.click(); await a.sleep(500); }
  const d1 = byDay(a.ln.list());
  ok(Object.values(d1).every((k) => k === 1), `same phone, restored: one notification a day, no doubles (${a.toast()})`, JSON.stringify(d1));
  // (2) a new phone: never asked for notifications
  const f = await cork("2027-01-06T09:00:00", { perm: "prompt", answer: "granted" });
  f.R.importText(backup); await f.sleep(100);
  const go2 = f.$('#sheethost [data-act="save"]'); if (go2) { go2.click(); await f.sleep(600); }
  await f.click('[data-act="tab"][data-t="more"]'); await f.click('[data-act="more:settings"]');
  const on = f.$('[data-act="remon"][data-v="1"]');
  log(`  new phone, restored ("${f.toast()}"): reminder setting ${JSON.stringify(f.R.db.settings.remind)}; Settings shows On ${on && on.getAttribute("aria-pressed")}; handed to the plugin: ${f.ln.list().length}; asked for notifications ${f.ln.asked} times; still "${(await f.ln.checkPermissions()).display}"`);
  ok(f.ln.asked > 0 || !(f.R.db.settings.remind || {}).on, "new phone: Corkbark asks for notifications (or says reminders are off) after a restore with reminders on");
  f.w.close(); a.w.close();
  // Leaflitter, the same (its restore asks, isoapp.js remindRestore)
  const J = JSON.stringify;
  const bin = (name, last, every) => ({ uid: `u-${name}`, summary: name, status: "needs_action", description: J({ id: `bin-${name}`, added: "2024-02-29", last_care: last, count: 20, v: 1, every: { mist: every, protein: 7, calcium: 14, topup: 60 } }) });
  const h = await L.boot({ files: { "fishroom/tanks.json": J([bin("Zebra", "2027-01-03", 3)]), "fishroom/log.json": "[]" }, now: "2027-01-04T10:00:00", ls: { "isopod/remind": "on", "isopod/remindAt": "19:30" } }); await h.tick(1200);
  const doc = h.w.IsoApp.backupDoc();
  const n = await L.boot({ files: { "fishroom/tanks.json": "[]", "fishroom/log.json": "[]" }, now: "2027-01-05T10:00:00", notify: "prompt" }); await n.tick(1000);
  n.lnState.answer = "granted";
  await n.w.IsoApp.restore(J(doc)); await n.tick(200);
  const rgo = n.w.document.getElementById("rgo"); if (rgo) { rgo.click(); await n.tick(2000); }
  log(`\n#### Leaflitter: new phone, restored ("${n.toast()}"): asked ${n.lnState.asked} times; reminders ${n.w.IsoApp.info().reminders}; pending ${n.lf().length}`);
  ok(n.lnState.asked > 0, "Leaflitter asks for notifications on the restore");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
