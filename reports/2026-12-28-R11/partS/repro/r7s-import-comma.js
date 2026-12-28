// R7 part S (class: two readers for one value: the comma rule in the importer). A European file (semicolons, decimal commas
// all through it) with pH, Water Change (Gallons), Top Off (Gallons) and Top Off (Inches) columns. The pH column reads
// "7,2" as 7.2; the gallons and inches columns are read without the file's decimal-comma setting.
// Run: REPO=<checkout> node repro/r7s-import-comma.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r11wS";
const { bootApp, rec } = require(path.join(REPO, "test/import-rig.js"));
const KEYS = ["date", "type", "pct", "gal", "in", "note", "extra"];
async function run(name, csv) {
  const T = [rec("Reef 20", { id: "reef-20", name: "Reef 20", group: "Fish", size: "20 gal", volume: 20, dimL: 24, dimW: 12, dimH: 16, livestock: [] })];
  const h = await bootApp({ "fishroom/tanks.json": JSON.stringify(T) });
  await h.open(name, csv);
  console.log(`\n## ${name}`);
  console.log("mapping:", [...h.w.document.querySelectorAll(".sicols label")].map((l) => `${l.firstChild.textContent} → ${h.$(l.getAttribute("for")).value}`).join(" | "));
  await h.check();
  console.log("summary:", h.$("si_sum") && h.$("si_sum").textContent);
  console.log("problems:", h.$("si_problems") && h.$("si_problems").textContent);
  if (h.$("si_go")) await h.go();
  console.log("toast:", h.toast());
  for (const d of h.log()) console.log("entry:", JSON.stringify(Object.fromEntries(Object.entries(d).filter(([k]) => KEYS.includes(k) || /^p_/.test(k)))));
  h.w.close();
}
(async () => {
  await run("europe.csv", "Date;Tank;pH;Water Change (Gallons);Top Off (Gallons);Top Off (Inches)\r\n01.12.2026;Reef 20;7,2;5,5;1,5;\r\n02.12.2026;Reef 20;7,4;;;0,5\r\n");
  await run("comma-only-col.csv", "Date,Tank,Top Off (Gallons)\r\n12/1/2026,Reef 20,\"1,5\"\r\n12/2/2026,Reef 20,\"0,5\"\r\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
