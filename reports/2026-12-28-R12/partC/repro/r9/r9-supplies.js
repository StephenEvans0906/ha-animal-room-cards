// R9 part C: R8 #17 re-check: a supply counted 0 and marked Low, and one expiring in 20 days, in Corkbark and on the card.
// Run: REPO=<checkout> node r9-supplies.js   (output OUT/out/r9-supplies.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const CR = require("../card-rig.js");
const { item, seedStore } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
(async () => {
  for (const [label, s] of [["counted 0, level low", { id: "s1", name: "Calcium", qty: 0, low: 1, level: "low" }], ["expires in 20 days", { id: "s2", name: "Cypress Mulch", qty: 3, low: 1, level: "ok", expires: "2027-01-13" }], ["count 5, Low At 1, level low", { id: "s3", name: "Paper Towels", qty: 5, low: 1, level: "low" }]]) {
    const T = await L.boot({ store: seedStore({ supplies: [item(s.name, s, "u-" + s.id)], settings: { pro: true } }) });
    const m = (T.R.model.supplies || [])[0] || {}; const today = (T.R.model.todayRows || []).filter((r) => r.kind === "supply").map((r) => r.text);
    const h = CR.make({ "todo.reptile_supplies": [{ uid: "u-" + s.id, summary: s.name, description: s }] }, { config: { supplies: "todo.reptile_supplies" } }); await h.ready();
    const txt = h.text();
    say(`${label}: Corkbark level ${m.level} · Today ${J(today)} · card header/badges ${J((txt.match(/\d+ Suppl[a-z]+ (Low|Out|Expiring)[^·]*/g) || []).slice(0, 2))} · card mentions ${J(["Out", "Low", "Expiring"].filter((w) => new RegExp(`\\b${w}\\b`).test(txt)))}`);
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r9-supplies.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
