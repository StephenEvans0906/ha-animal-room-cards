// R13a, class of E5 #1 / #8 (Leaflitter lines never mix, owner's rule): (1) Edit Bin's rename into another line asks once
// (E5 #8 fix); what does the second Save do? (2) a rename into another species' name (Dairy Cow → "Rubber Ducky #2" while
// a Rubber Ducky bin exists). (3) Import A Spreadsheet: a "Dairy Cow" row whose species is Cubaris when a Dairy Cow bin is on
// the phone. Uses E5's harness (../e5/repro/lib.js). Run: REPO=<checkout> node leaf-rename-import.js  (works on 9be7746 too)
const L = require("../e5/repro/lib.js"); const { tick } = L;
(async () => {
  const a = await L.boot({ now: "2027-01-05T19:00:00" });
  await L.addColony(a, { name: "Dairy Cow (Line A)", count: 60 });
  await L.addColony(a, { name: "Dairy Cow (Line C)", count: 40 });
  await L.addColony(a, { name: "Rubber Ducky", count: 20 });
  await L.addColony(a, { name: "Zebra", count: 30 });
  const S = a.w.ARC.ISOSELL, rows = () => S.lines(a.card(), a.card()._model()).map((x) => `${x.line} [${x.bins.map((b) => b.summary).join(" + ")}]`);
  const twice = async (name, to) => {
    await L.open(a, name); a.$("#editbtn").click(); await tick(120); a.put(a.$("#ed_name"), to);
    await a.click("#edsave", 400); const t1 = a.toast(); await a.click("#edsave", 400); const t2 = a.toast(); await L.closeAll(a); return [t1, t2];
  };
  const [r1, r2] = await twice("Dairy Cow (Line C)", "Dairy Cow (Line A) #9");
  console.log("rename Line C → 'Dairy Cow (Line A) #9': 1st Save:", r1, "| 2nd Save:", r2);
  console.log("Available List rows after:", rows().join("; "));
  const LG = a.w.IsopodLogic, k = (n) => { const b = a.bins().find((x) => x.name === n); return b ? LG.binKey(n, b.d) : null; };
  const mixed = a.bins().some((b) => b.name === "Dairy Cow (Line A) #9") && LG.sameLine(k("Dairy Cow (Line A)"), k("Dairy Cow (Line A) #9"));
  console.log(`${mixed ? "✗" : "✓"} Line C's 40 animals don't become Line A after two Saves (sameLine: ${mixed})`);
  console.log("lineIssues after:", JSON.stringify(a.w.IsoApp.lineIssues(a.lists().tanks, a.lists().log)));
  const [s1, s2] = await twice("Zebra", "Rubber Ducky #2");
  console.log("rename Zebra → 'Rubber Ducky #2': 1st Save:", s1, "| 2nd Save:", s2);
  const mixed2 = a.bins().some((b) => b.name === "Rubber Ducky #2") && LG.sameLine(k("Rubber Ducky"), k("Rubber Ducky #2"));
  console.log(`${mixed2 ? "✗" : "✓"} a Zebra (Armadillidium maculatum) bin doesn't become a Rubber Ducky line bin (sameLine: ${mixed2}); bins: ${a.bins().map((b) => `${b.name}:${b.d.guide || "-"}`).join(", ")}`);
  const csv = "Name,Species,Count\nRubber Ducky,Porcellio laevis,15\n";
  await a.w.IsoApp.importBytes("more.csv", new TextEncoder().encode(csv)); await tick(150);
  const pv = (a.$("#ov") || a.w.document.body).textContent.replace(/\s+/g, " ");
  console.log("import preview, 'Rubber Ducky' row with species Porcellio laevis:", pv.slice(0, 300));
  if (a.$("#imgo")) { a.$("#imgo").click(); await tick(1200); }
  console.log("import:", a.toast(), "· bins:", a.bins().map((b) => `${b.name} ${b.d.count} ${b.d.guide || "-"}`).join(", "));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
