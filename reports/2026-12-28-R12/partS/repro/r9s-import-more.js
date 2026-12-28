// R9 part S (junk that gets through; two readers for the comma rule): more Price, Qty, Count and Tank Size shapes in the
// Siphon importer after the R8 fixes (exponents refused, Price follows the decimal comma, "1,5 gal" saved as 1.5).
// Run: REPO=<checkout> node repro/r9s-import-more.js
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
  await run("price-shapes.csv", "Date,Tank,Item,Price,Qty\r\n12/1/2026,Reef 20,A Range,5-10,1\r\n12/2/2026,Reef 20,B Spaced,$ 5 - $ 10,1\r\n12/3/2026,Reef 20,C Thousands,\"1,234\",1\r\n12/4/2026,Reef 20,D Dot3,1.234,1\r\n12/5/2026,Reef 20,E Usd,5 USD,1\r\n12/6/2026,Reef 20,F Zero,0,1\r\n12/7/2026,Reef 20,G Each,5 each,2\r\n");
  await run("price-mixed.csv", "Date,Tank,Item,Price,Qty\r\n12/1/2026,Reef 20,A,\"12,50\",1\r\n12/2/2026,Reef 20,B,5.25,1\r\n12/3/2026,Reef 20,C,7,1\r\n");
  await run("eu-price-de.csv", "Datum;Tank;Item;Preis;Anzahl\r\n01.12.2026;Reef 20;A;12,50;2\r\n");
  await run("eu-price-more.csv", "Date;Tank;Item;Price;Qty\r\n01.12.2026;Reef 20;A;1.234;1\r\n02.12.2026;Reef 20;B;12,5;1\r\n03.12.2026;Reef 20;C;1.000,00;1\r\n04.12.2026;Reef 20;D;€ 3,99;1.000\r\n");
  await run("count-more.csv", "Date,Tank,Livestock Name,Count\r\n12/1/2026,Reef 20,Otos,\"1,000\"\r\n12/2/2026,Reef 20,Neons,12 fish\r\n12/3/2026,Reef 20,Guppies,~20\r\n12/4/2026,Reef 20,Snails,1.0\r\n");
  await run("size-more.csv", "Date,Tank,Tank Size,pH\r\n12/1/2026,One,\"1,500 gal\",7.0\r\n12/1/2026,Two,75 litres,7.0\r\n12/1/2026,Three,\"1,5 l\",7.0\r\n12/1/2026,Four,20L,7.0\r\n12/1/2026,Five,0.5 gal,7.0\r\n12/1/2026,Six,36x18x16,7.0\r\n");
  const L = "x".repeat(3000);
  await run("long-text.csv", `Date,Tank,Item,Price,Qty,From,Category,Note\r\n12/1/2026,Reef 20,${L},5,1,${L},${L},${L}\r\n`);
  await run("long-live.csv", `Date,Tank,Livestock Name,Count\r\n12/1/2026,Reef 20,${L},3\r\n12/2/2026,${L},Otos,3\r\n`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
