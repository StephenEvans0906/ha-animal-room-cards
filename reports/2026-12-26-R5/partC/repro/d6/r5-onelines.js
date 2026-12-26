// R5 part C: D6 #12 (One Line Per Bin rule) and #14 (morph subtitle). REPO=<checkout> node r5-onelines.js
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r5wC");
const { boot, tick } = require(path.join(REPO, "test/iso-boot.js"));
const { seed } = require(path.join(REPO, "test/test1350.js"));
const line = (v, w, d) => console.log(`${v.padEnd(5)} ${w}${d ? ` :: ${d}` : ""}`);
(async () => {
  const t = await boot({ freeColonies: 50 }), { w } = t, L = w.IsopodLogic;
  for (const s of ["Line A, Line B", "A/B", "A+B", "A&B", "Line A with Line B", "Line A plus Line B", "Line A vs Line B", "Hybrid", "Mixed Lines", "Line A ✕ Line B", "Line A X Line B", "Line A; Line B", "Line A | Line B", "Line A & B", "Line A or Line B", "AxB", "Line A-Line B cross"]) line(L.twoLines(s) ? "held" : "PASS", `twoLines('${s}')`, String(L.twoLines(s)));
  for (const s of ["Line A", "F2", "High White", "Line 3", "Orange Cream", "Axanthic", "Xmas", "Line A2", "Rex", "Max", "Phoenix"]) line(L.twoLines(s) ? "OVER" : "ok", `one line: twoLines('${s}')`, String(L.twoLines(s)));
  for (const s of ["Dairy Cow (Line A x Line B)", "Dairy Cow x Rubber Ducky", "Rubber Ducky / Dairy Cow", "Dairy Cow Hybrid", "Mixed Isopods", "Box Of Mixed Species", "Cubaris Mix"]) line(L.twoNames(s) ? "held" : "PASS", `twoNames('${s}')`, String(L.twoNames(s)));
  for (const s of ["Xmas Isopods", "Oxford Line", "Ox Bin", "Max's Bin", "Dairy Cow #2", "Magic Potion", "Rex Bin", "Mexican Orange"]) line(L.twoNames(s) ? "OVER" : "ok", `one name: twoNames('${s}')`, String(L.twoNames(s)));
  // Add Species with a cross in the name (isopod_add)
  const r = await w.IsoScripts.runScript(w.IsoApp.store, "isopod_add", { species: "Dairy Cow (Line A x Line B)", count: "5" });
  line(r.ok ? "PASS" : "held", "isopod_add 'Dairy Cow (Line A x Line B)'", JSON.stringify(r));
  // #14: a morph's guide subtitle
  await seed(t, [["isopod_add", { species: "Orange Laevis", count: "5", guide: "laevis-orange" }, "2026-12-01"]]);
  if (t.$("#close")) await t.click("#close"); await t.tab("colonies"); await t.click('[data-open="Orange Laevis"]', 80);
  const pop = (t.$(".modal") || { textContent: "" }).textContent.replace(/\s+/g, " ");
  line(/A morph of Porcellio Laevis/.test(pop) ? "FAIL" : "ok", "#14 morph subtitle", pop.slice(0, 140));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
