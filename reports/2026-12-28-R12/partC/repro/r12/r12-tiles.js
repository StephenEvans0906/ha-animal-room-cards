// R12 part C: the animal page's Overview tiles (rapp.js kitTiles) in every state, against the hero, the rows under them
// and Today, with no trip, before a trip, on a Pet Sitter trip (jobs due now, later in the trip, after it, a skipped
// animal) and after it. A check fails when a tile says "With The Sitter" and the hero / its row doesn't (or the other way
// round), when a tile says "Nd Late", or when a tile is colored on the trip.
// Run: REPO=<checkout> node r12-tiles.js   (output OUT/out/r12-tiles.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js"); const { item, seedStore, sleep } = L;
const out = []; let fails = 0; const say = (s) => { out.push(s); console.log(s); };
const check = (ok, s) => { if (!ok) fails++; say(`${ok ? "ok  " : "FAIL"} ${s}`); };
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
const addDays = (d, n) => { const t = new Date(d + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const SIT = "With The Sitter";
// a snake fed `fedAgo` days before today, every 7; Misting every `mist` days last done `mistAgo` ago; a Thermostat every 30
function rex(today, o = {}) {
  const a = { id: "rex", name: "Rex", species: "Ball Python", group: "snake", feedDays: 7, feedMode: "schedule", acquired: "2025-01-01", added: "2025-01-01",
    care: { mist: o.mist || 3 }, careSet: { mist: addDays(today, -(o.mistAgo != null ? o.mistAgo : 1)) },
    gear: [{ name: "Thermostat", every: 30, last: addDays(today, -(o.gearAgo != null ? o.gearAgo : 10)) }], tgt: { tDay: [80, 88] }, updated: 1, v: 1, ...(o.extra || {}) };
  // (a frog: no feeding, weights or targets, so the care and gear tiles show, as r11-tiles' Pip)
  if (o.frog) Object.assign(a, { species: "Dart Frog", group: "amphibian", feedMode: "none", noFeedTracking: true, trackWeight: false, tgt: {} });
  const ent = [];
  if (o.fedAgo != null) ent.push({ id: "f1", animalId: "rex", type: "feed", date: addDays(today, -o.fedAgo), prey: "Small Rat" });
  for (const [t, d, x] of (o.more || [])) ent.push({ id: "e" + ent.length, animalId: "rex", type: t, date: addDays(today, -d), ...(x || {}) });
  return { a, log: ent.map((e, i) => item(`${e.date} · Rex · ${e.type}`, { ...e, sortKey: Date.parse(e.date + "T15:00:00Z") + i, updated: 1, v: 1 }, "u-" + e.id)) };
}
const TODAY = "2026-12-24";
const TRIP = { from: "2026-12-22", to: "2026-12-30" }; // last night away Dec 29, Back Dec 30
const cases = [
  ["no trip: feed due today", TODAY, {}, { fedAgo: 7 }],
  ["no trip: feed tomorrow", TODAY, {}, { fedAgo: 6 }],
  ["no trip: feed in 3d", TODAY, {}, { fedAgo: 4 }],
  ["no trip: feed overdue 5d, misting due today, gear overdue", TODAY, {}, { fedAgo: 12, mistAgo: 3, gearAgo: 33 }],
  ["no trip: never fed", TODAY, {}, {}],
  ["no trip: In Blue 3 days", TODAY, {}, { fedAgo: 10, more: [["blue", 3]] }],
  ["no trip: brumating", TODAY, {}, { fedAgo: 40, more: [["brum", 20, { phase: "start" }]] }],
  ["no trip: Logged, No Schedule", TODAY, {}, { fedAgo: 20, extra: { feedMode: "log" } }],
  ["trip starts Dec 26 (not yet away): feed overdue 5d", TODAY, { sitter: { from: "2026-12-26", to: "2026-12-30" } }, { fedAgo: 12, mistAgo: 3, gearAgo: 33 }],
  ["on the trip: feed, misting and gear due now", TODAY, { sitter: TRIP }, { fedAgo: 12, mistAgo: 3, gearAgo: 33 }],
  ["on the trip: feed due Dec 27, misting Dec 26, gear Dec 29 (later in the trip)", TODAY, { sitter: TRIP }, { fedAgo: 4, mistAgo: 1, gearAgo: 25 }],
  ["on the trip: feed due Dec 30 (Back day), misting Dec 31, gear Jan 5 (after it)", TODAY, { sitter: TRIP }, { fedAgo: 1, mist: 8, mistAgo: 1, gearAgo: 18 }],
  ["on the trip, Rex skipped (not with the sitter): feed overdue 5d", TODAY, { sitter: { ...TRIP, skip: ["rex"] } }, { fedAgo: 12, mistAgo: 3, gearAgo: 33 }],
  ["on the trip, I'm Back pressed early", TODAY, { sitter: TRIP, away: { off: `${TRIP.from}|${TRIP.to}` } }, { fedAgo: 12, mistAgo: 3, gearAgo: 33 }],
  ["back Dec 31: feed due Dec 26, misting Dec 27 and gear Dec 28 came due on the trip", "2026-12-31", { sitter: TRIP }, { fedAgo: 12, mistAgo: 7, gearAgo: 33 }],
  ["back on the Back day Dec 30: feed due Dec 29 on the trip", "2026-12-30", { sitter: TRIP }, { fedAgo: 8, mistAgo: 1, gearAgo: 5 }],
];
for (const c of cases.slice(9, 16)) cases.push([c[0].replace(/^/, "frog, ") , c[1], c[2], { ...c[3], frog: true }]);
cases.push(["frog, no trip: misting due today, gear overdue 3d", TODAY, {}, { mistAgo: 3, gearAgo: 33, frog: true }]);
(async () => {
  for (const [label, today, settings, o] of cases) {
    const { a, log } = rex(today, o);
    const T = await L.boot({ store: seedStore({ animals: [item("Rex", a, "u-rex")], log, settings: { pro: true, ...settings } }), now: Date.parse(today + "T15:00:00") });
    await T.openAnimal("rex"); await sleep(60);
    const tiles = T.$$("#app .k-tiles > *").map((x) => ({ t: sq(x.textContent), c: x.className, label: sq((x.querySelector(".k-tile-l, .k-tile-label") || {}).textContent) }));
    const rows = T.$$("#app .trow").map((x) => sq(x.textContent));
    const hero = sq((T.$("#app .k-hero-st") || {}).textContent);
    await T.tab("today"); const today2 = sq(T.text("#app")).replace(/Log ?Animals.*$/, "");
    say(`== ${label}\n   hero: ${hero}\n   tiles: ${tiles.map((x) => `${x.t} [${x.c}]`).join(" | ")}\n   rows: ${rows.join(" | ")}\n   Today: ${today2.slice(0, 260)}`);
    const tile = (re) => tiles.find((x) => re.test(x.t)) || null;
    const row = (re) => rows.find((x) => re.test(x)) || "";
    for (const x of tiles) check(!/\dd Late/.test(x.t), `no "Nd Late" on a tile: ${x.t}`);
    const fT = tile(/^Feeding/), mT = tile(/^Misting/), gT = tile(/^Gear/);
    if (fT) check(fT.t.includes(SIT) === hero.includes(SIT), `Feeding tile and hero agree on "${SIT}": tile "${fT.t}" · hero "${hero}"`);
    if (fT && /Overdue/.test(hero)) check(/Overdue \d+d/.test(fT.t) && /\blate\b/.test(fT.c), `hero says Overdue, the Feeding tile says Overdue Nd in red: "${fT.t}" [${fT.c}]`);
    if (mT) check(mT.t.includes(SIT) === row(/^Misting/).includes(SIT), `Misting tile and its row agree: tile "${mT.t}" · row "${row(/^Misting/)}"`);
    if (gT) check(gT.t.includes(SIT) === row(/^Thermostat/).includes(SIT), `Gear tile and the Thermostat row agree: tile "${gT.t}" · row "${row(/^Thermostat/)}"`);
    for (const x of tiles) if (x.t.includes(SIT)) check(!/\b(late|warn)\b/.test(x.c), `a "${SIT}" tile is not colored: [${x.c}]`);
    if (T.errors && T.errors.length) check(false, `errors: ${T.errors.join(" / ")}`);
  }
  say(`${fails} FAIL`);
  const OUT = path.join(__dirname, "..", "..", "out"); fs.writeFileSync(path.join(OUT, "r12-tiles.txt"), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
