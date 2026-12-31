// Corkbark Import A Spreadsheet, the pure part (test2142, apps/reptile/www/rimport.js with Siphon's file reader
// app/www/importer.js): what the columns are, the three kinds of file (animals, a log, a sensor's readings), units (oz,
// lb, kg, °C), M/D vs D/M dates, "Fed: Yes / No" columns, rows already on the phone (an earlier import or logged by hand)
// skipped, dates in the future and rows with nothing in them said, and a sensor's minute readings thinned to each day's
// warmest and coolest. Also Hand-Over Records: the file leaves out money and the seller's details, reads back, a second
// animal of the same name is renamed, and the same file twice adds nothing new.
const assert = require("assert");
const X = require("../app/www/importer.js");
const I = require("../apps/reptile/www/rimport.js");
const M = require("../apps/reptile/www/rmodel.js");
const J = JSON.stringify;
const it = (summary, d) => ({ uid: "u-" + summary + Math.random(), summary, description: J(d) });
const existing = { animals: [it("Pumpkin", { id: "pumpkin", name: "Pumpkin", species: "Ball Python" })], log: [it("x", { id: "e1", animalId: "pumpkin", type: "shed", date: "2026-12-10" }), it("y", { id: "e2", animalId: "pumpkin", type: "weight", date: "2026-11-01", grams: 1500 })] };
const read = async (text, name = "f.csv") => { const f = await X.readFile({ name, text }); assert.ok(f.ok, J(f)); return f.sheets[0]; };
const ctx = (o = {}) => ({ X, M, existing, today: "2026-12-25", ...o });
(async () => {
  // ---- headings
  assert.deepStrictEqual(["Name", "Animal Name", "DOB", "Hatch Date", "Weight (oz)", "Food Item", "Temperature_Celsius(°C)", "Relative_Humidity(%)", "Timestamp for sample frequency every 1 min", "Gender", "Genetics", "Feeding Date", "Colour", "Favorite Song"].map(I.heading),
    ["name", "name", "hatched", "hatched", "weight", "prey", "temp", "rh", "date", "sex", "morph", "date", "morph", null]);
  assert.deepStrictEqual(["Fed", "Ate", "Feeding", "Refused", "Shed", "In Blue", "Pooped", "Weighed", "Took a rat pup", "Vet visit"].map(I.eventOf), ["feed", "feed", "feed", "refuse", "shed", "blue", "waste", "weight", "other", "vet"]);
  // ---- a log from another app (US dates)
  let an = I.analyze(await read("Animal,Date,Event,Food,Weight (g),Notes\nPumpkin,12/01/2026,Feeding,small rat,,\nPumpkin,12/08/2026,Refused,Small Rat,,in blue\nZed,12/13/2026,Weigh,,85,\nPumpkin,12/10/2026,Shed,,,\nPumpkin,11/01/2026,Weight,,1500,\nPumpkin,12/12/2026,Weight,,1520,\nPumpkin,01/05/2027,Feeding,Small Rat,,\n,12/12/2026,Feeding,,,\nPumpkin,,Feeding,,,\nPumpkin,12/14/2026,,,,\n"), X);
  assert.deepStrictEqual([an.ok, an.kind, an.order, an.askOrder], [true, "log", "mdy", false], "12/13: US dates, not asked");
  let p = I.plan(an, ctx());
  assert.deepStrictEqual(p.animals.map((a) => a.name), ["Zed"]);
  assert.deepStrictEqual(p.entries.map((e) => [e.animal, e.type, e.date, e.prey || e.grams || "", e.note || ""]), [["Pumpkin", "feed", "2026-12-01", "Small Rat", ""], ["Pumpkin", "refuse", "2026-12-08", "Small Rat", "in blue"], ["Zed", "weight", "2026-12-13", 85, ""], ["Pumpkin", "weight", "2026-12-12", 1520, ""]]);
  assert.strictEqual(p.dupes, 2, "the shed and the 1500 g weight are already on the phone");
  assert.deepStrictEqual(p.bad, ["Row 8: Date Not Read", "Row 9: No Animal Name", "Row 10: No Date", "Row 11: Nothing To Log"], "the future date, no name, no date, an empty row");
  assert.strictEqual(I.countsLine(p.counts), "2 Weights · 1 Feed · 1 Refusal");
  assert.deepStrictEqual([p.since, p.until], ["2026-12-01", "2026-12-13"]);
  // the same file again after importing it: every row already in (importKey)
  const after = { animals: existing.animals.concat([it("Zed", { id: "zed", name: "Zed" })]), log: existing.log.concat(p.entries.map((e) => it("i", { id: "i" + e.row, animalId: e.animal === "Zed" ? "zed" : "pumpkin", type: e.type, date: e.date, importKey: e.importKey }))) };
  const p2 = I.plan(an, ctx({ existing: after }));
  assert.deepStrictEqual([p2.entries.length, p2.animals.length, p2.dupes], [0, 0, 6]);
  // ---- day-first dates, ounces, a Yes / No "Fed" column, a time column, length in cm
  an = I.analyze(await read("Name;Date;Time;Fed;Prey;Weight (oz);Length (cm)\nRuby;13/11/2026;8:30 PM;Yes;Crickets;2.5;20\nRuby;14/11/2026;;No;Dubia;;\n"), X);
  assert.deepStrictEqual([an.kind, an.order], ["log", "dmy"]);
  p = I.plan(an, ctx());
  assert.deepStrictEqual(p.entries.map((e) => [e.type, e.date, e.grams || e.prey, e.time, e.lengthIn]), [["weight", "2026-11-13", 70.9, "20:30", 7.9], ["feed", "2026-11-13", "Crickets", "20:30", undefined], ["refuse", "2026-11-14", "Dubia", "", undefined]]);
  // ambiguous dates are asked, US first
  an = I.analyze(await read("Name,Date,Weight (lb)\nBig Tort,3/4/2026,2\n"), X);
  assert.deepStrictEqual([an.order, an.askOrder], ["mdy", true]);
  assert.strictEqual(I.plan(an, ctx()).entries[0].date, "2026-03-04");
  assert.strictEqual(I.plan(an, ctx({ order: "dmy" })).entries[0].date, "2026-04-03");
  assert.strictEqual(I.plan(an, ctx()).entries[0].grams, 907.2, "pounds to grams");
  // ---- a list of animals
  an = I.analyze(await read("Name,Species,Morph,Sex,DOB,Notes\nAtlas,ball python,Clown,M,2024-06-01,Proven breeder\nPumpkin,Ball Python,,F,,\nNova,Crested Gecko,,0.1,,\nAtlas,,,,,\n,Corn Snake,,,,\n"), X);
  assert.strictEqual(an.kind, "animals");
  p = I.plan(an, ctx());
  assert.deepStrictEqual(p.animals.map((a) => [a.name, a.changes]), [["Atlas", { species: "Ball Python", morph: "Clown", sex: "Male", hatched: "2024-06-01", notes: "Proven breeder" }], ["Nova", { species: "Crested Gecko", sex: "Female" }]]);
  assert.deepStrictEqual([p.dupes, p.fileDupes, p.bad], [1, 1, ["Row 6: No Name"]], "Pumpkin (on the phone) and Atlas twice (a repeat in the file, Duet E4 #1): skipped");
  // "Type" with species in it is the species
  an = I.analyze(await read("Name,Type\nSlinky,Corn Snake\nBob,Leopard Gecko\n"), X);
  assert.deepStrictEqual([an.kind, an.cols[1].to], ["animals", "species"]);
  // ---- a sensor's CSV (°C, every 5 minutes for two days)
  const rows = ["Timestamp for sample frequency every 5 min,Temperature_Celsius(°C),Relative_Humidity(%)"];
  for (let d = 20; d <= 21; d++) for (let m = 0; m < 24 * 60; m += 5) { const h = Math.floor(m / 60), c = 24 + 6 * Math.sin(((h - 8) / 24) * 2 * Math.PI); rows.push(`2026-12-${d} ${String(h).padStart(2, "0")}:${String(m % 60).padStart(2, "0")},${c.toFixed(1)},${60 + (h % 5)}`); }
  rows.push("2026-12-22 10:00,99,50");
  an = I.analyze(await read(rows.join("\n")), X);
  assert.strictEqual(an.kind, "sensor");
  assert.strictEqual(I.plan(an, ctx()).error, "Pick The Animal These Readings Are For");
  p = I.plan(an, ctx({ animal: { id: "pumpkin", name: "Pumpkin" } }));
  assert.strictEqual(p.readingsRead, 576, "2 days × 288, the 99 °C one left out");
  assert.deepStrictEqual(p.bad, [`Row ${rows.length}: Temperature Out Of Range`]);
  assert.deepStrictEqual(p.entries.map((e) => [e.date, e.time, e.tempF, e.night]), [["2026-12-20", "02:00", 64.4, true], ["2026-12-20", "14:00", 86, false], ["2026-12-21", "02:00", 64.4, true], ["2026-12-21", "14:00", 86, false]], "each day's coolest and warmest, in °F");
  assert.ok(p.thinned && p.entries.every((e) => e.type === "reading" && e.rh >= 60));
  // a file with nothing usable
  assert.deepStrictEqual(I.analyze(await read("Color,Song\nred,abc\n"), X).ok, false);
  // ---- Hand-Over Records
  const seller = { animals: [it("Luna", { id: "luna", name: "Luna", species: "Ball Python", morph: "Pastel", sex: "Female", hatched: "2025-06-01", price: 900, enclosure: "Rack 3", freezerItem: "sr", dam: "mom", sire: "dad", forSale: { price: 300 } }), it("Mom", { id: "mom", name: "Mom" })],
    log: [it("a", { id: "f1", animalId: "luna", type: "feed", date: "2026-12-01", sortKey: 2, prey: "Small Rat", freezerItem: "sr" }), it("b", { id: "w1", animalId: "luna", type: "weight", date: "2026-11-01", sortKey: 1, grams: 800 }), it("c", { id: "s1", animalId: "luna", type: "sale", date: "2026-12-20", price: 300, buyer: "Jo" }), it("d", { id: "x", animalId: "mom", type: "feed", date: "2026-12-01" })] };
  const file = I.makeHandover(seller.animals[0], seller.log, { names: { mom: "Mom", dad: "Dad" }, appName: "Corkbark", made: "2026-12-20T10:00:00.000Z", photo: "data:image/jpeg;base64,AAAA" });
  const raw = JSON.parse(file);
  assert.deepStrictEqual(raw.animal, { name: "Luna", species: "Ball Python", morph: "Pastel", sex: "Female", hatched: "2025-06-01", damName: "Mom", sireName: "Dad" }, "no price paid, enclosure, freezer or For Sale");
  assert.deepStrictEqual(raw.log.map((e) => [e.type, e.date, e.freezerItem, e.animalId]), [["weight", "2026-11-01", undefined, undefined], ["feed", "2026-12-01", undefined, undefined]], "its own entries, oldest first, no money");
  const h = I.readHandover(file);
  assert.deepStrictEqual([h.ok, h.animal.name, h.log.length, h.photo, h.id], [true, "Luna", 2, "data:image/jpeg;base64,AAAA", "luna"]);
  assert.strictEqual(I.readHandover('{"format":"corkbark-backup"}'), null, "a backup is not a hand-over");
  assert.strictEqual(I.readHandover("Name,Date"), null);
  assert.deepStrictEqual(I.readHandover(file.slice(0, 120)).ok, false, "cut off: said");
  assert.deepStrictEqual(I.readHandover(file.replace('"version":1', '"version":2')).error, "This Hand-Over File Is From A Newer Version: Update The App First");
  let hp = I.handoverPlan(h, { animals: [], log: [] });
  assert.deepStrictEqual([hp.name, hp.entries.length, hp.again, hp.total], ["Luna", 2, false, 2]);
  hp = I.handoverPlan(h, { animals: [it("Luna", { id: "luna" }), it("Luna 2", { id: "luna_2" })], log: [] });
  assert.strictEqual(hp.name, "Luna 3", "a name already used: the next number");
  const added = hp.entries.map((e) => it("l", { ...e, animalId: "luna_3" }));
  hp = I.handoverPlan(h, { animals: [], log: added });
  assert.deepStrictEqual([hp.entries.length, hp.again], [0, true], "the same file again: nothing new");
  assert.strictEqual(I.handoverPlan({ ...h, animal: { name: "Hatchling #3" } }, { animals: [it("Hatchling #3", {})], log: [] }).name, "Hatchling #3 (2)");
  console.log("test2142 ok");
})().catch((e) => { console.error(e); process.exit(1); });
