// D9 (tests 3190-3202): Corkbark records in the shapes older builds, the first Reptiles dashboard card and Home Assistant's
// chat wrote (from Duet's D9 part C, oldseed.js), plus helpers to open a sheet by its data-act, take a snapshot of the
// lists and say which records changed.
const { boot, sleep } = require("./reptile-app-rig.js");
const J = JSON.stringify;
const item = (summary, d, uid) => ({ uid, summary, status: "needs_action", description: typeof d === "string" ? d : J(d) });
const sk = (d, n) => Date.parse(d + "T15:00:00Z") + n;
const ANIMALS = () => [
  // the first dashboard card (2458d63, Dec 8): every box free text, price "$" stripped but kept as text, Feeds Every as a
  // string, sex typed, temps / humidity as text, no `v` / `updated`
  item("Loki", { id: "loki", name: "Loki", species: "ball python", sex: "male", prey: "f/t small rat", feedDays: "7", price: "150", acquired: "Spring 2024", tempDay: "88-90°F warm hide", tempNight: "75-78°F", humidity: "55-65%", enclosure: "4x2x2 PVC", morph: "pastel enchi", hets: "het pied 66%", lineage: "NERD x local", source: "Repticon Phoenix", notes: "Eats every Saturday.\nShy at night.", preyPct: ["10", "15"], freezerItem: "small_rat" }, "o-loki"),
  // the HA chat through reptile_update (any `changes`): no id, no v, Feeds Every in words, short sex, other date shapes,
  // a stage typed as text, targets as text, care as strings, quarantine typed with words
  item("Betty", { name: "Betty", species: "Carpet Python", sex: "F", feedDays: "every 10 days", acquired: "10/15/2026", hatched: "2024", stage: "Adult", tgt: { tDay: "84-88", rhDay: ["60", "80"], tNight: [72, "76"] }, care: { mist: "2", water: "3", spot: null }, qSince: "12/01/2026", qDays: "60 days", morph: "Jungle Jaguar" }, "o-betty"),
  // the dashboard card's own Edit (R4 onward): gear with kind and every: null, a gear with no last date, prey % as text,
  // Feeds Every 0 (the old "no schedule"), a freezer item that was deleted since, hours as strings
  item("Kyle", { id: "kyle", name: "Kyle", species: "Veiled Chameleon", sex: "Male", feedDays: 0, preyPct: "10-15%", freezerItem: "gone_item", gear: [{ name: "UVB Bulb", kind: "uvb", every: null, last: "2026-06-01" }, { name: "Mister Filter", kind: "other", every: 90 }, { name: "Heat Lamp", kind: "heat", every: null }], tgt: { tDay: [75, 85], dayStart: "7", dayEnd: "19" }, encType: "Screen", encSize: "48x24x48 in", updated: 5, v: 3 }, "o-kyle"),
  // an older Corkbark build (Dec 24, before feed modes): noFeedTracking as the only switch, counts null, trackWeight unset
  item("Snakey", { id: "gtp", name: "Snakey", species: "Green Tree Python", sex: "Unknown", feedDays: "10-14", noFeedTracking: false, prey: "Weaned Rat", acquired: "2026-10-01", hatched: "2025-03-01", group: "snake", careOwn: [{ k: "own_perch", name: "perch check", every: "14" }], care: { own_perch: "14", water: 3 }, gear: [{ name: "Thermostat", every: "365", last: "2026-01-01" }], updated: 9, v: 2 }, "o-snakey"),
  // an animal with no species, no stage, an id that is a number, and `v` missing
  item("Mystery", { id: 42, name: "Mystery", feedDays: "14", acquired: "2026-12-01T09:00:00", sex: "female" }, "o-myst"),
];
const LOG = () => [
  item("12/20/2026 · Loki · Weighed · 1500 g", { id: "x1", animalId: "loki", type: "weight", grams: "1500", date: "12/20/2026", ts: 11 }, "ol-1"),
  item("2026-12-18 · Loki · Fed · Small Rat", { id: "x2", animalId: "loki", type: "feed", prey: "Small Rat", preyG: "40", count: null, date: "2026-12-18", sortKey: "1734541200000", ts: 12 }, "ol-2"),
  item("2026-12-15 · Loki · Shed · sections", { id: "x3", animalId: "loki", type: "shed", quality: "sections", date: "2026-12-15", sortKey: sk("2026-12-15", 3), ts: 13 }, "ol-3"),
  item("2026-12-16 · Betty · Temp / RH", { id: "x4", animalId: "betty", type: "reading", tempF: "88", rh: "60%", date: "2026-12-16", sortKey: sk("2026-12-16", 4), ts: 14 }, "ol-4"),
  item("2026-12-12 · General · Sale · 2 hatchlings", { id: "x5", type: "sale", what: "hatchlings", price: "100", count: "2", fee: null, buyer: "sam", cat: "Animal", date: "2026-12-12", sortKey: sk("2026-12-12", 5), ts: 15 }, "ol-5"),
  item("2026-12-01 · Freezer · Bought 10 · Small Rat · $20", { id: "x6", type: "freezer", item: "small_rat", kind: "buy", qty: "10", price: "20", date: "2026-12-01", sortKey: sk("2026-12-01", 6), ts: 16 }, "ol-6"),
  item("2026-12-13 · Loki · Medication · Baytril", { id: "x7", animalId: "loki", type: "med", what: "Baytril", doseMl: "0.2", days: "7", date: "2026-12-13", sortKey: sk("2026-12-13", 7), ts: 17 }, "ol-7"),
  item("2026-12-19 · Snakey · Fed", { animalId: "gtp", type: "feed", prey: "Weaned Rat", date: "2026-12-19", ts: 18 }, "ol-8"),
  item("2026-12-10 · Snakey · Shed · retained", { id: "x9", animalId: "gtp", type: "shed", quality: "retained", date: "2026-12-10", sortKey: sk("2026-12-10", 9), ts: 19 }, "ol-9"),
  item("Dec 21 · Kyle · Weighed", { id: "x10", animalId: "kyle", type: "weight", grams: "52g", date: "Dec 21, 2026", ts: 20 }, "ol-10"),
  item("2026-12-22 · Mystery · Fed", { id: "x11", animalId: 42, type: "feed", date: "2026-12-22", sortKey: sk("2026-12-22", 11), ts: 21 }, "ol-11"),
];
const FREEZER = () => [
  item("Small Rat", { id: "small_rat", name: "small rat", low: "2", grams: "40", unitCost: "2.00" }, "of-1"),
  item("Weaned Rat", { name: "Weaned Rat", low: null, grams: "30g" }, "of-2"),
];
const SUPPLIES = () => [
  item("Repashy Calcium Plus", { id: "calcium", name: "Repashy Calcium Plus", qty: "3", unit: "jars", lowAt: "1", expires: "06/2027" }, "os-1"),
  item("Cypress Mulch", { id: "mulch", name: "Cypress Mulch", level: "Low", expires: "2027-01-15" }, "os-2"),
];
const SETTINGS = () => ({ pro: true, feedDay: "6", payday: "12/19/2026", payEvery: "14", retryDays: "4", maint: { days: ["1", "5"], mode: "Closest" }, sitter: { from: "2026-12-28", to: "2027-01-03", notes: "Door code 1234", vet: { name: "Dr Lee", phone: "555 0100" } } });

const store = (o = {}) => ({ "reptileroom/animals.json": J(o.animals || ANIMALS()), "reptileroom/log.json": J(o.log || LOG()), "reptileroom/freezer.json": J(o.freezer || FREEZER()), "reptileroom/supplies.json": J(o.supplies || SUPPLIES()), "reptileroom/deleted.json": "[]", "reptileroom/settings.json": J(o.settings || SETTINGS()) });
// a tap on any data-act (the app delegates taps by data-act)
async function act(T, a, data = {}, ms = 60) {
  const b = T.w.document.createElement("button"); b.type = "button"; b.dataset.act = a;
  Object.entries(data).forEach(([k, v]) => { b.dataset[k] = v; });
  (T.w.document.getElementById("app") || T.w.document.body).appendChild(b); b.click(); b.remove(); await sleep(ms);
}
const snap = (T) => JSON.parse(J(T.R.db.lists));
// the records that changed between two snapshots: [{list, uid, before, after}]
function diff(a, b) {
  const out = [];
  for (const l of Object.keys(b)) {
    const A = new Map((a[l] || []).map((x) => [x.uid, x]));
    for (const x of b[l]) { const y = A.get(x.uid); if (!y || y.description !== x.description || y.summary !== x.summary) out.push({ list: l, uid: x.uid, before: y ? JSON.parse(y.description) : null, after: JSON.parse(x.description) }); }
    for (const y of a[l] || []) if (!b[l].some((x) => x.uid === y.uid)) out.push({ list: l, uid: y.uid, before: JSON.parse(y.description), after: null });
  }
  return out;
}
// the fields that differ (updated / v left out)
const fields = (c) => [...new Set([...Object.keys(c.before || {}), ...Object.keys(c.after || {})])].filter((k) => k !== "updated" && k !== "v" && J((c.before || {})[k]) !== J((c.after || {})[k]));
const sherr = (T) => { const e = T.$("#sherr"); return e && !e.classList.contains("hidden") ? e.textContent.trim() : ""; };
const rec = (T, list, uid) => JSON.parse(T.R.db.lists[list].find((x) => x.uid === uid).description);
// open a sheet, optionally change it, tap Save: {err, toast, ch}
async function saveVia(T, a, data, change) {
  await act(T, "close"); await act(T, a, data, 80);
  if (change) await change(T);
  const s0 = snap(T); T.$('#sheethost [data-act="save"]').click(); await sleep(120);
  return { err: sherr(T), toast: T.toast(), ch: diff(s0, snap(T)) };
}
const bootOld = (o, now) => boot(store(o), now);
module.exports = { J, item, ANIMALS, LOG, FREEZER, SUPPLIES, SETTINGS, store, act, snap, diff, fields, sherr, rec, saveVia, bootOld, boot, sleep };
