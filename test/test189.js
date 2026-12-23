// Spreadsheet import (test189): the sample files in test/fixtures/import (made-up data in the common layouts) each import as
// expected, end to end through FishLogic; no app presets are shipped without a confirmed export format.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const I = require("../app/www/importer.js");
const FL = require("../app/www/fishlogic.js");
const load = async (n) => I.readFile({ name: n, bytes: new Uint8Array(fs.readFileSync(path.join(__dirname, "fixtures/import", n))) });
async function run(n, answers = {}, fix) {
  const r = await load(n); assert.ok(r.ok, `${n}: ${r.error}`);
  const parts = r.sheets.map((sheet) => { const an = I.analyze(sheet); return { sheet, an, mapping: an.mapping, delim: r.delim }; });
  if (fix) fix(parts[0]);
  const p = await I.plan(parts, answers, { tanks: [] });
  const b = await I.build({ tanks: [], log: [], supplies: [], deleted: [] }, p, {}, FL, { now: Date.UTC(2026, 11, 20, 18) });
  assert.ok(b.ok, b.error);
  return { p, parts, tanks: b.ops.filter((o) => o.list === "tanks").map((o) => JSON.parse(o.description)), log: b.ops.filter((o) => o.list === "log").map((o) => JSON.parse(o.description)) };
}
(async () => {
  assert.deepStrictEqual(I.PRESETS, [], "presets only from confirmed formats (none yet)");
  // a Google Sheets log
  {
    const { p, log, tanks } = await run("google-sheets-export.csv");
    assert.strictEqual(I.summaryLine(p, 2), "2 Tanks (2 New) · 4 Water Tests · 3 Water Changes · 3 Feedings · 1 Row Skipped");
    assert.deepStrictEqual(p.skipped, [{ row: "9", reason: "Can't Read The Date \"TOTALS\"" }]);
    assert.deepStrictEqual(tanks.map((t) => t.name), ["75 Gal", "Betta Bowl"]);
    const big = log.find((e) => e.type === "wc" && e.pct === 50);
    assert.strictEqual(big.date, "2026-01-18");
    assert.ok(log.find((e) => e.type === "test" && e.date === "2026-01-18" && e.tankId === "75-gal").note === "nitrates high, did big change");
    assert.ok(log.filter((e) => e.type === "feed").length === 3, "Y fed, N not");
    assert.ok(log.some((e) => e.type === "wc" && e.pct === 100 && e.tankId === "betta-bowl"));
  }
  // Excel on European Windows: semicolons, decimal commas, D.M.Y, °C, °dH; an unknown heading picked as Water Change by hand
  {
    const { p, log } = await run("excel-windows-semicolon.csv", { tank: "x" }, (part) => { const k = part.an.cols.findIndex((c) => c.heading === "Wasserwechsel"); part.mapping[k] = "wc"; });
    assert.strictEqual(p.counts.test, 2); assert.strictEqual(p.counts.wc, 1);
    const t = log.find((e) => e.type === "test" && e.date === "2026-11-03");
    assert.deepStrictEqual([t.p_temp, t.p_ph, t.p_no3, t.p_kh], [76.1, 6.8, 10, 4]);
    assert.strictEqual(log.find((e) => e.type === "wc").pct, 20);
    assert.strictEqual(I.questions(I.analyze((await load("excel-windows-semicolon.csv")).sheets[0]), I.analyze((await load("excel-windows-semicolon.csv")).sheets[0]).mapping, {}, { rows: [] }).find((q) => q.id === "dates").value, "dmy");
  }
  // a long reef log with units in their own column
  {
    const { log, tanks } = await run("long-reef-log.csv");
    const [a, b] = log;
    assert.deepStrictEqual([a.p_alk, a.p_ca, a.p_mg, a.p_sg, a.p_po4], [8.3, 420, 1350, 1.025, 0.03], "ppb → ppm");
    assert.deepStrictEqual([b.p_alk, b.p_temp, b.p_c_iodine], [8.1, 77.9, 0.06]);
    assert.ok(tanks[0].waterParams.some((x) => x.k === "c_iodine" && x.name === "Iodine" && x.unit === "ppm"));
    assert.ok(["alk", "ca", "mg", "sg", "po4"].every((k) => tanks[0].waterParams.some((x) => x.k === k)), "the reef values are tracked on the new tank");
  }
  // purchases
  {
    const { log } = await run("purchases.tsv");
    assert.deepStrictEqual(log.map((e) => [e.what, e.price, e.count, e.seller]), [["Fluval Stratum 8.8 lb", 32.99, 2, "Amazon"], ["amano shrimp", 18, 6, "LFS"], ["Prime 500 mL", 14.49, 1, "Petsmart"]]);
    assert.ok(log.every((e) => e.type === "expense" && e.cat === "Supplies"));
  }
  console.log("test189 ok");
})().catch((e) => { console.error(e); process.exit(1); });
