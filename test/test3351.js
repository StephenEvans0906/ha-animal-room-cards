// R7 finding 20 (Siphon importer, the comma rule): Water Change / Top Off gallons and Top Off inches follow the column's
// decimal comma like the test columns do ("5,5" in a decimal-comma file is 5.5); in a column that uses periods a "1,5"
// is listed at the check as "Use A Period For Decimals (3.5)", never kept silently as a note.
const assert = require("assert");
const { bootApp, rec } = require("./import-rig.js");
const T = () => JSON.stringify([rec("Reef 20", { id: "reef-20", name: "Reef 20", group: "Fish", size: "20 gal", volume: 20, dimL: 24, dimW: 12, dimH: 16, livestock: [] })]);
async function run(name, csv) {
  const h = await bootApp({ "fishroom/tanks.json": T() });
  await h.open(name, csv); await h.check();
  const problems = h.$("si_problems") ? h.$("si_problems").textContent : "";
  if (h.$("si_go")) await h.go();
  const log = h.log(); h.w.close();
  return { problems, log };
}
(async () => {
  let r = await run("europe.csv", "Date;Tank;pH;Water Change (Gallons);Top Off (Gallons);Top Off (Inches)\r\n01.12.2026;Reef 20;7,2;5,5;1,5;\r\n02.12.2026;Reef 20;7,4;;;0,5\r\n");
  assert.ok(!r.problems, r.problems);
  const wc = r.log.find((d) => d.type === "wc"), tops = r.log.filter((d) => d.type === "topoff");
  assert.ok(wc && wc.pct === 28 && !/5,5/.test(wc.note || ""), JSON.stringify(wc));
  assert.deepStrictEqual(tops.map((d) => [d.gal, d.in]), [[1.5, undefined], [undefined, 0.5]], JSON.stringify(tops));
  r = await run("comma-only.csv", "Date,Tank,Top Off (Gallons)\r\n12/1/2026,Reef 20,\"1,5\"\r\n12/2/2026,Reef 20,\"0,5\"\r\n");
  assert.deepStrictEqual(r.log.map((d) => d.gal), [1.5, 0.5]);
  r = await run("mixed.csv", "Date,Tank,Top Off (Gallons),Top Off (Inches),Water Change (Gallons)\r\n12/1/2026,Reef 20,1.5,0.5,2.5\r\n12/2/2026,Reef 20,\"1,5\",\"0,5\",\"5,5\"\r\n");
  for (const c of ['Top Off (Gallons) "1,5"', 'Top Off (Inches) "0,5"', 'Water Change (Gallons) "5,5"']) assert.ok(r.problems.includes(`${c} Use A Period For Decimals (3.5)`), r.problems);
  assert.ok(!r.log.some((d) => /,5/.test(d.note || "")), "never kept as a note");
  console.log("test3351 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
