// test3195 (D9 #7): Restore From A File brings back every log entry and the animal's text as stored: entries dated
// "12/20/2026" or "Dec 21, 2026" are no longer left out as "Damaged", Acquired "Spring 2024" / "10/15/2026" and Hatched
// "2024" are no longer cleared. The app reads the dates (Loki's weight shows on Dec 20) after the restore.
const assert = require("assert");
const S = require("../apps/reptile/www/rstore.js");
const { bootOld, act, sleep } = require("./corkbark-d9-rig.js");
(async () => {
  const T = await bootOld();
  const file = await T.R.db.exportBackup(new Date());
  const info = S.readBackup(file);
  assert.ok(info.ok);
  assert.deepStrictEqual([info.counts.log, info.counts.damaged, info.counts.undated], [11, 0, 0], "every entry back; their dates read");
  const same = (l) => info.lists[l].map((x) => x.description);
  assert.deepStrictEqual(same("animals"), Array.from(T.R.db.lists.animals, (x) => x.description), "animals byte for byte");
  assert.deepStrictEqual(same("log"), Array.from(T.R.db.lists.log, (x) => x.description), "log byte for byte");
  // through the app: wipe, restore, read
  T.R.importText(file); await sleep(30);
  assert.ok(!/Damaged/.test(T.$("#sheethost").textContent));
  T.$('#sheethost [data-act="save"]').click(); await sleep(120);
  assert.strictEqual(T.toast(), "✅ Restored 5 Animals And 11 Log Entries");
  const loki = T.R.model.animals.find((a) => a.name === "Loki");
  assert.strictEqual(loki.acquired, "Spring 2024");
  assert.strictEqual(T.R.model.animals.find((a) => a.name === "Betty").hatched, "2024");
  assert.strictEqual(loki.lastW && loki.lastW.date, "2026-12-20", "12/20/2026 read as Dec 20");
  console.log("test3195 ok: Restore keeps every entry and typed date as stored, and reads the other date shapes");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
