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
    assert.ok(tq && tq.label === "Which tank is this file for?" && tq.value === "40 Breeder", JSON.stringify(qs));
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
  // review fixes: layouts
  {
    // two heading rows read as one
    const sh = await read("Date,Temp,Water,,,Notes\n,,pH,Ammonia,Nitrate,\n1/13/2026,78,7,0,10,hi\n", "A.csv");
    const { an, p } = await planOf(sh, { tank: "A" });
    assert.strictEqual(an.header2, 2 - 1); assert.deepStrictEqual(p.entries[0].vals, { temp: 78, ph: 7, nh3: 0, no3: 10 }); assert.strictEqual(p.entries[0].note, "hi");
    assert.strictEqual(p.skipped.length, 0);
  }
  {
    // dates across the top: turned around
    const r = await I.readFile({ name: "t.csv", text: "Parameter,1/5/2026,1/12/2026\npH,7,7.2\nNitrate,10,20\n" });
    assert.ok(r.sheets[0].transposed);
    const { an, p } = await planOf(r.sheets[0], { tank: "A" });
    assert.ok(an.transposed); assert.deepStrictEqual(p.entries.map((e) => [e.date, e.vals.ph, e.vals.no3]), [["2026-01-05", 7, 10], ["2026-01-12", 7.2, 20]]);
  }
  {
    // tank blocks: a name on its own row, the headings again, its rows
    const sh = await read("29 Gallon\nDate,pH\n1/5/2026,7\n\n10 Gallon\nDate,pH\n1/5/2026,7.4\n1/6/2026,7.5\n", "blocks.csv");
    const { p } = await planOf(sh, { tank: "blocks" });
    assert.deepStrictEqual(p.entries.map((e) => [e.tankLabel, e.vals.ph]), [["29 Gallon", 7], ["10 Gallon", 7.4], ["10 Gallon", 7.5]]);
    assert.strictEqual(p.skipped.length, 0);
  }
  {
    // the same value twice on a day with no time: two tests, nothing overwritten; a blank date repeats the one above
    const sh = await read("Date,Tank,Parameter,Value,Notes\n1/5/2026,A,pH,7.0,\n1/5/2026,A,pH,7.8,\n1/5/2026,A,Water Change,25,gravel vac\n");
    const { p } = await planOf(sh);
    assert.deepStrictEqual(p.entries.filter((e) => e.kind === "test").map((e) => e.vals.ph), [7, 7.8]);
    assert.strictEqual(p.entries.find((e) => e.kind === "wc").note, "gravel vac", "a long-layout note stays");
    const sh2 = await read("Date,Tank,pH\n1/5/2026,A,7\n,A,7.2\n");
    assert.deepStrictEqual((await planOf(sh2)).p.entries.map((e) => e.date), ["2026-01-05", "2026-01-05"]);
  }
  {
    // decimal commas: one quoted "0,25" in a US file doesn't change other columns; "1,200" stays 1200
    const sh = await read('Date,Tank,Ammonia,Salinity,TDS\n1/13/2026,Reef,"0,25",1.025,"1,200"\n1/14/2026,Reef,0,1.026,"1,150"\n');
    const { p } = await planOf(sh);
    assert.deepStrictEqual(p.entries.map((e) => [e.vals.nh3, e.vals.sg, e.vals.tds]), [[0.25, 1.025, 1200], [0, 1.026, 1150]]);
    // a semicolon file with decimal commas: temperatures read (°C from the range), not "Not Possible"
    const r = await I.readFile({ name: "eu.csv", text: "Date;Tank;Temp;Ammonia\n13.01.2026;A;25,5;0,25\n14.01.2026;A;26;0\n" });
    const an = I.analyze(r.sheets[0]);
    assert.ok(an.dc); assert.strictEqual(an.mapping[3], "wp:nh3");
    const pe = await I.plan([{ sheet: r.sheets[0], an, mapping: an.mapping, delim: ";" }], { dates: "dmy" }, { tanks: [] });
    assert.deepStrictEqual(pe.entries.map((e) => e.vals.temp), [77.9, 78.8]); assert.strictEqual(pe.problems.length, 0);
  }
  console.log("test182 ok");
})().catch((e) => { console.error(e); process.exit(1); });
