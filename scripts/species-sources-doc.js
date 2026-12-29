// Rebuilds docs/launch/species-guide-sources.md from app/www/species-data.js: one line per entry with the pages in its
// src keys, grouped by water and kind. Lines already in the doc are kept as written (their "approximate" marks came from
// the pass that checked them); a new entry is approximate when its sources are fewer than two sites.
// node scripts/species-sources-doc.js  (prints the ids marked approximate, for the report's "Still Approximate" list)
const fs = require("fs");
const path = require("path");
global.window = global;
require(path.join(__dirname, "../app/www/species-data.js"));
require(path.join(__dirname, "../app/www/species.js"));
const S = window.SpeciesData;
const DOC = path.join(__dirname, "../docs/launch/species-guide-sources.md");
const old = fs.readFileSync(DOC, "utf8").split("\n");
const head = old.slice(0, old.findIndex((x) => /^\d+ entries\.$/.test(x)));
const kept = new Map();
for (const x of old) { const m = /^- \*\*.*?`([a-z0-9-]+)`\)/.exec(x); if (m) kept.set(m[1], x); }
const WATER = [["fresh", "Freshwater"], ["brackish", "Brackish"], ["salt", "Saltwater"]];
const KIND = [["Fish", "Fish"], ["Amphibian", "Amphibians"], ["Shrimp", "Shrimp"], ["Snail", "Snails"], ["Crayfish", "Crayfish"], ["Crab", "Crabs"], ["Invert", "Other Invertebrates"], ["Coral", "Corals"]];
const line = (s) => {
  if (kept.has(s.id)) return kept.get(s.id);
  const src = S.sources(s), sites = new Set(s.src.map((k) => k.split(":")[0])).size;
  return `- **${s.n}** (*${s.sci}*, \`${s.id}\`)${sites < 2 ? " *approximate*" : ""}: ${src.sites.map((x) => `[${x.name}](${x.url})`).join(", ")}`;
};
const out = [...head, `${S.list.length} entries.`, ""];
for (const [w, wn] of WATER) for (const [g, gn] of KIND) {
  const L = S.list.filter((s) => (s.w || "fresh") === w && s.g === g).sort((a, b) => a.n.localeCompare(b.n));
  if (!L.length) continue;
  out.push(`## ${wn} ${gn} (${L.length})`, "", ...L.map(line), "");
}
fs.writeFileSync(DOC, out.join("\n").replace(/\n+$/, "\n"));
const approx = out.filter((x) => x.startsWith("- **") && /\*approximate\*/.test(x)).map((x) => /`([a-z0-9-]+)`\)/.exec(x)[1]);
console.log(JSON.stringify(approx));
