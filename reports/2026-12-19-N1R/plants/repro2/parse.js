// N1R: 20 more messy Plants notes (new ones, not the N1 16) through the card's own parsePlantNote (read from the card in
// jsdom; the harness only exposes it). For each: what the review would list, and the expected reading.
const L = require("./lib.js");
const fs = require("fs");
const NOTES = require("./notes20.js");
(async () => {
  const h = await L.boot({ tanks: [] });
  const pp = h.w.__T.parsePlantNote, out = [];
  let good = 0;
  for (const [k, note, want] of NOTES) {
    const got = pp(note), names = got.map((p) => p.name);
    const pass = L.J(names) === L.J(want);
    if (pass) good++;
    out.push(`== ${k} ${pass ? "OK  " : "DIFF"}  ${L.J(note).slice(0, 110)}`);
    out.push(`   got : ${got.map((p) => `${L.J(p.name)}[${p.cells.join("")}|${p.tags.join(",")}]${p.note ? ` note=${L.J(p.note)}` : ""}${p.added ? ` added=${p.added}` : ""}`).join("  ")}`);
    if (!pass) out.push(`   want: ${L.J(want)}`);
  }
  out.push(`\n${good} of ${NOTES.length} read as a person would expect`);
  fs.writeFileSync(__dirname + "/out/out-parse.txt", out.join("\n") + "\n"); console.log(out.join("\n")); process.exit(0);
})();
