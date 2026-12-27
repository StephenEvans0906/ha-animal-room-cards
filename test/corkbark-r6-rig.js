// R6 (tests 3270-3279): Corkbark records for the Edit sheets D9 didn't open (from Duet's R6 part C r6-nochange.js):
// breeding entries in old shapes (a "10/05/2026" pairing, a Lock with "rex" typed, an HA-chat clutch with "88°F"),
// bulbs with an old date / text months / no type, five stored bulbs, For Sale in the card's shape, a vet "Dr  Lee".
const { J, item, act, snap, diff, fields, sherr, rec, boot, sleep } = require("./corkbark-d9-rig.js");
const sk = (d, n) => Date.parse(d + "T15:00:00Z") + n;
const ANIMALS = () => [
  item("Luna", { id: "luna", name: "Luna", species: "Ball Python", sex: "Female", group: "snake", feedDays: 7, acquired: "2024-01-01", added: "2024-01-01", checkup: 12, prey: "Small Rat", freezerItem: "small_rat",
    forSale: { since: "2026-12-01", price: "$150", note: "Proven breeder, eats f/t", platform: "MorphMarket" },
    bulbs: [{ id: "b1", kind: "uvb", type: "t8", brand: "zoo med", strength: "10.0", installed: "06/01/2026" }, { id: "b2", kind: "uvb", type: "t5", brand: "Arcadia", strength: "12%", installed: "2026-06-01", months: "12" }, { id: "b3", kind: "heat", name: "basking bulb", installed: "2026-11-01" }, { id: "b4", kind: "uvb", installed: "2026-05-01" }],
    gear: [{ name: "Thermostat", every: 180, last: "06/01/2026" }],
    tgt: { tDay: ["84°F", "88°F"], rhDay: ["55%", "65%"] },
    updated: 1, v: 1 }, "u-luna"),
  item("Ivy", { id: "ivy", name: "Ivy", species: "Bearded Dragon", sex: "Female", group: "lizard", feedDays: 2, acquired: "2024-01-01", added: "2024-01-01", bulbs: [1, 2, 3, 4, 5].map((i) => ({ id: "v" + i, kind: "uvb", type: "t5", brand: "Arcadia", strength: "12%", installed: "2026-06-0" + i })), updated: 1, v: 1 }, "u-ivy"),
  item("Rex", { id: "rex", name: "Rex", species: "Ball Python", sex: "Male", group: "snake", feedDays: 7, acquired: "2024-01-01", added: "2024-01-01", prey: "Small Rat", freezerItem: "small_rat", updated: 1, v: 1 }, "u-rex"),
  item("Bo", { id: "bo", name: "Bo", species: "Corn Snake", sex: "Male", group: "snake", feedDays: 7, acquired: "2024-01-01", added: "2024-01-01", forSale: { since: "2026-12-01", price: "150 obo" }, updated: 1, v: 1 }, "u-bo"),
];
const e = (uid, summary, d, date, n) => item(summary, { ...d, id: uid.replace(/^u-/, ""), date, sortKey: sk(/^\d{4}-\d\d-\d\d$/.test(date) ? date : "2026-12-01", n), ts: 100 + n, updated: 1, v: 1 }, uid);
const LOG = () => [
  e("u-p2", "2026-10-03 · Luna · Lock Observed · rex", { animalId: "luna", type: "lock", what: "rex" }, "2026-10-03", 2),
  e("u-c1", "2026-11-25 · Luna · Clutch Laid · 8 · Rex", { animalId: "luna", type: "clutch", count: 8, good: 6, slugs: 2, mateId: "rex", what: "Rex", incName: "Hovabator", incF: 88, incRh: 90, method: "Vermiculite", expect: "2027-01-28" }, "2026-11-25", 3),
  e("u-c2", "11/30/2026 · Luna · Clutch Laid · 8", { animalId: "luna", type: "clutch", count: "8", incF: "88°F", incRh: "90%", method: "perlite" }, "11/30/2026", 4),
  e("u-cd1", "2026-12-05 · Luna · Candled", { animalId: "luna", type: "candle", clutchId: "c1", good: 6 }, "2026-12-05", 5),
  e("u-el1", "2026-12-10 · Luna · Egg Loss · 1", { animalId: "luna", type: "eggloss", clutchId: "c1", count: "1" }, "2026-12-10", 6),
  e("u-h1", "2026-12-20 · Luna · Hatched · 2", { animalId: "luna", type: "hatch", clutchId: "c1", count: 2 }, "2026-12-20", 7),
  e("u-p3", "10/05/2026 · Luna · Paired · Rex", { animalId: "luna", type: "pair", mateId: "rex", what: "Rex", note: "first try" }, "10/05/2026", 21),
  e("u-cd2", "12/06/2026 · Luna · Candled", { animalId: "luna", type: "candle", clutchId: "c1", good: 6, slugs: 2 }, "12/06/2026", 22),
];
const FREEZER = () => [item("Small Rat", { id: "small_rat", name: "Small Rat", count: 10, grams: 40 }, "f-1"), item("Weaned Rat", { id: "weaned_rat", name: "Weaned Rat", count: 10, grams: 30 }, "f-2")];
const SETTINGS = () => ({ pro: true, sitter: { vet: { name: "Dr  Lee", phone: "555-0100 ext 2" }, notes: "Door code 1234" } });
const store = () => ({ "reptileroom/animals.json": J(ANIMALS()), "reptileroom/log.json": J(LOG()), "reptileroom/freezer.json": J(FREEZER()), "reptileroom/supplies.json": "[]", "reptileroom/deleted.json": "[]", "reptileroom/settings.json": J(SETTINGS()) });
// open a sheet by its data-act, optionally change it, tap Save: {err, toast, ch, set (settings changed)}
async function saveVia(T, a, data, change) {
  await act(T, "close"); await act(T, a, data, 80);
  if (change) await change(T);
  const s0 = snap(T), set0 = J(T.R.db.settings); T.$('#sheethost [data-act="save"]').click(); await sleep(120);
  return { err: sherr(T), toast: T.toast(), ch: diff(s0, snap(T)), set: set0 !== J(T.R.db.settings) };
}
// type into a box the way a person does (the input event the forms listen for)
const type = (T, id, v) => { const el = T.w.document.getElementById(id); el.value = v; el.dispatchEvent(new T.w.Event("input", { bubbles: true })); };
const bootR6 = (now) => boot(store(), now);
module.exports = { J, act, snap, diff, fields, sherr, rec, saveVia, type, bootR6, sleep, LOG };
