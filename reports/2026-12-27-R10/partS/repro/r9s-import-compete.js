// R9 part S (competing inputs): the importer with two columns for one value filled in one row (Water Change % and
// Gallons; Top Off Gallons and Inches). Run: REPO=<checkout> node repro/r9s-import-compete.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r10wS";
const { bootApp, rec } = require(path.join(REPO, "test/import-rig.js"));
const KEYS = ["date", "type", "pct", "gal", "in", "what", "count", "price", "cat", "seller", "note", "time", "amount", "unit"];
async function run(name, csv) {
  const T = [rec("Reef 20", { id: "reef-20", name: "Reef 20", group: "Fish", size: "20 gal", volume: 20, dimL: 24, dimW: 12, dimH: 16, livestock: [{ name: "Ember Tetras", count: 12 }] })];
  const h = await bootApp({ "fishroom/tanks.json": JSON.stringify(T) });
  await h.open(name, csv);
  const out = [`\n## ${name}`, "file: " + JSON.stringify(csv.split(/\r?\n/).slice(0, 8))];
  out.push("mapping: " + [...h.w.document.querySelectorAll(".sicols label")].map((l) => `${l.firstChild.textContent} → ${h.$(l.getAttribute("for")).value}`).join(" | "));
  await h.check();
  out.push("summary: " + (h.$("si_sum") && h.$("si_sum").textContent));
  out.push("problems: " + (h.$("si_problems") && h.$("si_problems").textContent));
  out.push("skipped: " + (h.$("si_skipped") && h.$("si_skipped").textContent));
  if (h.$("si_warn")) out.push("warn: " + h.$("si_warn").textContent);
  if (h.$("si_go")) await h.go();
  out.push("toast: " + h.toast());
  for (const d of h.log()) out.push("entry: " + JSON.stringify(Object.fromEntries(Object.entries(d).filter(([k]) => KEYS.includes(k) || /^p_/.test(k) || k === "extra"))));
  for (const t of h.tanks()) out.push("tank after: " + JSON.stringify({ name: t.name, size: t.size, volume: t.volume, livestock: t.livestock, waterParams: t.waterParams }));
  console.log(out.join("\n"));
  h.w.close();
}
(async () => {
  // competing inputs in one row: Water Change % and Gallons; Top Off Gallons and Inches
  await run("compete.csv", "Date,Tank,Water Change (%),Water Change (Gallons),Top Off (Gallons),Top Off (Inches)\r\n12/1/2026,Reef 20,30,10,,\r\n12/2/2026,Reef 20,,,1,2\r\n12/3/2026,Reef 20,50,,,\r\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
