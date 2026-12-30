// corkpro 1, Corkbark: the weekly Automatic Backup (free; apps/shared/autobackup.js, Siphon's rules). A copy of the animals
// and log is kept once a week (no photos, no sample animals), the one before it stays as the older copy, a copy isn't
// made again within the week, an empty phone makes none, a phone whose animals all went while the copy had some keeps
// the copy, and Backup & Restore shows both with Restore (through Restore This Backup?, with Undo Restore) and Share.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const DAY = 86400000;
(async () => {
  const t0 = Date.parse("2026-12-20T10:00:00");
  const h = await boot({}, t0);
  const ls = h.w.localStorage, get = (n) => ls.getItem("reptileroom/" + n);
  // an empty phone makes no copy
  assert.strictEqual(await h.w.__autoBackup(), false, "nothing to back up yet");
  assert.ok(!get("auto-backup.json"), "no copy on an empty phone");
  await h.addAnimal("Noodle"); await sleep(30);
  assert.strictEqual(await h.w.__autoBackup(), true, "the first copy is made");
  const a1 = JSON.parse(get("auto-backup.json"));
  assert.strictEqual(a1.format, "reptile-room-backup"); assert.strictEqual(a1.lists.animals.length, 1); assert.ok(!a1.photos && !a1.photoTimeline, "no photos");
  assert.strictEqual(get("auto-backup.json.new"), get("auto-backup.json"), ".new written first, the same");
  // within the week: no new copy
  await h.addAnimal("Pebble"); await sleep(30);
  h.setNow(t0 + 3 * DAY);
  assert.strictEqual(await h.w.__autoBackup(), false, "not again within a week");
  // a week on: a new copy, the first kept as the older one
  h.setNow(t0 + 8 * DAY);
  assert.strictEqual(await h.w.__autoBackup(), true, "a week later");
  assert.strictEqual(JSON.parse(get("auto-backup.json")).lists.animals.length, 2);
  assert.strictEqual(JSON.parse(get("auto-backup.prev.json")).lists.animals.length, 1, "the older copy");
  // Backup & Restore shows both
  await h.click('[data-act="tab"][data-t="more"]'); await h.click('[data-act="more:backup"]'); await sleep(60);
  const card = h.$("#autocard"); assert.ok(card, "Automatic Backup card");
  assert.ok(/Automatic Backup: \w{3}, Dec 28 · \d+:\d\d [AP]M · No Photos · Older: \w{3}, Dec 20/.test(h.$("#auto_info").textContent), h.$("#auto_info").textContent);
  const labels = [...card.querySelectorAll("button")].map((b) => b.textContent.trim());
  assert.deepStrictEqual(labels, ["↩️ Restore Automatic Backup", "↩️ Restore Older Automatic Backup", "📤 Share Automatic Backup"]);
  // Share
  await h.click('[data-act="autoshare"]'); await sleep(30);
  assert.ok(/Saved corkbark-auto-backup-2026-12-28\.json/.test(h.toast()), h.toast());
  // Restore Older: the restore sheet, then Undo Restore brings back both animals
  await h.click('[data-act="autorestore"][data-v="older"]'); await sleep(60);
  assert.ok(/Restore This Backup\?/.test(h.$(".sheet").textContent) && /automatic backup from/.test(h.$(".sheet").textContent), "the restore sheet says which copy");
  await h.click('.sheet [data-act="save"]'); await sleep(120);
  assert.ok(/Restored 1 Animal/.test(h.toast()), h.toast());
  assert.strictEqual(h.R.db.lists.animals.length, 1);
  // every animal gone while the copy had some: the copy is kept
  h.R.db.lists.animals = []; h.R.db.lists.log = [{ uid: "x", summary: "x", status: "needs_action", description: "{}" }];
  h.setNow(t0 + 20 * DAY);
  assert.strictEqual(await h.w.__autoBackup(), false, "no copy over a good one when every animal is gone");
  assert.strictEqual(JSON.parse(get("auto-backup.json")).lists.animals.length, 2, "kept");
  const src = require("fs").readFileSync(require("path").join(__dirname, "../apps/shared/autobackup.js"), "utf8");
  assert.ok(!/Home Assistant|\bowner\b/i.test(src), "no Home Assistant / owner words");
  console.log("test5760 ok: weekly Automatic Backup in Corkbark");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
