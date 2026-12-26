// R5 check of D4 #4's Corkbark half: a semicolon weight file. With decimal commas elsewhere in the file, "1.250" is
// 1250 g; a file whose only number is "1.250" (no comma anywhere) is ambiguous and is read as 1.25 g (shown 1.3 g),
// the same rule as Siphon's (importer.js analyze: semicolons, dots <= decimal commas). Pure: rimport.js analyze + plan.
// Run: REPO=<checkout> node corkbark-thousands-dot.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r5wB";
const X = require(path.join(REPO, "app/www/importer.js")), IM = require(path.join(REPO, "apps/reptile/www/rimport.js"));
const pa = (text) => { const an = IM.analyze({ name: "f", rows: X.parseDelimited(text).rows }, X); return an.ok ? IM.plan(an, { X, M: null, existing: { animals: [], log: [] }, today: "2026-12-24", animal: { id: "rex", name: "Rex" } }).entries.map((e) => `${e.date} ${e.grams} g`) : an.error; };
for (const [label, t] of [
  ["only 1.250", "Name;Date;Weight (g)\nRex;20.12.2026;1.250\n"],
  ["1.250 and 1262,5", "Name;Date;Weight (g)\nRex;20.12.2026;1.250\nRex;21.12.2026;1262,5\n"],
  ["1.250 and 1.262 and 1250,5", "Name;Date;Weight (g)\nRex;19.12.2026;1.250\nRex;20.12.2026;1.262\nRex;21.12.2026;1250,5\n"],
]) console.log(`${label}: ${JSON.stringify(pa(t))}`);
