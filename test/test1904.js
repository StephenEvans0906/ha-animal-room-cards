// Leaflitter's daily reminder in the backup file (test1904): the backup has {remind: {on, at}}; restoring it on a new phone
// turns the reminder on at the same time and schedules it (notifications asked for; if they're blocked, reminders stay off
// and the toast says so); a backup with the reminder off turns it off; an older backup without it keeps the phone's
// setting; Undo Restore brings the phone's own setting back; odd values are never taken as they are.
const fs = require("fs"), path = require("path");
const B = require("./iso-boot.js");
const { check, done, tick } = B;
const F = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/upgrade/leaflitter-5fb4285.json"), "utf8"));
const LS = (h) => ({ on: h.w.localStorage.getItem("isopod/remind"), at: h.w.localStorage.getItem("isopod/remindAt") });
const restore = async (h, text) => { await h.w.IsoApp.restore(text); await tick(50); const go = h.w.document.getElementById("rgo"); if (go) { go.click(); await tick(700); } return !!go; };
const hours = (h) => [...h.pending.values()].map((n) => new Date(n.schedule.at).getHours());
(async () => {
  // ---- the older phone: reminder on at 8:00 ----
  const h = await B.boot({ files: { ...F.storage.files }, ls: F.storage.localStorage }); await tick(1000);
  const doc = await h.w.IsoApp.backupFile(), text = JSON.stringify(doc);
  check(doc.remind && doc.remind.on === true && doc.remind.at === "08:00", `the backup has the reminder (${JSON.stringify(doc.remind)})`);
  check(JSON.stringify(h.w.IsoApp.backupDoc().remind) === JSON.stringify(doc.remind), "and so does the copy kept for Undo Restore");
  // ---- a new phone: on, at 8:00, scheduled ----
  const a = await B.boot({ files: {} });
  check(LS(a).on === null, "a new phone starts with reminders off");
  await restore(a, text); await tick(1000);
  check(LS(a).on === "on" && LS(a).at === "08:00", `restored on a new phone: on at 8:00 (${JSON.stringify(LS(a))})`);
  check(a.pending.size > 0 && hours(a).every((x) => x === 8), `and scheduled at 8 AM (${a.pending.size})`);
  // Undo Restore: the new phone's own setting (off) is back, nothing scheduled
  a.w.document.getElementById("toastact").click(); await tick(1000);
  check(LS(a).on === null && a.pending.size === 0, `Undo Restore: reminders off again, as the phone had them (${a.pending.size} scheduled)`);
  // ---- a new phone with notifications blocked: off, and the toast says so ----
  const b = await B.boot({ files: {}, notify: "denied" });
  await restore(b, text); await tick(200);
  check(LS(b).on === null && b.pending.size === 0, "notifications blocked: reminders stay off");
  check(/Reminders Off: Allow Notifications/.test(b.toast()) && /^✅ Restored/.test(b.toast()), `and the toast says so ("${b.toast()}")`);
  // ---- an older backup without the field: the phone's setting is kept ----
  const old = JSON.stringify({ ...doc, remind: undefined });
  const c = await B.boot({ files: {}, ls: { "isopod/remind": "on", "isopod/remindAt": "19:00" } }); await tick(1000);
  await restore(c, old); await tick(1000);
  check(LS(c).on === "on" && LS(c).at === "19:00" && hours(c).every((x) => x === 19) && c.pending.size > 0, `an older backup without it: the phone's reminder stays on at 7 PM (${JSON.stringify(LS(c))})`);
  const c2 = await B.boot({ files: {} });
  await restore(c2, old); await tick(500);
  check(LS(c2).on === null, "an older backup without it on a phone with it off: stays off");
  // ---- a backup with it off, over a phone with it on: off, unscheduled; Undo brings it back ----
  const offText = JSON.stringify({ ...doc, remind: { on: false, at: "06:00" } });
  const d = await B.boot({ files: { ...F.storage.files }, ls: F.storage.localStorage }); await tick(1000);
  check(d.pending.size > 0, "a phone with the reminder on");
  await restore(d, offText); await tick(1000);
  check(LS(d).on === null && LS(d).at === "06:00" && d.pending.size === 0, `a backup with it off turns it off (${d.pending.size} scheduled)`);
  d.w.document.getElementById("toastact").click(); await tick(1000);
  check(LS(d).on === "on" && LS(d).at === "08:00" && d.pending.size > 0 && hours(d).every((x) => x === 8), `Undo Restore: on at 8:00 again (${JSON.stringify(LS(d))})`);
  // ---- odd values ----
  const R = (x) => B.boot({ files: {} }).then((p) => p.w.IsoApp.readBackup(JSON.stringify({ ...doc, remind: x })).remind);
  check((await R({ on: "yes", at: "08:00" })) === null, "on that isn't true/false: ignored (the phone's setting is kept)");
  check(JSON.stringify(await R({ on: true, at: "25:99" })) === JSON.stringify({ on: true, at: "09:00" }), "a time that isn't one: 9:00");
  check((await R("on")) === null && (await R(null)) === null, "not an object: ignored");
  done("test1904");
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
