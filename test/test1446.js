// Backups and sync shape (test1446): a backup made with bulbs, a hatch date, Bulb Changed and Brumation entries restores
// them all (same records, same model: Replace By, brumating, history), an older backup without any of it restores and
// works, and the new records keep Home Assistant's todo-item shape (summary + JSON description, app ids, updated / v),
// so the owner's test-only sync carries them as it does every other field. The CSV export still works with them.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot } = require("./reptile-app-rig.js");
(async () => {
  const r = await boot({}, Date.parse("2026-12-24T15:00:00"));
  const { click, fill, toast, R } = r;
  await r.addAnimal("Noodle", { a_species: "Bearded Dragon", a_hatch: "2025-05-01", a_acq: "2025-08-01" });
  assert.strictEqual(toast(), "✅ Added Noodle");
  await click('[data-act="animal"][data-id="noodle"]'); await click('[data-act="atab"][data-t="details"]');
  assert.ok(/Hatch DateMay 1, 2025/.test(r.$("main").textContent));
  await click('[data-act="bulbadd"]'); fill("b_date", "2026-06-01"); await click('[data-act="save"]');
  await click('[data-act="atab"][data-t="overview"]'); await click('[data-act="bulbchg"]');
  await click('[data-act="atab"][data-t="details"]'); await click('[data-act="brumstart"]'); fill("b_start", "2026-12-01"); await click('[data-act="save"]');
  // the records: HA's shape, app ids, stamped
  const rec = JSON.parse(R.db.lists.animals[0].description);
  assert.strictEqual(rec.hatched, "2025-05-01"); assert.strictEqual(rec.bulbs.length, 1); assert.ok(rec.updated > 0 && rec.v >= 1);
  const ents = R.db.lists.log.map((l) => ({ s: l.summary, d: JSON.parse(l.description) })).filter((x) => ["bulb", "brum"].includes(x.d.type));
  assert.strictEqual(ents.length, 2);
  ents.forEach((x) => assert.ok(/^app-/.test(x.d.id) && x.d.animalId === "noodle" && x.d.updated > 0 && x.d.v === 1 && x.d.source === "app" && typeof x.s === "string" && x.s.includes("Noodle"), JSON.stringify(x)));
  assert.ok(/· Noodle · Bulb · T5 HO UVB$/.test(ents[0].s), ents[0].s);
  assert.ok(/· Noodle · Brum · Started$/.test(ents[1].s), ents[1].s);
  assert.ok(/Bulb Changed/.test(R.csvOf("log")) && /Brumation/.test(R.csvOf("log")));
  const before = JSON.stringify(R.model.byId.noodle.bulbList) + JSON.stringify(R.model.byId.noodle.brum);
  // export, wipe, restore
  const text = await R.db.exportBackup(new Date("2026-12-24T15:00:00Z"));
  const r2 = await boot({}, Date.parse("2026-12-24T15:00:00"));
  r2.R.importText(text); await r2.sleep(30);
  await r2.click('[data-act="save"]');
  assert.ok(/^✅ Restored 1 Animal And \d+ Log Entries$/.test(r2.toast()), r2.toast());
  const b2 = r2.R.model.byId.noodle;
  assert.strictEqual(JSON.stringify(b2.bulbList) + JSON.stringify(b2.brum), before, "the same bulbs and brumation after the restore");
  assert.strictEqual(b2.status, "brum"); assert.strictEqual(b2.hatched, "2025-05-01"); assert.strictEqual(b2.bulbList[0].since, "2026-12-24");
  // an older backup (before this change): no bulbs, no hatch date, no new entries
  const old = { format: "reptile-room-backup", version: 1, exported: "2026-12-20T00:00:00Z", settings: {}, photos: {}, lists: {
    animals: [{ uid: "x1", summary: "Old Timer", description: JSON.stringify({ id: "old_timer", species: "Ball Python", feedDays: 10, gear: [{ name: "UVB Bulb", every: 180 }] }) }],
    log: [{ uid: "x2", summary: "2026-12-10 · Old Timer · Fed", description: JSON.stringify({ id: "ha-1", animalId: "old_timer", type: "feed", date: "2026-12-10", sortKey: 1, ts: 1 }) }], freezer: [], supplies: [], deleted: [] } };
  const r3 = await boot({}, Date.parse("2026-12-24T15:00:00"));
  r3.R.importText(JSON.stringify(old)); await r3.sleep(30); await r3.click('[data-act="save"]');
  assert.ok(/Restored 1 Animal/.test(r3.toast()));
  const o = r3.R.model.byId.old_timer;
  assert.deepStrictEqual(JSON.parse(JSON.stringify(o.bulbList)), []); assert.strictEqual(o.brum, null); assert.strictEqual(o.brumPast.length, 0); assert.strictEqual(o.status, "late", "fed Dec 10 every 10 days: late, as before");
  assert.strictEqual(o.gearList.length, 1, "the old Gear item stays until a UVB bulb is added");
  await r3.click('[data-act="animal"][data-id="old_timer"]');
  assert.ok(!/undefined|NaN/.test(r3.$("main").textContent));
  await r3.click('[data-act="atab"][data-t="details"]');
  assert.ok(r3.$('[data-act="bulbadd"]') && r3.$('[data-act="brumstart"]') && r3.$('[data-act="vetopen"]'));
  // the owner-only link carries whole records: its own test (test1200) round-trips the description as it is
  const link = fs.readFileSync(path.join(__dirname, "../apps/reptile/link/rlink.js"), "utf8");
  assert.ok(!/bulbs|brum/.test(link), "the link needs no field list: records go over as they are");
  console.log("test1446 ok: backups round-trip bulbs, hatch date, Bulb Changed and Brumation; older backups restore");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
