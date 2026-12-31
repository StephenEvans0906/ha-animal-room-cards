// E5 finding 1, the importer's way in: two morphs in one sheet with only the species in the Species column ("Orange Dairy
// Cow" and "High White Dairy Cow", both "Porcellio laevis") are both linked to the guide's Porcellio laevis entry, and then
// take splits from each other. Run: REPO=<checkout> node f1b-import-same-guide.js
const L = require("./lib.js"); const { tick } = L;
(async () => {
  const a = await L.boot({ now: "2027-01-05T19:00:00" });
  const csv = "Name,Species,Count\nOrange Dairy Cow,Porcellio laevis,40\nHigh White Dairy Cow,Porcellio laevis,30\n";
  await a.w.IsoApp.importBytes("morphs.csv", new TextEncoder().encode(csv)); await tick(150); a.w.document.getElementById("imgo").click(); await tick(1200);
  console.log("import:", a.toast()); console.log("guides:", a.bins().map((b) => `${b.name} → ${b.d.guide}`).join(", "));
  await L.open(a, "Orange Dairy Cow"); a.put("#ev", "Split"); await tick(60);
  const into = [...a.$("#fsplit").options].map((o) => o.value).filter((v) => !/^\u0001/.test(v)); console.log(into.includes("High White Dairy Cow") ? "BAD " : "ok  ", "Orange Dairy Cow's Split › Into:", into.join(", ") || "(New Bin only)");
  const t = await L.logEv(a, "Orange Dairy Cow", "Split", { qty: 5, into: "High White Dairy Cow" });
  console.log(/Split 5 From Orange Dairy Cow Into High White Dairy Cow/.test(t) ? "BAD " : "ok  ", t);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
