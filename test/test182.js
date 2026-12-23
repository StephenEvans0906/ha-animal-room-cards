// Spreadsheet import (test182): layouts: one row per test; "long" (date · tank · parameter · value · unit, one test per tank,
// date and time); one file / sheet per tank (no Tank column: asked once, the file name as the default); blank tank cells
// repeat the one above; times of day order the day's entries; build() through FishLogic gives real entries and tanks.
const assert = require("assert");
const I = require("../app/www/importer.js");
const FL = require("../app/www/fishlogic.js");
const read = async (text, name = "x.csv") => (await I.readFile({ name, text })).sheets[0];
const planOf = async (sheet, answers = {}, ctx = {}) => { const an = I.analyze(sheet); return { an, p: await I.plan([{ sheet, an, mapping: an.mapping }], answers, { tanks: [], ...ctx }) }; };
(async () => {
  // long layout
  {
    const sh = await read("Date,Time,Tank,Parameter,Value,Unit\n2026-12-01,8:00 PM,Reef,Alkalinity,2.9,meq/L\n,,Reef,Calcium,430,ppm\n,,Reef,Salinity,35,ppt\n2026-12-01,7:00 AM,Reef,Temperature,25.6,°C\n2026-12-02,,Nano,pH,8.1,\n2026-12-02,,Nano,Iron,0.05,ppm\n2026-12-02,,Nano,Nitrate,lots,\n");
    const { an, p } = await planOf(sh);
    assert.strictEqual(an.layout, "long");
    assert.strictEqual(p.counts.test, 3, "one test per tank, date and time");
    const eve = p.entries.find((e) => e.time === (20 * 60) * 60000);
    assert.deepStrictEqual(eve.vals, { alk: 8.1, ca: 430, sg: 1.0264 }, "meq/L × 2.8, ppt → SG; blank dates repeat");
    const morn = p.entries.find((e) => e.time === 7 * 3600000);
    assert.strictEqual(morn.vals.temp, 78.1);
    assert.ok(p.entries.indexOf(morn) < p.entries.indexOf(eve), "7 AM before 8 PM");
    const nano = p.entries.find((e) => e.tankLabel === "Nano");
    assert.deepStrictEqual(nano.vals, { ph: 8.1, c_iron: 0.05 });
    assert.ok(p.skipped.some((s) => s.row === "8" && /Nitrate "lots" Isn't A Number/.test(s.reason)));
    assert.ok([...p.tanks.get("nano").params.values()].some((x) => x.k === "c_iron" && x.name === "Iron" && x.unit === "ppm"));
    // saved: sortKey follows the time of day
    const lists = { tanks: [], log: [], supplies: [], deleted: [] };
    const b = await I.build(lists, p, {}, FL, { now: Date.UTC(2026, 11, 20) });
    assert.ok(b.ok, b.error);
    const logs = b.ops.filter((o) => o.list === "log").map((o) => JSON.parse(o.description));
    const e8 = logs.find((l) => l.p_alk), e7 = logs.find((l) => l.p_temp);
    assert.strictEqual(e8.sortKey - new Date(2026, 11, 1).getTime(), 20 * 3600000);
    assert.ok(e7.sortKey < e8.sortKey);
    assert.ok(logs.every((l) => l.type === "test" && l.source === "import"));
  }
  // one sheet per tank: no Tank column → asked once, with the file name as the default
  {
    const sh = await read("Date,pH,KH\n12/1/2026,7.2,4\n12/8/2026,7.0,5\n", "40 Breeder.csv");
    const an = I.analyze(sh);
    const qs = I.questions(an, an.mapping, {}, { rows: sh.rows, fileName: "40 Breeder.csv", tanks: [] });
    const tq = qs.find((q) => q.kind === "tank");
    assert.ok(tq && tq.label === "Which Tank Is This File For?" && tq.value === "40 Breeder", JSON.stringify(qs));
    assert.strictEqual(I.defaultTank("29g-water-log.csv", []), "29g Water");
    assert.strictEqual(I.defaultTank("export.csv", [{ id: "a", name: "Only Tank" }]), "Only Tank", "one tank on the phone: that one");
    assert.strictEqual(I.defaultTank("Planted 29.csv", [{ id: "p", name: "planted 29" }]), "planted 29", "a phone tank of that name");
    const { p } = await planOf(sh, { tank: "40 Breeder" });
    assert.strictEqual(p.entries.length, 2); assert.ok(p.entries.every((e) => e.tankLabel === "40 Breeder"));
    // a tank on the phone of that name is used, not made again
    const p2 = (await planOf(sh, { tank: "my 40" }, { tanks: [{ id: "my-40", name: "My 40" }] })).p;
    assert.strictEqual(p2.tankList[0].existing, "my-40");
  }
  // blank tank cells repeat the tank above; a row with only a date is an unfilled template row
  {
    const sh = await read("Date,Tank,pH\n12/1/2026,A,7\n12/2/2026,,7.1\n12/3/2026,B,7.2\n12/4/2026,,\n12/5/2026,,7.3\n");
    const { p } = await planOf(sh);
    assert.deepStrictEqual(p.entries.map((e) => e.tankLabel), ["A", "A", "B", "B"]);
    assert.strictEqual(p.empty, 1); assert.strictEqual(p.skipped.length, 0);
  }
  // every column a value: the layout is one row per test, and "Livestock" / "Purchases" files are their own
  {
    const sh = await read("Date,Item,Price,Store\n12/1/2026,Fluval 307,$129.99,Petco\n");
    assert.strictEqual(I.analyze(sh).layout, "purchases");
    const sh2 = await read("Tank,Species,Count\nA,neon tetra,12\n");
    assert.strictEqual(I.analyze(sh2).layout, "livestock");
    assert.strictEqual(I.LAYOUT_LABEL.long, "One Value Per Row");
  }
  console.log("test182 ok");
})().catch((e) => { console.error(e); process.exit(1); });
