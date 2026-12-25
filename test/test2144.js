// Corkbark Hand Over Records (test2144): on the seller's phone Share → Hand Over Records makes one file with the animal,
// its feeds, sheds and weights and its photo (no money, no buyer); on the buyer's phone (a second app) Backup & Restore →
// Import A Spreadsheet Or Records (or Restore From A File) opens "Add Luna?" instead of a restore, and adds the animal with
// every entry and the photo, its parents by name (Undo takes it out); the same file again says so; a second Luna is added
// as "Luna 2"; on a full Free phone it goes to Archived Animals with its history.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, animal, entry } = require("./breed-rig.js");
const PHOTO = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDA==";
(async () => {
  // ---- the seller
  const luna = animal("Luna", { species: "Ball Python", morph: "Pastel Clown", sex: "Female", group: "snake", hatched: "2025-06-01", dam: "mama", sire: "papa", price: 900, enclosure: "Rack 3" });
  const log = [entry("feed", { id: "app-1", animalId: "luna", type: "feed", date: "2026-12-01", prey: "Small Rat", freezerItem: "sr" }), entry("w", { id: "app-2", animalId: "luna", type: "weight", date: "2026-11-15", grams: 812 }), entry("s", { id: "app-3", animalId: "luna", type: "shed", date: "2026-11-20", quality: "clean" }), entry("m", { id: "app-4", animalId: "luna", type: "expense", date: "2026-10-01", price: 40, what: "Vet" }), entry("o", { id: "app-5", animalId: "mama", type: "feed", date: "2026-12-01" })];
  const A = await boot(seed({ animals: [luna, animal("Mama", { sex: "Female" }), animal("Papa", { sex: "Male" })], log, settings: { pro: true } }));
  A.R.photos.luna = PHOTO;
  await A.click('[data-act="animal"][data-id="luna"]'); await A.click('[data-act="sharea"]'); await A.click('[data-act="handover"]'); await sleep(40);
  assert.strictEqual(A.toast(), "✅ Records File Saved");
  const file = A.w.__lastDownload;
  assert.strictEqual(file.name, "corkbark-records-luna-2026-12-24.json");
  const raw = JSON.parse(file.text);
  assert.deepStrictEqual([raw.format, raw.animal.name, raw.animal.damName, raw.animal.sireName, raw.animal.price, raw.animal.enclosure, raw.log.length, raw.photo], ["corkbark-handover", "Luna", "Mama", "Papa", undefined, undefined, 3, PHOTO]);
  assert.ok(!/Vet|"price"/.test(JSON.stringify(raw.log)), "no money in it");
  // ---- the buyer (Free, two animals already)
  const B = await boot(seed({ animals: [animal("Rex", { sex: "Male", group: "snake" }), animal("Ruby", { group: "lizard" })], settings: {} }));
  const open = async (text) => { await B.click('[data-act="tab"][data-t="more"]'); await B.click('[data-act="more:backup"]'); await B.R.addFileBytes(file.name, new TextEncoder().encode(text)); await sleep(30); };
  await open(file.text);
  assert.strictEqual(B.$("#shtitle").textContent, "Add Luna?");
  const sh = B.$("#sheethost").textContent;
  assert.ok(/Ball Python · Pastel Clown · Female · Hatched Jun 1, 2025/.test(sh) && /3 Entries: 1 Weight · 1 Shed · 1 Feed/.test(sh) && /Parents: Mama × Papa/.test(sh), sh);
  assert.ok(B.$(".hoimg img"), "the photo, whole");
  await B.click('[data-act="save"]'); await sleep(40);
  assert.strictEqual(B.toast(), "✅ Added Luna With 3 Entries");
  const lunaB = B.R.model.animals.find((a) => a.name === "Luna");
  assert.strictEqual(JSON.stringify([lunaB.species, lunaB.morph, lunaB.hatched, lunaB.acquired, lunaB.source, lunaB.archived, lunaB.damName, lunaB.sireName]), JSON.stringify(["Ball Python", "Pastel Clown", "2025-06-01", "2026-12-24", "Hand-Over Records", false, "Mama", "Papa"]));
  assert.strictEqual(JSON.stringify(lunaB.logs.map((l) => [l.d.type, l.d.date]).sort()), JSON.stringify([["feed", "2026-12-01"], ["shed", "2026-11-20"], ["weight", "2026-11-15"]]));
  assert.ok(lunaB.logs.every((l) => !l.d.freezerItem && l.d.importKey), "no freezer pull; marked so it's never added twice");
  assert.strictEqual(lunaB.lastW.g, 812);
  assert.strictEqual(B.R.photos[lunaB.id], PHOTO);
  B.R.ui.animal = lunaB.id; B.R.ui.atab = "details"; B.R.render();
  assert.ok(/FamilyMotherMamaFatherPapa/.test(B.$("main").textContent), "parents by name");
  // the same file again: said, and a second tap adds a copy only on purpose
  await open(file.text);
  assert.ok(/These records were already added/.test(B.$("#sheethost").textContent));
  assert.strictEqual(B.$("#shtitle").textContent, "Add Luna 2?");
  await B.click('[data-act="close"]');
  // Restore From A File with a hand-over: the same Add sheet, never a restore
  B.R.importText(file.text); await sleep(20);
  assert.ok(/^Add Luna 2\?/.test(B.$("#shtitle").textContent));
  await B.click('[data-act="close"]');
  // ---- Free with 5 active animals: added to Archived Animals
  const C = await boot(seed({ animals: [1, 2, 3, 4, 5].map((i) => animal(`A${i}`, {})), settings: {} }));
  await C.click('[data-act="tab"][data-t="more"]'); await C.click('[data-act="more:backup"]');
  await C.R.addFileBytes(file.name, new TextEncoder().encode(file.text)); await sleep(30);
  assert.ok(/Free keeps 5 active animals: Luna is added to Archived Animals/.test(C.$("#sheethost").textContent));
  await C.click('[data-act="save"]'); await sleep(30);
  assert.strictEqual(C.toast(), "✅ Added Luna With 3 Entries (In Archived Animals)");
  assert.strictEqual(C.R.model.animals.find((a) => a.name === "Luna").archived, true);
  // Undo takes it all out
  await C.click("#toastact"); await sleep(30);
  assert.ok(!C.R.model.animals.some((a) => a.name === "Luna") && C.R.db.lists.log.length === 0);
  // a damaged file, a backup and something else
  await C.R.addFileBytes("x.json", new TextEncoder().encode(file.text.slice(0, 100))); await sleep(20);
  assert.strictEqual(C.toast(), "⚠️ This Hand-Over File Is Damaged Or Cut Off: Nothing Was Changed");
  await C.R.addFileBytes("b.json", new TextEncoder().encode(await C.R.db.exportBackup(new Date()))); await sleep(20);
  assert.strictEqual(C.toast(), "That's A Backup File: Use Restore From A File Below");
  await C.R.addFileBytes("o.json", new TextEncoder().encode('{"hello":1}')); await sleep(20);
  assert.strictEqual(C.toast(), "⚠️ That File Isn't A Spreadsheet Or Hand-Over Records");
  console.log("test2144 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
