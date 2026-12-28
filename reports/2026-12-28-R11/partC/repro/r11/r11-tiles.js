// R11 part C (new look): the animal page's four Overview tiles (rapp.js kitTiles) against the rows under them and Today,
// in ordinary states and on a Pet Sitter trip ("nothing shows as late while you're away").
// Run: REPO=<checkout> node r11-tiles.js   (output OUT/out/r11-tiles.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js"); const { item, seedStore, sleep } = L;
const out = []; const say = (s) => { out.push(s); console.log(s); };
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
(async () => {
  const rex = { id: "rex", name: "Rex", species: "Ball Python", group: "snake", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", care: { water: 3 }, careSet: { water: "2026-12-10" }, gear: [{ name: "Thermostat", every: 30, last: "2026-11-20" }], tgt: { tDay: [80, 88] }, updated: 1, v: 1 };
  const log = [item("2026-12-10 · Rex · Fed", { id: "f1", animalId: "rex", type: "feed", date: "2026-12-10", prey: "Small Rat", sortKey: Date.parse("2026-12-10T15:00:00Z"), updated: 1, v: 1 }, "u-f1")];
  const frog = { id: "frog", name: "Pip", species: "Dart Frog", group: "amphibian", feedMode: "none", noFeedTracking: true, trackWeight: false, acquired: "2025-01-01", added: "2025-01-01", care: { mist: 1 }, careSet: { mist: "2026-12-18" }, gear: [{ name: "Mister Filter", every: 30, last: "2026-11-20" }], updated: 1, v: 1 };
  for (const [label, settings] of [["frog (no feeding, no weights), no trip", {}], ["frog on a Pet Sitter trip Dec 22 – Dec 30", { sitter: { from: "2026-12-22", to: "2026-12-30" } }]]) {
    const T = await L.boot({ store: seedStore({ animals: [item("Pip", frog, "u-frog")], settings: { pro: true, ...settings } }), now: Date.parse("2026-12-24T15:00:00") });
    await T.openAnimal("frog"); await sleep(60);
    say(`${label}:\n   hero status: ${sq((T.$("#app .k-hero-st") || {}).textContent)}\n   tiles: ${T.$$("#app .k-tiles > *").map((x) => `${sq(x.textContent)} [${x.className}]`).join(" | ")}\n   rows: ${T.$$("#app .trow").map((x) => sq(x.textContent)).join(" | ")}`);
  }
  for (const [label, settings] of [["no trip", {}], ["on a Pet Sitter trip Dec 22 – Dec 30", { sitter: { from: "2026-12-22", to: "2026-12-30" } }], ]) {
    const T = await L.boot({ store: seedStore({ animals: [item("Rex", rex, "u-rex")], log, settings: { pro: true, ...settings } }), now: Date.parse("2026-12-24T15:00:00") });
    await T.openAnimal("rex"); await sleep(60);
    const tiles = T.$$("#app .k-tiles > *").map((x) => `${sq(x.textContent)} [${x.className}]`);
    const rows = T.$$("#app .trow").map((x) => sq(x.textContent));
    const hero = sq((T.$("#app .k-hero-st") || {}).textContent);
    await T.tab("today"); const today = sq(T.text("#app")).replace(/Log ?Animals.*$/, "");
    say(`${label}:\n   hero status: ${hero}\n   tiles: ${tiles.join(" | ")}\n   rows under them: ${rows.join(" | ")}\n   Today: ${today.slice(0, 300)}`);
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.writeFileSync(path.join(OUT, "r11-tiles.txt"), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
