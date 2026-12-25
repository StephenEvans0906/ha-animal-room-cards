// Isopod guide v2.1 (test1124): sellers use "Dwarf Striped" without a species, so the name asks which one: Florida Fast
// (Atlantoscia floridana, its v1 alias) or Nagurus cristatus (Dwarf Gray Striped). The full names still link by themselves.
const { check, done, read } = require("./iso-boot.js");
global.window = global;
eval(read("apps/isopod/src/isoguide-data.js"));
eval(read("apps/isopod/src/isoguide.js"));
const G = window.ARC.ISOGUIDE;
for (const q of ["Dwarf Striped", "dwarf striped", "Dwarf Striped Isopods"]) {
  const m = G.match(q), c = (m && m.choices) || [];
  check(!m.id && c.length === 2 && c.includes("atlantoscia-floridana") && c.includes("nagurus-cristatus"), `"${q}" asks: Florida Fast or Nagurus (${JSON.stringify(m)})`);
}
check(G.byId("atlantoscia-floridana").syn.includes("Dwarf Striped") && G.byId("nagurus-cristatus").syn.includes("Dwarf Striped"), "both entries answer to Dwarf Striped");
check(G.match("Dwarf Gray Striped").id === "nagurus-cristatus" && G.match("Florida Fast").id === "atlantoscia-floridana", "the full names still link by themselves");
done("test1124");
