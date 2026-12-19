// N1R: a few more parser edges: a real numbered list to 12, list numbers after a section, "Oct." ending a sentence
const L = require("./lib.js");
(async () => {
  const h = await L.boot({ tanks: [] }); const pp = h.w.__T.parsePlantNote;
  const show = (n) => console.log(`${JSON.stringify(n).slice(0, 90)}\n   -> ${JSON.stringify(pp(n).map((p) => p.name + (p.cells.length ? `[${p.cells.join("")}]` : "") + (p.note ? ` (${p.note})` : "")))}`);
  show(Array.from({ length: 12 }, (_, i) => `${i + 1}. Plant ${String.fromCharCode(65 + i)}`).join("\n"));
  show("Back:\n1. Rotala\n2. Ludwigia\nFront:\n1. Monte Carlo\n2. Dwarf sag");
  show("Bought in Oct. Rotala grows fast. Ludwigia");
  show("Rotala 2. Ludwigia");
  show("Hygrophila 'Araguaia' 2.0, Rotala 1.5 inch");
  show("R. rotundifolia 'H'ra'; L. palustris");
  process.exit(0);
})();
