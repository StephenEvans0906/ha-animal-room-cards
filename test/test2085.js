// Controller, monitor and ICP imports (test2085): the sample files in test/fixtures/import made in the layouts these exports
// are described as using (Apex Fusion datalog, GHL ProfiLux, Seneye, Hanna Lab app; ICP results in Triton, ATI and Oceamo
// styles; none of the vendors' pages could be opened, so the headings are a tolerant guess). Each reading keeps its time of
// day (`time` "HH:MM" and sortKey), units are made the stored ones (°C → °F, ppt → SG, mg/L ↔ µg/L per element), columns
// with no reading (light, power, a lab's Min / Max / Target, the meter) are skipped and counted, an ICP sample is one water
// test with every element, values under the lab's limit ("<0.5") are left out and said, and the same file again is all
// duplicates.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const I = require("../app/www/importer.js");
const FL = require("../app/www/fishlogic.js");
const NOW = Date.UTC(2026, 11, 20, 18);
const load = async (n) => I.readFile({ name: n, bytes: new Uint8Array(fs.readFileSync(path.join(__dirname, "fixtures/import", n))) });
async function run(n, opts = {}) {
  const r = await load(n); assert.ok(r.ok, `${n}: ${r.error}`);
  const parts = r.sheets.map((sheet) => { const an = I.analyze(sheet); return { sheet, an, mapping: an.mapping, delim: r.delim }; });
  const an = parts[0].an;
  const qs = I.questions(an, an.mapping, {}, { rows: parts[0].sheet.rows, fileName: n, tanks: [], now: NOW });
  const answers = { tank: "Reef 40" }; for (const q of qs) if (q.id !== "tank") answers[q.id] = q.value;
  const p = await I.plan(parts, answers, { tanks: [], keys: opts.keys });
  const lists = { tanks: [], log: [], supplies: [], deleted: [] };
  const b = await I.build(lists, p, {}, FL, { now: NOW });
  assert.ok(b.ok, b.error);
  const log = b.ops.filter((o) => o.list === "log").map((o) => JSON.parse(o.description)), tanks = b.ops.filter((o) => o.list === "tanks").map((o) => JSON.parse(o.description));
  const map = Object.fromEntries(an.cols.map((c, k) => [c.heading, an.mapping[k] + (c.name ? `:${c.name}` : "")]));
  return { an, qs, p, log, tanks, map, keys: new Set(log.flatMap((e) => [e.importKey, ...(e.importParts || [])])) };
}
(async () => {
  // headings: controller probe names, numbered probes, reference and power columns
  const mh = (h) => I.matchHeading(h).to;
  assert.deepStrictEqual(["Tmp", "Alkx4", "Cax4", "Mgx4", "pH 2", "Temp 1 (°C)", "Salt"].map(mh), ["wp:temp", "wp:alk", "wp:ca", "wp:mg", "wp:ph", "wp:temp", "wp:sg"]);
  assert.deepStrictEqual(["Redox 1", "Conductivity 2", "Cond"].map((h) => I.matchHeading(h).name), ["ORP", "Conductivity", "Conductivity"]);
  assert.deepStrictEqual(["Amp_3", "Watts_3", "Lux", "PAR", "Min", "Max", "Target", "Calcium Target", "Meter", "Symbol"].map(mh), Array(10).fill("skip"));
  assert.strictEqual(mh("Probe"), "param"); assert.strictEqual(mh("Concentration"), "value");
  assert.strictEqual(I.unitHint("µg/L"), "ppb"); assert.strictEqual(I.unitHint("ug/l"), "ppb"); assert.strictEqual(I.unitHint("mg/L"), "ppm");
  assert.deepStrictEqual(["Sr", "Strontium (Sr)", "Sr - Strontium", "Aluminium", "Iodine (µg/L)", "Fe"].map((h) => (I.elemOf(h) || {}).name), ["Strontium", "Strontium", "Strontium", "Aluminum", "Iodine", "Iron"]);
  assert.strictEqual(I.elemOf("Notes"), null); assert.strictEqual(I.elemOf("Date"), null);
  assert.deepStrictEqual(I.readValue("n.d."), { none: true });

  // ---- Apex Fusion datalog: date and time in one cell, probes as columns, power columns skipped ----
  let x = await run("apex-fusion-datalog.csv");
  assert.deepStrictEqual(x.map, { Date: "date", Tmp: "wp:temp", pH: "wp:ph", ORP: "custom:ORP", Salt: "wp:sg", Alkx4: "wp:alk", Cax4: "wp:ca", Mgx4: "wp:mg", Amp_3: "skip", Watts_3: "skip" });
  assert.strictEqual(I.summaryLine(x.p, 1), "1 Tank (1 New) · 252 Readings In 36 Water Tests · 2 Columns Skipped");
  assert.deepStrictEqual([x.p.readings, x.p.skippedCols, x.p.icp], [252, 2, ""]);
  let e = x.log.find((y) => y.date === "2026-12-18" && y.time === "14:00");
  assert.ok(e, "a reading at 2 PM keeps its time");
  assert.strictEqual(e.sortKey, new Date(2026, 11, 18).getTime() + 14 * 3600000);
  assert.ok(e.p_sg > 1.02 && e.p_sg < 1.03, "Salt in ppt is stored as SG");
  assert.ok(x.tanks[0].waterParams.some((w) => w.k === "c_orp" && w.name === "ORP"));
  assert.ok(/ORP 3\d\d/.test(I.entryLine(x.p.entries[0], "Reef 40")), I.entryLine(x.p.entries[0], "Reef 40"));
  // the same file again: all duplicates
  const again = await run("apex-fusion-datalog.csv", { keys: x.keys });
  assert.strictEqual(again.p.entries.length, 0); assert.strictEqual(again.p.dupes, 36);

  // ---- GHL ProfiLux: semicolons, decimal commas, D.M.Y, a Time column, °C, numbered probes ----
  x = await run("ghl-profilux-export.csv");
  assert.deepStrictEqual(x.map, { Date: "date", Time: "time", "Temp 1 (°C)": "wp:temp", "pH 1": "wp:ph", "Redox 1 (mV)": "custom:ORP", "Conductivity 1 (mS/cm)": "custom:Conductivity" });
  e = x.log.find((y) => y.date === "2026-12-18" && y.time === "08:00");
  assert.strictEqual(e.p_temp, 79.5, "26,4 °C"); assert.strictEqual(e.p_ph, 8.29);
  assert.strictEqual(I.summaryLine(x.p, 1), "1 Tank (1 New) · 36 Readings In 9 Water Tests");

  // ---- Seneye: free ammonia (not a kit's total), light columns skipped ----
  x = await run("seneye-export.csv");
  assert.strictEqual(x.map["NH3 (ppm)"], "custom:Free Ammonia");
  assert.deepStrictEqual([x.map.Lux, x.map.PAR, x.map.Kelvin], ["skip", "skip", "skip"]);
  assert.strictEqual(I.summaryLine(x.p, 1), "1 Tank (1 New) · 24 Readings In 8 Water Tests · 3 Columns Skipped");
  assert.ok(x.log.every((y) => y.p_nh3 == null && y.p_c_free_ammonia > 0 && /:30$/.test(y.time)));

  // ---- Hanna Lab: one value per row with its unit; the checker model skipped; ppb kept on Phosphorus ----
  x = await run("hanna-lab-export.csv");
  assert.strictEqual(x.map.Meter, "skip");
  const alk = x.log.filter((y) => y.p_alk != null).map((y) => [y.date, y.time, y.p_alk]);
  assert.deepStrictEqual(alk, [["2026-12-15", "07:45", 8.4], ["2026-12-15", "19:20", 8.1], ["2026-12-18", "07:40", 8.3]], "morning and evening alk");
  assert.ok(x.log.some((y) => y.p_c_phosphorus === 45));
  assert.ok(x.tanks[0].waterParams.some((w) => w.k === "c_phosphorus" && w.unit === "ppb"));
  assert.ok(x.log.some((y) => y.p_no3 === 4.5), "Nitrate HR is Nitrate");

  // ---- ICP, Triton style: the date from the title rows, Element / Symbol / Result / Unit / Min / Max ----
  x = await run("icp-triton-style.csv");
  assert.strictEqual(x.an.icp, "long");
  assert.deepStrictEqual(x.qs.map((q) => [q.id, q.kind || "", q.value]), [["sampledate", "date", "2026-12-01"], ["tank", "tank", "Icp Triton Style"]]);
  assert.deepStrictEqual([x.map.Symbol, x.map.Min, x.map.Max], ["skip", "skip", "skip"]);
  assert.strictEqual(x.log.length, 1, "one sample, one water test");
  e = x.log[0];
  assert.deepStrictEqual([e.date, e.p_ca, e.p_mg, e.p_c_sodium, e.p_c_strontium, e.p_c_iodine, e.p_c_aluminum], ["2026-12-01", 430, 1350, 10780, 8.1, 58, 4]);
  assert.strictEqual(e.p_c_nickel, undefined, "<0.5 is left out"); assert.strictEqual(e.p_c_copper, undefined, "n.d. is no value");
  assert.ok(x.p.problems.some((y) => /Nickel "<0.5" Is Under What The Lab Can Measure/.test(y.reason)));
  assert.strictEqual(I.summaryLine(x.p, 1), "1 Tank (1 New) · 20 Readings In 1 Water Test · 3 Columns Skipped");
  assert.ok(x.tanks[0].waterParams.some((w) => w.k === "c_iodine" && w.name === "Iodine" && w.unit === "µg/L"));
  const icpKeys = x.keys;
  assert.strictEqual((await run("icp-triton-style.csv", { keys: icpKeys })).p.entries.length, 0, "the same report again: nothing new");

  // ---- ICP, ATI style: semicolons, decimal commas, "Name (Symbol)", a Target column ----
  x = await run("icp-ati-style.csv");
  assert.strictEqual(x.an.icp, "long"); assert.strictEqual(x.map.Target, "skip");
  e = x.log[0];
  assert.deepStrictEqual([e.date, e.p_c_strontium, e.p_c_boron, e.p_c_tin, e.p_ca], ["2026-12-03", 8.1, 4.4, 0.2, 430]);

  // ---- ICP, Oceamo style: one row per sample, a column per element with its unit; mg/L in a µg/L element is made µg/L ----
  x = await run("icp-oceamo-style.csv");
  assert.strictEqual(x.an.icp, "wide");
  assert.deepStrictEqual([x.map["Na (mg/L)"], x.map["Ca (mg/L)"], x.map["I (µg/L)"]], ["custom:Sodium", "wp:ca", "custom:Iodine"]);
  assert.strictEqual(x.log.length, 2);
  assert.deepStrictEqual(x.log.map((y) => [y.date, y.p_c_iodine, y.p_ca]), [["2026-11-02", 55, 415], ["2026-12-02", 61, 440]]);
  // a column named in mg/L for a trace element: kept in µg/L
  const r2 = await I.readFile({ name: "x.csv", bytes: new TextEncoder().encode("Date,Na,Mg,Ca,K,Sr,B,Br,Iodine (mg/L)\n2026-12-01,10700,1340,420,400,8,4.4,65,0.06\n") });
  const an2 = I.analyze(r2.sheets[0]); const p2 = await I.plan([{ sheet: r2.sheets[0], an: an2, mapping: an2.mapping }], { tank: "T" }, { tanks: [] });
  assert.strictEqual(an2.icp, "wide"); assert.strictEqual(p2.entries[0].vals.c_iodine, 60, "0.06 mg/L = 60 µg/L");
  // a hobby sheet with a few element columns is not ICP (fewer than 8)
  const r3 = await I.readFile({ name: "x.csv", bytes: new TextEncoder().encode("Date,pH,KH,Fe,K\n2026-12-01,7,4,0.1,10\n") });
  assert.strictEqual(I.analyze(r3.sheets[0]).icp, "");
  // a lab's date in its title rows, as several labs write it
  assert.strictEqual(I.sampleDate([["Analysis"], ["Sample date: 01.12.2026"], ["Element", "Value"]], 2), "2026-12-01");
  assert.strictEqual(I.sampleDate([["Report", "Dec 2, 2026"], ["Element", "Value"]], 1), "2026-12-02");
  console.log("test2085 ok: controller, monitor and ICP imports");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
