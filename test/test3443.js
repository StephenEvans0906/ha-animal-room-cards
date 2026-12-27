// R9 findings 11 and 22 (S 7) (test3443), Siphon's spreadsheet importer:
//  - a row with both Water Change (%) and Water Change (Gallons) is one water change (the percent's); gallons that disagree
//    with the tank ("10 gal" of 20 is 50%, not 30%) are listed; Top Off (Gallons) beside Top Off (Inches): both kept as typed
//    (test3113), a "1" there is 1 gallon (never a tick dropped without a word), and gallons far from the inches are listed
//  - Qty follows the file's decimal comma: "1.000" beside a "12,5" Price is 1,000, never 1
//  - (sweep) a custom value column finds the tank's value of that name by name, also one whose key came from a rename
const assert = require("assert");
const { bootApp, rec } = require("./import-rig.js");
async function run(name, csv, more = {}) {
  const T = [rec("Reef 20", { id: "reef-20", name: "Reef 20", group: "Fish", size: "20 gal", volume: 20, dimL: 24, dimW: 12, dimH: 16, livestock: [], ...more })];
  const h = await bootApp({ "fishroom/tanks.json": JSON.stringify(T) });
  await h.open(name, csv); await h.check();
  const said = [h.$("si_sum"), h.$("si_problems"), h.$("si_skipped")].map((x) => (x ? x.textContent : "")).join(" | ");
  await h.go();
  const r = { said, log: h.log(), toast: h.toast(), tank: h.tanks()[0] };
  h.w.close();
  return r;
}
(async () => {
  let r = await run("compete.csv", "Date,Tank,Water Change (%),Water Change (Gallons),Top Off (Gallons),Top Off (Inches)\r\n12/1/2026,Reef 20,30,10,,\r\n12/2/2026,Reef 20,,,1,2\r\n12/3/2026,Reef 20,50,,,\r\n12/4/2026,Reef 20,25,5,,\r\n");
  const wc = r.log.filter((x) => x.type === "wc");
  assert.deepStrictEqual(wc.map((x) => [x.date, x.pct]), [["2026-12-01", 30], ["2026-12-03", 50], ["2026-12-04", 25]], JSON.stringify(wc));
  assert.ok(/Water Change \(Gallons\) "10 gal" Is 50% Of Reef 20, Not 30% \(Used 30%\)/.test(r.said), r.said);
  assert.ok(!/"5 gal"/.test(r.said), "5 gal of 20 is 25%: no line: " + r.said);
  assert.ok(/Top Off "1 gal" Isn't 2 In Of Reef 20 \(≈2\.5 Gal\) \(Kept Both As Typed\)/.test(r.said), r.said);
  const top = r.log.filter((x) => x.type === "topoff");
  assert.strictEqual(top.length, 1); assert.deepStrictEqual([top[0].gal, top[0].in], [1, 2], "a \"1\" beside inches is 1 gallon, not a tick");
  assert.ok(/3 Water Changes/.test(r.toast), r.toast);
  r = await run("eu.csv", "Date;Tank;Item;Price;Qty\r\n01.12.2026;Reef 20;A;12,5;1\r\n04.12.2026;Reef 20;D;€ 3,99;1.000\r\n");
  assert.deepStrictEqual(r.log.filter((x) => x.type === "expense").map((x) => [x.what, x.price, x.count]), [["A", 12.5, 1], ["D", 3.99, 1000]], JSON.stringify(r.log));
  // (sweep) a custom value renamed on the tank keeps its key: a column with the new value's name lands on that value's own key
  const wp = [{ k: "c_tannins", name: "Tannins (Old Kit)" }, { k: "c_tannins_2", name: "Tannins" }];
  r = await run("tannins.csv", "Date,Tank,Tannins\r\n12/1/2026,Reef 20,3\r\n", { waterParams: wp });
  const ts = r.log.filter((x) => x.type === "test");
  assert.strictEqual(ts.length, 1, JSON.stringify(r.log)); assert.strictEqual(ts[0].p_c_tannins_2, 3, JSON.stringify(ts[0])); assert.ok(!("p_c_tannins" in ts[0]));
  assert.deepStrictEqual(r.tank.waterParams.map((x) => x.k), ["c_tannins", "c_tannins_2"], "no third value added");
  console.log("test3443: the importer makes one water change from two columns, and Qty follows the file's comma");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
