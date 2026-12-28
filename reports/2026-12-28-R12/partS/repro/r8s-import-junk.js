// R8 part S (class: junk that gets through, and two readers for one value: the comma rule) in Siphon's spreadsheet
// importer, column by column: Price, Qty / Count, Fed, Time, Water Change (%), Tank Size, Livestock Name, Other Number,
// and the decimal comma in a European file (semicolons, "12,50") for the money and count columns too (R7 made the
// gallons / inches columns follow the column's decimal comma). For each file: the column mapping, the check's summary
// and "Left Out" list, the toast, and every saved entry (the fields that matter).
// Run: REPO=<checkout> node repro/r8s-import-junk.js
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
  // money and counts in a European file: every other number column follows the decimal comma since R7
  await run("eu-money.csv", "Datum;Tank;Item;Price;Qty;pH\r\n01.12.2026;Reef 20;Clownfish;12,50;2;7,2\r\n02.12.2026;Reef 20;Coral;1.234,50;1;7,4\r\n03.12.2026;Reef 20;Snails;7,5;3;7,3\r\n");
  // money junk in a period file
  await run("money-junk.csv", "Date,Tank,Item,Price,Qty\r\n12/1/2026,Reef 20,Clownfish,\"12,50\",2\r\n12/2/2026,Reef 20,Coral,€5,1\r\n12/3/2026,Reef 20,Snails,1e3,1\r\n12/4/2026,Reef 20,Gobies,-5,1\r\n12/5/2026,Reef 20,Shrimp,$5.999,1\r\n12/6/2026,Reef 20,Plants,½,1\r\n12/7/2026,Reef 20,Rock,5 dollars,1\r\n");
  await run("count-junk.csv", "Date,Tank,Item,Price,Qty\r\n12/1/2026,Reef 20,Clownfish,5,1e3\r\n12/2/2026,Reef 20,Coral,5,2.5\r\n12/3/2026,Reef 20,Snails,5,\"1,5\"\r\n12/4/2026,Reef 20,Gobies,5,0\r\n12/5/2026,Reef 20,Shrimp,5,12 adults\r\n12/6/2026,Reef 20,Plants,5,½\r\n12/7/2026,Reef 20,Rock,5,-2\r\n");
  // livestock counts (no price: Added / Count rows)
  await run("live-junk.csv", "Date,Tank,Livestock Name,Count\r\n12/1/2026,Reef 20,Otos,1e3\r\n12/2/2026,Reef 20,Otos,2.5\r\n12/3/2026,Reef 20,Otos,\"1,5\"\r\n12/4/2026,Reef 20,🐟,3\r\n12/5/2026,Reef 20,   ,3\r\n12/6/2026,Reef 20,Otos,lots\r\n");
  await run("time-wc-fed.csv", "Date,Time,Tank,Water Change (%),Fed,pH\r\n12/1/2026,7:45 PM,Reef 20,30%,yes,7.0\r\n12/2/2026,25:00,Reef 20,150,2x,7.1\r\n12/3/2026,abc,Reef 20,0.3,0,7.2\r\n12/4/2026,07:45:30,Reef 20,0,no,7.3\r\n12/5/2026,19h45,Reef 20,\"30,5\",Flakes,7.4\r\n");
  await run("eu-wc.csv", "Datum;Tank;Wasserwechsel (%);pH\r\n01.12.2026;Reef 20;30,5;7,2\r\n02.12.2026;Reef 20;25;7,4\r\n");
  await run("custom-num.csv", "Date,Tank,ORP,Copper\r\n12/1/2026,Reef 20,\"1,5\",abc\r\n12/2/2026,Reef 20,-5,1e3\r\n12/3/2026,Reef 20,350,0.1\r\n");
  await run("eu-custom.csv", "Datum;Tank;ORP;Kupfer\r\n01.12.2026;Reef 20;350,5;0,1\r\n02.12.2026;Reef 20;1.250,5;0,2\r\n");
  await run("size-col.csv", "Date,Tank,Tank Size,pH\r\n12/1/2026,Reef 20,40g Breeder,7.0\r\n12/1/2026,Big One,\"1,5 gal\",7.0\r\n12/1/2026,Bowl,abc,7.0\r\n12/1/2026,Huge,999999 gal,7.0\r\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
