// test2602 (Duet campaign 3, D4 #1, #13, #16): Corkbark's spreadsheet and hand-over imports.
// A sensor CSV in °C is saved in °F whatever way the heading says Celsius ("Temperature_Celsius" (Govee), "Temperature(℃)"
// (SwitchBot), "Temp °C", "Temp_C", cells "24.0 °C") and, with no unit at all, when the whole column is under 50 (no
// reptile room is that cold in °F). A European file (semicolons, "24,0", "1250,5", "1.250") reads its decimal commas and
// thousands dots; a sensor row with nothing readable is listed, not dropped silently. Hand-Over Records keep only what the
// seller's phone writes, in its types: unknown entry kinds ("constructor", "toString") and the buyer's own animals
// (mateId / clutchId) are left out, wrong types dropped, deep nesting can't crash the add.
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const X = require("../app/www/importer.js");
const IM = require("../apps/reptile/www/rimport.js");
const ctx = (o = {}) => ({ X, M: null, existing: { animals: [], log: [] }, today: "2026-12-24", animal: { id: "rex", name: "Rex" }, ...o });
const sheetOf = (text) => { const p = X.parseDelimited(text); return { name: "f", rows: p.rows, delim: p.delim }; };
const pa = (text, o) => { const an = IM.analyze(sheetOf(text), X); assert.ok(an.ok, an.error); return { an, pl: IM.plan(an, ctx(o)) }; };
(async () => {
  // ---- °C headings ----
  for (const h of ["Temperature_Celsius", "Temperature(℃)", "Temperature (°C)", "Temp °C", "Temp_C", "Temperature_C", "Temperature (ºC)"]) {
    const { pl } = pa(`Timestamp for sample frequency every 1 min,${h},Relative_Humidity\n2026-12-20 10:00:00,24.0,60\n2026-12-20 22:00:00,21.5,62\n`);
    assert.deepStrictEqual(pl.entries.map((e) => e.tempF).sort(), [70.7, 75.2], h);
  }
  let x = pa("Date,Temperature,Humidity\n2026-12-20 10:00,24.0 °C,60\n");
  assert.strictEqual(x.pl.entries[0].tempF, 75.2, "°C in the cells");
  // no unit: under 50 all through is °C; a °F column stays °F
  x = pa("Date,Temperature,Humidity\n2026-12-20 10:00,24.0,60\n2026-12-20 22:00,21.5,62\n");
  assert.deepStrictEqual(x.pl.entries.map((e) => e.tempF).sort(), [70.7, 75.2]);
  x = pa("Date,Temperature,Humidity\n2026-12-20 10:00,84.0,60\n2026-12-20 22:00,72.5,62\n");
  assert.deepStrictEqual(x.pl.entries.map((e) => e.tempF).sort(), [72.5, 84]);
  x = pa("Date,Temperature_Fahrenheit,Humidity\n2026-12-20 10:00,45,60\n");
  assert.strictEqual(x.pl.entries[0].tempF, 45, "a °F heading wins over the range");
  // ---- decimal commas and thousands dots ----
  x = pa("Date;Temperature (°C);Humidity (%)\n2026-12-20 10:00;24,0;60,5\n2026-12-21 10:00;23,5;61\n");
  assert.ok(x.an.dc); assert.deepStrictEqual(x.pl.entries.map((e) => [e.tempF, e.rh]), [[75.2, 60.5], [74.3, 61]]);
  x = pa("Name;Date;Weight (g)\nRex;2026-12-20;1250,5\nRex;2026-12-21;1.250\n");
  assert.deepStrictEqual(x.pl.entries.map((e) => e.grams), [1250.5, 1250]);
  assert.strictEqual(x.pl.bad.length, 0, x.pl.bad.join());
  // a sensor row with nothing readable is said
  x = pa("Date,Temperature (°F),Humidity\n2026-12-20 10:00,78,60\n2026-12-20 11:00,err,\n");
  assert.deepStrictEqual(x.pl.bad, ["Row 3: No Temperature Or Humidity Read"]);
  // a UTC timestamp is the phone's clock time
  x = pa("Date,Temperature (°F),Humidity\n2026-12-20T17:00:00Z,78,60\n");
  assert.deepStrictEqual([x.pl.entries[0].date, x.pl.entries[0].time], ["2026-12-20", "10:00"]);

  // ---- Hand-Over Records: only what the seller's phone writes ----
  const file = (animal, log) => JSON.stringify({ format: "corkbark-handover", version: 1, app: "Corkbark", made: "2026-12-20T10:00:00Z", id: "luna", animal, log });
  // 10,000 levels of nesting, written as text (as a crafted file would be)
  const deepText = '{"a":'.repeat(10000) + "{}" + "}".repeat(10000), top = "@DEEP@";
  const h = IM.readHandover(file(
    { name: "Luna", species: 5, morph: ["a"], sex: { m: 1 }, feedDays: "seven", hatched: "2026-13-45", trackWeight: "yes", care: top, tgt: { tDay: [80, 88], bad: "x" }, preyPct: [10, 15], notes: "Calm" },
    [
      { id: "e1", type: "feed", date: "2026-12-01", prey: "Mouse", mateId: "rex", importKey: "x", price: 5 },
      { id: "e2", type: "constructor", date: "2026-12-02" },
      { id: "e3", type: "toString", date: "2026-12-02" },
      { id: "e4", type: "__proto__", date: "2026-12-02" },
      { id: "e5", type: "pair", date: "2026-12-03", mateId: "rex" },
      { id: "e6", type: "clutch", date: "2026-12-04", clutchId: "rex-1", eggs: 6 },
      { id: "e7", type: "weight", date: "2026-02-30", grams: 300 },
      { id: "e8", type: "shed", date: "2026-12-05", deep: top },
    ]).split('"@DEEP@"').join(deepText));
  assert.ok(h.ok, h.error);
  // (D9: a Hatched that isn't a date is kept as typed, like every other old text)
  assert.deepStrictEqual(Object.keys(h.animal).sort(), ["care", "hatched", "name", "notes", "preyPct", "tgt"]);
  assert.strictEqual(h.animal.hatched, "2026-13-45");
  assert.deepStrictEqual(h.animal.care, {}, "the nesting is left out");
  assert.deepStrictEqual(h.animal.tgt, { tDay: [80, 88] });
  // (D9: an entry whose date can't be read, Feb 30, is kept as typed: the new phone shows it as No Date)
  // (R7: a clutch with no Eggs Laid, here only an "eggs" key the app never reads, is left out and named, not a 0-egg clutch)
  assert.deepStrictEqual(h.log.map((e) => e.type), ["feed", "pair", "weight", "shed"], "unknown kinds left out");
  assert.ok(h.skipped.some((x) => /No Eggs Laid · Entry Not Used/.test(x)), JSON.stringify(h.skipped));
  assert.strictEqual(h.log[2].date, "2026-02-30");
  assert.ok(h.log.every((e) => !("mateId" in e) && !("clutchId" in e) && !("importKey" in e) && !("price" in e) && !("deep" in e)), JSON.stringify(h.log));
  const p = IM.handoverPlan(h, { animals: [], log: [] });
  assert.strictEqual(IM.countsLine(p.counts), "1 Feed · 1 Pairing · 1 Weight · 1 Shed");
  assert.strictEqual(Object.getPrototypeOf(p.counts), null);
  assert.ok(!/NaN|undefined|function/.test(IM.countsLine(p.counts)));
  assert.deepStrictEqual(Object.keys(Object.prototype), []);
  console.log("test2602 ok: Corkbark °C, decimal commas, sensor rows said, hand-over records kept to the app's own fields");
})().catch((e) => { console.error(e); process.exit(1); });
