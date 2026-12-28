// R9 part S (competing inputs): the importer with two columns for one value filled in one row (Water Change % and
// Gallons; Top Off Gallons and Inches). R10: the R9 fix (one water change per row) with the other shapes those columns take.
// Run: REPO=<checkout> node repro/r10s-import-compete2.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r12wS";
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
  const H = "Date,Tank,Water Change (%),Water Change (Gallons),Top Off (Gallons),Top Off (Inches)\r\n";
  // row 1: a tick in the % column and 10 gallons; row 2: 30% and unreadable gallons; row 3: "10 gal" typed in the % column and
  // 5 in the gallons column; row 4: 30% and "2 L"... in gallons; row 5: a percent as a fraction (.3) and 6 gallons (30% of 20)
  await run("compete2.csv", H + "12/1/2026,Reef 20,yes,10,,\r\n12/2/2026,Reef 20,30,lots,,\r\n12/3/2026,Reef 20,10 gal,5,,\r\n12/4/2026,Reef 20,30,6,,\r\n12/5/2026,Reef 20,.3,6,,\r\n");
  // top off: gallons "2 L" beside inches; gallons "1.5" beside inches 3 (16 in tall, 20 gal: 3 in is about 3.8 gal); "x" beside 2 in
  await run("topoff2.csv", H + "12/6/2026,Reef 20,,,2 L,1\r\n12/7/2026,Reef 20,,,1.5,3\r\n12/8/2026,Reef 20,,,x,2\r\n12/9/2026,Reef 20,,,1,0\r\n");
  // two columns both read as a Water Change percent (the mapping guesses), and both as gallons
  await run("twopct.csv", "Date,Tank,Water Change (%),WC %,Water Change (Gallons),Water Changed (Gal)\r\n12/10/2026,Reef 20,30,20,,\r\n12/11/2026,Reef 20,,,4,6\r\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
