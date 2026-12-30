// Corkbark Import A Spreadsheet in the app (test2146): More → Backup & Restore → Import A Spreadsheet Or Records reads
// another app's log, shows what it found (new animals, counts by kind, the dates, rows skipped and why, the columns read),
// asks M/D or D/M only when the dates can't say, and imports in one go with Undo (old feeds never come out of the freezer);
// the same file again finds nothing new; on Free, new animals past 5 go to Archived Animals with their history; a sensor's
// CSV asks which animal and keeps each day's warmest and coolest reading; a workbook with several sheets can switch sheet.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, animal } = require("./breed-rig.js");
const enc = (s) => new TextEncoder().encode(s);
(async () => {
  const T = await boot(seed({ animals: [animal("Pumpkin", { species: "Ball Python", group: "snake", freezerItem: "sr" }), animal("Ruby", { species: "Leopard Gecko", group: "lizard" })], settings: {} }));
  const { $, $$, click, toast, R } = T;
  const sheet = () => $("#sheethost").textContent;
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:backup"]');
  assert.ok(/Add From A FileAnother app's spreadsheet/.test($("main").textContent));
  assert.ok($('[data-act="addfile"]'));
  const csv = "Animal,Date,Event,Food,Weight (g),Notes\nPumpkin,12/01/2026,Feeding,Small Rat,,\nPumpkin,12/08/2026,Refused,Small Rat,,in blue\nPumpkin,12/15/2026,Weight,,1520,\nAtlas,12/02/2026,Feeding,Medium Rat,,\nNova,12/03/2026,Weigh,,40,\nGus,12/04/2026,Shed,,,\nIvy,12/05/2026,Feeding,Crickets,,\nJoy,12/06/2026,Feeding,Crickets,,\n,12/06/2026,Feeding,,,\n";
  await R.addFileBytes("herp-export.csv", enc(csv)); await sleep(30);
  assert.strictEqual($("#shtitle").textContent, "Import A Spreadsheet");
  let s = sheet();
  assert.ok(/herp-export\.csv📓 Feeds, Sheds And Weights/.test(s), s);
  assert.ok(!/Dates Like/.test(s), "12/15: the order is known");
  assert.ok(/🦎 5 New Animals: Atlas, Nova, Gus, Ivy, Joy/.test(s), s);
  assert.ok(/Free keeps 5 active animals: pick the 3 to keep active/.test(s) && /3 Of 3 Free/.test(s), s);
  assert.ok(/📓 4 Feeds · 2 Weights · 1 Refusal · 1 Shed/.test(s) && /Dec 1, 2026 To Dec 15, 2026/.test(s), s);
  assert.ok(/⚠️ 1 Row Skipped/.test(s) && /Row 10: No Animal Name/.test(s), s);
  assert.ok(/Columns Read: Animal, Date, Event, Food, Weight \(g\), Notes/.test(s));
  assert.strictEqual($('[data-act="save"]').textContent, "📥 Import 13");
  await click('[data-act="save"]'); await sleep(40);
  assert.strictEqual(toast(), "✅ Imported 5 Animals And 8 Entries (2 In Archived Animals)");
  const m = R.model;
  assert.strictEqual(m.active.map((a) => a.name).sort().join(), "Atlas,Gus,Nova,Pumpkin,Ruby");
  assert.strictEqual(m.archived.map((a) => a.name).sort().join(), "Ivy,Joy");
  const logs = R.db.lists.log.map((x) => JSON.parse(x.description));
  assert.ok(logs.every((d) => d.source === "import" && d.importKey && !d.freezerItem), "imported, never from the freezer");
  assert.strictEqual(m.byId.pumpkin.lastW.g, 1520);
  assert.strictEqual(m.byId.pumpkin.lastFeed.d.date, "2026-12-01");
  // Undo: every animal and entry out again
  await click("#toastact"); await sleep(30);
  assert.strictEqual(toast(), "↩️ Undone");
  assert.deepStrictEqual([R.model.animals.length, R.db.lists.log.length], [2, 0]);
  // imported again (Pro now: every animal active), then the same file finds nothing new
  R.db.settings.pro = true;
  await R.addFileBytes("herp-export.csv", enc(csv)); await sleep(30);
  assert.ok(!/Archived Animals/.test(sheet()));
  await click('[data-act="save"]'); await sleep(40);
  assert.strictEqual(toast(), "✅ Imported 5 Animals And 8 Entries");
  await R.addFileBytes("herp-export.csv", enc(csv)); await sleep(30);
  assert.ok(/↩️ 8 Rows Already On This Phone \(Skipped\)/.test(sheet()), sheet());
  assert.strictEqual($('[data-act="save"]').textContent, "Nothing New");
  await click('[data-act="save"]'); await sleep(20);
  assert.strictEqual(toast(), "Nothing New: Everything In The File Is Already Here");
  assert.ok(!$(".overlay"));
  // ---- dates that can't tell: asked, and the choice re-reads the file
  await R.addFileBytes("tort.csv", enc("Name,Date,Weight (lb)\nRuby,3/4/2026,0.1\n")); await sleep(30);
  assert.ok(/Dates Like 3\/4\/2026 Mean/.test(sheet()) && /Mar 4, 2026/.test(sheet()));
  await click('[data-act="imorder"][data-v="dmy"]');
  assert.ok(/Apr 3, 2026/.test(sheet()));
  assert.strictEqual($('[data-act="imorder"][data-v="dmy"]').getAttribute("aria-pressed"), "true");
  await click('[data-act="close"]');
  // ---- a sensor's CSV: which animal, each day's warmest and coolest
  const rows = ["Timestamp,Temperature_Fahrenheit,Relative_Humidity"];
  for (let h = 0; h < 24; h++) rows.push(`2026-12-20 ${String(h).padStart(2, "0")}:00,${70 + (h > 12 ? 24 - h : h)},${50 + h}`);
  await R.addFileBytes("govee.csv", enc(rows.join("\n"))); await sleep(30);
  s = sheet();
  assert.ok(/🌡️ Temperature And Humidity Readings/.test(s) && /24 Readings In The File: Each Day's Warmest And Coolest Are Kept/.test(s) && /📓 2 Readings/.test(s), s);
  assert.strictEqual($("#im_animal").value, "pumpkin");
  const sel = $("#im_animal"); sel.value = "ruby"; sel.dispatchEvent(new T.w.Event("change", { bubbles: true })); await sleep(20);
  assert.strictEqual($("#im_animal").value, "ruby");
  await click('[data-act="save"]'); await sleep(30);
  assert.strictEqual(toast(), "✅ Imported 2 Entries");
  const rd = R.db.lists.log.map((x) => JSON.parse(x.description)).filter((d) => d.type === "reading");
  assert.strictEqual(JSON.stringify(rd.map((d) => [d.animalId, d.tempF, d.rh, d.night]).sort()), JSON.stringify([["ruby", 70, 50, true], ["ruby", 82, 62, false]]));
  // ---- not a usable file: said
  await R.addFileBytes("x.csv", enc("Color,Song\nred,abc\n")); await sleep(20);
  assert.ok(/⚠️ Couldn't Find Animal Names, Dates Or Readings/.test(sheet()));
  assert.ok(!$('[data-act="save"]'), "nothing to import: only Close");
  await click('[data-act="close"]');
  await R.addFileBytes("x.csv", enc("")); await sleep(20);
  assert.strictEqual(toast(), "⚠️ That File Is Empty");
  console.log("test2146 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
