// Siphon backups (test6401, Duet E1 #2): Phone Reminders come back on a new phone. The Full Backup, the weekly Automatic
// Backup and Cloud Backup (all from ARC.fishBackupExtra) carry `remind` (on, the time, Pro's reminder settings), and
// Restore puts them back, as Corkbark's settings.remind and Leaflitter's remind do. A backup without them (an older build,
// or a phone that never set them) leaves the new phone's own as they are.
const assert = require("assert");
const A = require("./ds-app.js");
const G = require("./ds-gen.js");
const J = JSON.stringify;
(async () => {
  const lists = G.dataSet(31, 1);
  const old = await A.boot({ lists });
  await A.tick(200);
  old.w.localStorage.setItem("fishroom/pref.reminders", J({ on: true, time: "07:30" }));
  old.w.localStorage.setItem("fishroom/pref.remopts", J({ kinds: { feed: false }, quiet: [6] }));
  const ext = JSON.parse(J(old.w.ARC.fishBackupExtra()));
  assert.deepStrictEqual(ext.remind, { on: true, time: "07:30", opts: { kinds: { feed: false }, quiet: [6] } }, J(ext));
  const bk = old.card()._exportData("backup");
  const doc = JSON.parse(bk.text);
  assert.deepStrictEqual(doc.remind, ext.remind, "the Full Backup holds them");
  // a new phone: reminders off, the defaults
  const neu = await A.boot({});
  await A.tick(200);
  assert.strictEqual(neu.w.localStorage.getItem("fishroom/pref.reminders"), null);
  const r = await neu.restore(bk.text);
  assert.ok(r.previewed, J(r));
  const rem = JSON.parse(neu.w.localStorage.getItem("fishroom/pref.reminders"));
  assert.strictEqual(rem.on, true); assert.strictEqual(rem.time, "07:30");
  assert.deepStrictEqual(JSON.parse(neu.w.localStorage.getItem("fishroom/pref.remopts")), { kinds: { feed: false }, quiet: [6] });
  // the new phone's own backup carries them on
  assert.deepStrictEqual(JSON.parse(J(neu.w.ARC.fishBackupExtra().remind)), ext.remind);
  // a backup without them: the phone's own stay
  const keep = await A.boot({});
  await A.tick(200);
  keep.w.localStorage.setItem("fishroom/pref.reminders", J({ on: true, time: "18:00" }));
  const plain = { ...doc }; delete plain.remind;
  await keep.restore(J(plain));
  assert.strictEqual(JSON.parse(keep.w.localStorage.getItem("fishroom/pref.reminders")).time, "18:00", "kept");
  // junk in a backup is cleaned: a bad time keeps the phone's, unknown kinds and quiet days are dropped
  const junk = await A.boot({});
  await A.tick(200);
  await junk.restore(J({ ...doc, remind: { on: true, time: "25:99", opts: { kinds: { feed: false, zzz: false }, quiet: [9, 2, "x"], single: true } } }));
  const jr = JSON.parse(junk.w.localStorage.getItem("fishroom/pref.reminders"));
  assert.ok(jr.on && jr.time === "09:00", J(jr));
  assert.deepStrictEqual(JSON.parse(junk.w.localStorage.getItem("fishroom/pref.remopts")), { kinds: { feed: false }, quiet: [2], single: true });
  // a phone that never set them makes a backup without `remind`
  const none = await A.boot({ lists });
  await A.tick(200);
  assert.ok(!("remind" in (none.w.ARC.fishBackupExtra() || {})));
  console.log("test6401 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
