// Spreadsheet import of top offs (test1405): a "Top Off" column (also "Topped Off", "Top Off (gal)", "Top Up") is guessed
// as Top Off (Gallons), never as a water change. Its numbers are gallons (liters made gallons), a tick is a top off with
// no amount, words are its note; the preview and the toast count Top Offs apart from Water Changes.
const assert = require("assert");
const { bootApp, rec } = require("./import-rig");
const CSV = "Date,Tank,Water Change %,Top Off (gal)\r\n" +
  "12/1/2026,Shrimp Rack,25,2\r\n" +
  "12/3/2026,Shrimp Rack,,1.5\r\n" +
  "12/4/2026,Shrimp Rack,,yes\r\n" +
  "12/5/2026,Shrimp Rack,,x\r\n" +
  "12/7/2026,Shrimp Rack,,RO/DI from the jug\r\n";
(async () => {
  const files = { "fishroom/tanks.json": JSON.stringify([rec("Shrimp Rack", { id: "shrimp-rack", name: "Shrimp Rack", group: "Shrimp", volume: 20, volumeUnit: "gal" })]) };
  const h = await bootApp(files);
  const { $ } = h;
  await h.open("Log.csv", CSV);
  assert.strictEqual(h.colSel("Water Change %").value, "wc");
  assert.strictEqual(h.colSel("Top Off (gal)").value, "topoff", "Top Off (gal) is a top off");
  assert.ok([...h.colSel("Top Off (gal)").options].some((o) => o.value === "topoff" && o.textContent === "Top Off (Gallons)"), "offered by name");
  const SI = require("../app/www/importer.js");
  for (const hd of ["Topped Off", "Top Off", "Top Up", "Top-Off"]) assert.strictEqual(SI.matchHeading(hd).to, "topoff", hd);
  await h.check();
  const sum = $("si_sum").textContent;
  assert.ok(/1 Water Change/.test(sum) && /5 Top Offs/.test(sum), sum);
  await h.go();
  assert.ok(/1 Water Change, 5 Top Offs/.test(h.toast()), h.toast());
  const log = h.log(), tops = log.filter((e) => e.type === "topoff");
  assert.strictEqual(log.filter((e) => e.type === "wc").length, 1, "one water change");
  assert.strictEqual(tops.length, 5, "five top offs");
  assert.ok(tops.every((e) => e.tankId === "shrimp-rack" && e.pct == null && e.source === "import"), "on the tank, never a percent");
  assert.deepStrictEqual(tops.filter((e) => e.gal).map((e) => [e.date, e.gal]).sort(), [["2026-12-01", 2], ["2026-12-03", 1.5]], "the gallons");
  assert.ok(tops.some((e) => e.date === "2026-12-07" && /RO\/DI from the jug/.test(e.note || "")), "words kept as its note");
  console.log("test1405 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
