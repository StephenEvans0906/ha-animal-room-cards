// test2603 (Duet campaign 3, D4 #8, #1; changed for D9 #7): Corkbark Restore From A File with a log entry whose date
// can't be read ("2026-13-45", "not a date") restores everything (it used to fail whole: "Not Saved: Invalid time value").
// Since D9 (Stephen, 26 Dec 2026: nothing typed is thrown away) the entry is kept as stored and shows as No Date, the
// sheet says so, and an animal's Hatched / Acquired text comes back as typed.
const assert = require("assert");
const S = require("../apps/reptile/www/rstore.js");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, ANIMALS, entry } = require("./breed-rig.js");
(async () => {
  // ---- readBackup alone ----
  const it = (id, d, summary = id) => ({ uid: "u-" + id, summary, status: "needs_action", description: JSON.stringify({ id, updated: 1, v: 1, ...d }) });
  const file = (log, animals = [it("rex", { name: "Rex", acquired: "2025-01-01" }, "Rex")]) => JSON.stringify({ format: S.FORMAT, version: 1, exported: "2026-12-24T15:00:00Z", lists: { animals, log, freezer: [] }, settings: {} });
  let info = S.readBackup(file([it("e1", { type: "feed", date: "2026-12-01", animalId: "rex" }), it("e2", { type: "feed", date: "2026-13-45", animalId: "rex" }), it("e3", { type: "shed", date: "not a date", animalId: "rex" }), it("e4", { type: "feed", date: "2026-02-30", animalId: "rex" })]));
  assert.ok(info.ok, info.error);
  assert.deepStrictEqual([info.counts.log, info.counts.damaged, info.counts.undated], [4, 0, 3]);
  info = S.readBackup(file([], [it("rex", { name: "Rex", hatched: "someday", acquired: "2025-02-31" }, "Rex")]));
  assert.deepStrictEqual([info.counts.animals, info.counts.damaged], [1, 0]);
  assert.deepStrictEqual([JSON.parse(info.lists.animals[0].description).hatched, JSON.parse(info.lists.animals[0].description).acquired], ["someday", "2025-02-31"]);

  // ---- in the app ----
  const T = await boot(seed({ animals: ANIMALS(), settings: { pro: true } }));
  const { $, click, toast, R } = T;
  const backup = JSON.parse(await R.db.exportBackup(new Date()));
  const rexId = JSON.parse(backup.lists.animals[0].description).id;
  backup.lists.log.push(entry("bad", { id: "app-bad", type: "feed", date: "2026-13-45", animalId: rexId }));
  backup.lists.log.push(entry("ok", { id: "app-ok", type: "feed", date: "2026-12-20", animalId: rexId, prey: "Mouse" }));
  R.importText(JSON.stringify(backup)); await sleep(20);
  assert.strictEqual($("#shtitle").textContent, "Restore This Backup?");
  assert.ok(/1 Entry Has A Date That Can't Be Read: Kept As Typed, Shown As No Date/.test($("#sheethost").textContent), $("#sheethost").textContent);
  await click('[data-act="save"]'); await sleep(80);
  assert.ok(/^✅ Restored \d+ Animals And \d+ Log Entr(y|ies)$/.test(toast()), toast());
  const logs = R.db.lists.log.map((x) => JSON.parse(x.description));
  assert.ok(logs.some((d) => d.id === "app-ok") && logs.some((d) => d.id === "app-bad" && d.date === "2026-13-45"), "both kept, the odd date as stored");
  await click('[data-act="tab"][data-t="animals"]');
  assert.ok($("main").textContent.length > 50, "the animals page draws");
  console.log("test2603 ok: a log entry with a date that can't be read is kept by a restore, the rest comes back");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
