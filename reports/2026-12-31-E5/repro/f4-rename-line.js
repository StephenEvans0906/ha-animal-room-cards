// E5 finding (CONFUSING): Edit Bin renames a Line C colony to a Line A name ("Dairy Cow (Line C)" → "Dairy Cow (Line A) #9")
// with no question: its entries move (47 in the purist run), and from then on the Available List, claims and the Split checks read its animals as
// Line A (one list row, one claim pool). A cross ("Line A x C") is refused, and so is a Line box change that would mix.
// Run: REPO=<checkout> node f4-rename-line.js
const L = require("./lib.js"); const { tick } = L;
(async () => {
  const a = await L.boot({ now: "2027-01-05T19:00:00" });
  await L.addColony(a, { name: "Dairy Cow (Line A)", count: 60 });
  await L.addColony(a, { name: "Dairy Cow (Line C)", count: 40 });
  const S = a.w.ARC.ISOSELL, rows = () => S.lines(a.card(), a.card()._model()).map((x) => `${x.line} [${x.bins.map((b) => b.summary).join(" + ")}] ready ${x.ready}`);
  console.log("Available List before:", rows().join("; "));
  const t = await L.editBin(a, "Dairy Cow (Line C)", { name: "Dairy Cow (Line A) #9" });
  console.log(/Renamed/.test(t) ? "BAD " : "ok  ", "Edit Bin rename Line C → a Line A name:", t);
  console.log("Available List after:", rows().join("; "));
  await L.open(a, "Dairy Cow (Line A)"); a.put("#ev", "Split"); await tick(60);
  console.log("Line A's Split › Into now offers:", [...a.$("#fsplit").options].map((o) => o.value).filter((v) => !/^\u0001/.test(v)).join(", "));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
