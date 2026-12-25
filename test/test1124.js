// Isopod guide v2.1 (test1124): "Dwarf Striped", the v1 alias of Atlantoscia floridana (Florida Fast), finds it again;
// "Dwarf Gray Striped" still finds Nagurus cristatus.
const { check, done, read } = require("./iso-boot.js");
global.window = global;
eval(read("apps/isopod/src/isoguide-data.js"));
eval(read("apps/isopod/src/isoguide.js"));
const G = window.ARC.ISOGUIDE;
for (const q of ["Dwarf Striped", "dwarf striped", "Dwarf Striped Isopods"]) {
  const m = G.match(q);
  check(m && m.id === "atlantoscia-floridana", `"${q}" finds Florida Fast (${JSON.stringify(m)})`);
}
check(G.byId("atlantoscia-floridana").syn.includes("Dwarf Striped"), "Dwarf Striped is one of its names");
check(G.match("Dwarf Gray Striped").id === "nagurus-cristatus", "Dwarf Gray Striped still finds Nagurus cristatus");
done("test1124");
