// Corkbark breeding: backups (test1434). A backup carries every breeding record (pairings, clutches, births, candlings,
// losses, hatches, hatchlings with their parents) in the lists it always had, so a restore on another phone shows the
// same Breeding screen, clutch page and countdown; no new list, no new format version. An older backup (no supplies or
// deleted list, only Paired with a typed name and a Clutch Laid with an egg count, as Corkbark logged them before)
// restores and shows on the Breeding screen; its clutch opens in the new form. The Log spreadsheet and Search have them.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, entry, ANIMALS, animal } = require("./breed-rig.js");
const S = require("../apps/reptile/www/rstore.js");
const J = JSON.stringify;
const CL = "app-1766100000000", BI = "app-1766200000000";
const log = [
  entry("pair", { id: "app-1", animalId: "pumpkin", type: "pair", date: "2026-09-01", mateId: "rex", what: "Rex" }),
  entry("lock", { id: "app-2", animalId: "pumpkin", type: "lock", date: "2026-09-04", mateId: "rex", what: "Rex" }),
  entry("clutch", { id: CL, animalId: "pumpkin", type: "clutch", date: "2026-11-20", count: 7, slugs: 1, mateId: "rex", what: "Rex", incName: "Hova-Bator", incF: 89, incRh: 90, method: "Perlite", expect: "2027-01-15", note: "Big clutch" }),
  entry("candle", { id: "app-3", animalId: "pumpkin", type: "candle", date: "2026-11-27", clutchId: CL, good: 5, slugs: 2 }),
  entry("loss", { id: "app-4", animalId: "pumpkin", type: "eggloss", date: "2026-12-01", clutchId: CL, count: 1 }),
  entry("hatch", { id: "app-5", animalId: "pumpkin", type: "hatch", date: "2026-12-22", clutchId: CL, count: 2 }),
  entry("gravid", { id: "app-6", animalId: "ruby", type: "gravid", date: "2026-12-15" }),
  entry("birth", { id: BI, animalId: "bo", type: "birth", date: "2026-08-02", count: 9, still: 1, what: "Big Al" }),
];
const animals = ANIMALS().concat([animal("Bo", { species: "Boa Constrictor", sex: "Female", group: "snake" }), animal("Hatchling #1", { species: "Ball Python", clutchId: CL, dam: "pumpkin", sire: "rex", hatched: "2026-12-22", acquired: "2026-12-22", stage: "baby", hatchNo: 1 })]);
(async () => {
  // ---- phone A: export
  const A = await boot(seed({ animals, log }));
  await A.click('[data-act="tab"][data-t="more"]'); await A.click('[data-act="more:breeding"]');
  const screenA = A.$("main").textContent;
  assert.ok(/Incubating \(1\)/.test(screenA) && /Gravid \(1\)/.test(screenA) && /Hatchlings Waiting/.test(screenA) && /This Season \(2026\)/.test(screenA), screenA);
  const text = await A.R.db.exportBackup(new Date(Date.parse("2026-12-24T15:00:00")));
  const b = JSON.parse(text);
  assert.strictEqual(b.format, "reptile-room-backup"); assert.strictEqual(b.version, 1, "the same format version: older apps still read it");
  assert.deepStrictEqual(Object.keys(b.lists).sort(), [...S.LISTS].sort(), "no new list");
  const types = b.lists.log.map((x) => JSON.parse(x.description).type).sort();
  assert.deepStrictEqual(types, ["birth", "candle", "clutch", "eggloss", "gravid", "hatch", "lock", "pair"]);
  const kid = JSON.parse(b.lists.animals.find((x) => x.summary === "Hatchling #1").description);
  assert.deepStrictEqual([kid.clutchId, kid.dam, kid.sire, kid.hatched], [CL, "pumpkin", "rex", "2026-12-22"]);
  // ---- phone B (empty): restore, same Breeding screen and clutch page
  const B = await boot({});
  B.R.importText(text); await sleep(30);
  assert.strictEqual(B.$("#shtitle").textContent, "Restore This Backup?");
  await B.click('[data-act="save"]');
  assert.strictEqual(B.toast(), "✅ Restored 5 Animals And 8 Log Entries");
  const strip = (lists) => J(Object.fromEntries(Object.entries(lists).filter(([k]) => k !== "deleted").map(([k, v]) => [k, v.map((x) => ({ summary: x.summary, description: x.description }))])));
  assert.strictEqual(strip(B.R.db.lists), strip(A.R.db.lists), "every record restored as it was");
  await B.click('[data-act="tab"][data-t="more"]'); await B.click('[data-act="more:breeding"]');
  assert.strictEqual(B.$("main").textContent, screenA, "the same Breeding screen");
  const open = async (T) => { await T.click(T.$$(".trow").find((r) => /🥚 Pumpkin × Rex/.test(r.textContent)).querySelector('[data-act="brclutch"]')); return T.$("main").textContent; };
  const pa = await open(A), pb = await open(B);
  assert.strictEqual(pb, pa, "the same clutch page");
  assert.ok(/Hatch Expected In 22 Days/.test(pb) && /Hova-Bator · 89°F · 90% Humidity/.test(pb) && /Good5/.test(pb) && /Lost1/.test(pb) && /Hatched2/.test(pb) && /Still Incubating2 Eggs/.test(pb) && /NoteBig clutch/.test(pb), pb);
  // ---- an older backup: no supplies / deleted lists, a Paired with only a name, a Clutch Laid with only an egg count
  const it = (summary, d) => ({ uid: "old-" + summary.length + Math.random().toString(36).slice(2, 6), summary, status: "needs_action", description: J(d) });
  const old = { format: "reptile-room-backup", version: 1, exported: "2026-12-01T00:00:00.000Z", settings: { feedDay: 6 }, photos: {}, lists: {
    animals: [it("Noodle", { id: "noodle", species: "Ball Python", sex: "Female", feedDays: 7 }), it("Bob", { id: "bob", species: "Ball Python", sex: "Male" })],
    log: [it("2026-10-01 · Noodle · Paired · Bob", { id: "app-10", animalId: "noodle", type: "pair", what: "Bob", date: "2026-10-01", sortKey: Date.parse("2026-10-01T12:00:00Z"), ts: 1 }), it("2026-11-30 · Noodle · Clutch Laid · 5", { id: "app-11", animalId: "noodle", type: "clutch", count: 5, date: "2026-11-30", sortKey: Date.parse("2026-11-30T12:00:00Z"), ts: 2 })],
    freezer: [] } };
  const info = S.readBackup(J(old));
  assert.ok(info.ok, info.error); assert.deepStrictEqual([info.lists.supplies.length, info.lists.deleted.length], [0, 0]);
  const C = await boot({});
  C.R.importText(J(old)); await sleep(30); await C.click('[data-act="save"]');
  assert.strictEqual(C.toast(), "✅ Restored 2 Animals And 2 Log Entries");
  await C.click('[data-act="tab"][data-t="more"]'); await C.click('[data-act="more:breeding"]');
  const sc = C.$("main").textContent;
  assert.ok(/Incubating \(1\)🥚 Noodle × Bob · 5 EggsIncubating: Day 25 · Laid Nov 30/.test(sc), sc);
  assert.ok(!/Current Pairings/.test(sc), "the pairing ended with the clutch");
  await C.click(C.$$(".trow").find((r) => /Noodle × Bob/.test(r.textContent)).querySelector('[data-act="brclutch"]'));
  const pc = C.$("main").textContent;
  assert.ok(/FatherBob/.test(pc) && /Eggs Laid5/.test(pc) && /Good5/.test(pc) && /Slugs \/ Infertile0/.test(pc) && /Typical Range Unknown/.test(pc), pc);
  await C.click('.appbar [data-act="bredit"]');
  assert.strictEqual(C.$("#shtitle").textContent, "Edit Clutch"); assert.strictEqual(C.$("#b_count").value, "5");
  assert.strictEqual(C.$("#b_sire").value, "bob", "the old typed name matches Bob");
  C.fill("b_expect", "2027-01-28"); await C.click('[data-act="save"]');
  assert.strictEqual(C.toast(), "✅ Saved: Noodle's Clutch · 5 Eggs");
  const oc = JSON.parse(C.R.db.lists.log.find((x) => JSON.parse(x.description).id === "app-11").description);
  // (R6: the Father box was left as shown, so nothing is written for it; the clutch still reads Bob from the pairing)
  assert.deepStrictEqual([oc.expect, oc.count, oc.mateId, oc.what, oc.v], ["2027-01-28", 5, undefined, undefined, 2]);
  assert.ok(/Noodle × Bob/.test(C.$("main").textContent + C.$(".muted").textContent), "still Bob's clutch");
  assert.strictEqual(C.$(".status").textContent, "Hatch Expected In 35 Days");
  // ---- the Log spreadsheet and Search
  const csv = A.R.csvOf("log");
  assert.ok(csv.includes("Clutch Laid,7 Eggs · 1 Slug · Father Rex · Hova-Bator 89°F 90% · Perlite") && csv.includes("Candled,5 Good · 2 Slugs") && csv.includes("Egg Loss,1 Egg Lost") && csv.includes("Live Birth,9 Born Alive · 1 Stillborn · Father Big Al") && csv.includes("Lock Observed,With Rex"), csv);
  const sr = A.R.searchResults("perlite");
  assert.deepStrictEqual([...sr.logs].map((l) => l.d.type), ["clutch"], "Search finds the clutch by its method");
  assert.deepStrictEqual([...A.R.searchResults("lock observed").logs].map((l) => l.d.type), ["lock"]);
  console.log("test1434 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
