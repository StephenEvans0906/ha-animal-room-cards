// R9 part C: Hand Over Records and Make Animals with records in shapes the R8 script-copy checks now refuse
// (reptilelogic.js: repeated gear names, gear / bulb kinds, a fifth bulb, text over the box limits, ...). An old record
// (made by the card, Home Assistant chat, or before R8) can carry any of these. A Hand Over that fails as a whole adds
// nothing. Run: REPO=<checkout> node r9-handover.js   (output OUT/out/r9-handover.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const { item, seedStore, sleep, act, sherr } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
const base = (x) => ({ id: "kyle", name: "Kyle", species: "Veiled Chameleon", sex: "Male", group: "lizard", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1, ...x });
const bulb = (i, x = {}) => ({ id: `b${i}`, kind: "uvb", type: "t5", installed: "2026-06-01", months: 12, ...x });
(async () => {
  const cases = [
    ["control", {}],
    ["gear \"Thermostat\" and \"thermostat\" (two rows, one name)", { gear: [{ name: "Thermostat", every: 180 }, { name: "thermostat", every: 90 }] }],
    ["gear kind \"bogus\"", { gear: [{ name: "Mister", kind: "bogus", every: 30 }] }],
    ["gear name 70 characters", { gear: [{ name: "G".repeat(70), every: 30 }] }],
    ["gear Every \"2 weeks\" (text the readers take)", { gear: [{ name: "Mister Nozzle", every: "2 weeks", last: "2026-12-01" }] }],
    ["gear Every 99999", { gear: [{ name: "Mister Nozzle", every: 99999 }] }],
    ["5 bulbs", { bulbs: [0, 1, 2, 3, 4].map((i) => bulb(i)) }],
    ["bulb type \"led\"", { bulbs: [bulb(0, { type: "led" })] }],
    ["bulb kind \"bogus\"", { bulbs: [bulb(0, { kind: "bogus" })] }],
    ["Enclosure 150 characters", { enclosure: "E".repeat(150) }],
    ["Hets 150 characters (in the cut list)", { hets: "H".repeat(150) }],
    ["For Sale platform 100 characters", { forSale: { price: 150, since: "2026-12-01", platform: "P".repeat(100) } }],
    ["For Sale note 200 characters", { forSale: { price: 150, since: "2026-12-01", note: "N".repeat(200) } }],
    ["Lights On / Off as text \"7\" / \"19\"", { tgt: { tDay: [75, 85], dayStart: "7", dayEnd: "19" } }],
    ["Lights On 24", { tgt: { tDay: [75, 85], dayStart: 24, dayEnd: 19 } }],
    ["stage \"Subadult\"", { stage: "Subadult" }],
    ["targets as text [\"84°F\", \"88°F\"] (an old shape the card reads)", { tgt: { tDay: ["84°F", "88°F"] } }],
    ["targets as text \"84-88\"", { tgt: { tDay: "84-88" } }],
    ["care {mist: \"every 3 days\"}", { care: { mist: "every 3 days" } }],
    ["Feeds Every \"10-14\"", { feedDays: "10-14" }],
    ["Checkup Every \"6 months\"", { checkup: "6 months" }],
    ["Length \"24 in\"", { lengthIn: "24 in" }],
    ["careOwn with Every \"2 weeks\"", { careOwn: [{ k: "own_perch", name: "Perch Check", every: "2 weeks" }], care: { own_perch: "2 weeks" } }],
    ["name 70 characters", { name: "K".repeat(70) }],
    ["Day Temps 100 characters", { tempDay: "84-88°F basking " + "x".repeat(84) }],
  ];
  for (const [label, x] of cases) {
    const T = await L.boot({ store: seedStore({ animals: [item("Kyle", base(x), "u-kyle")], log: [item("2026-12-20 · Kyle · Weighed", { id: "w1", animalId: "kyle", type: "weight", grams: 52, date: "2026-12-20", sortKey: 1, updated: 1, v: 1 }, "u-w1")], settings: { pro: true } }) });
    const IM = T.w.CorkbarkImport;
    const h = IM.makeHandover(T.R.db.lists.animals[0], T.R.db.lists.log, { names: {}, appName: "Corkbark", made: "2026-12-24T10:00:00Z", photo: "" });
    const T3 = await L.boot({ store: seedStore({ settings: { pro: true } }) });
    await T3.R.addFileBytes("r.json", new TextEncoder().encode(h)); await sleep(80);
    const left = (T3.sheet().match(/Everything else is added\.(.*?)(📥|Add Anyway|$)/) || [])[1] || "";
    const sv = T3.$('#sheethost [data-act="save"]'); if (sv) { sv.click(); await sleep(150); }
    const got = T3.R.db.lists.animals[0] ? JSON.parse(T3.R.db.lists.animals[0].description) : null;
    const keys = Object.keys(x);
    say(`${got ? "added " : "FAILED"} Hand Over, ${label}: Left Out ${J(left.slice(0, 160))} · toast ${J(T3.toast())} · animals ${T3.R.db.lists.animals.length} · entries ${T3.R.db.lists.log.length}${got && keys.length ? " · arrived " + J(Object.fromEntries(keys.map((k) => [k, got[k]]))).slice(0, 220) : ""}`);
  }
  say("\n== Make Animals from a clutch whose mother is stored in an older shape");
  const mk = [
    ["control", {}],
    ["mother Species 100 characters (the card's box has no limit)", { species: "Leopard Gecko " + "x".repeat(86) }],
    ["mother Feeds Every \"10-14\" (text the readers take)", { feedDays: "10-14" }],
    ["mother Feeds Every \"every 10 days\"", { feedDays: "every 10 days" }],
    ["mother care {mist: \"every 3 days\"}", { care: { mist: "every 3 days" } }],
    ["mother feedMode \"bogus\"", { feedMode: "bogus" }],
  ];
  for (const [label, x] of mk) {
    const luna = { id: "luna", name: "Luna", species: "Leopard Gecko", sex: "Female", group: "lizard", feedDays: 7, acquired: "2024-01-01", updated: 1, v: 1, ...x };
    const log = [item("2026-10-01 · Luna · Clutch Laid · 4", { id: "c1", animalId: "luna", type: "clutch", count: 4, good: 4, date: "2026-10-01", sortKey: Date.parse("2026-10-01T12:00:00-07:00"), updated: 1, v: 1 }, "u-c1"),
      item("2026-12-01 · Luna · Hatched · 2", { id: "h1", animalId: "luna", type: "hatch", clutchId: "c1", count: 2, date: "2026-12-01", sortKey: Date.parse("2026-12-01T12:00:00-07:00"), updated: 1, v: 1 }, "u-h1")];
    const T = await L.boot({ store: seedStore({ animals: [item("Luna", luna, "u-luna")], log, settings: { pro: true } }) });
    await act(T, "brhatchlings", { id: "c1" }, 120);
    await act(T, "brmakeall", {}, 200);
    const kids = T.R.db.lists.animals.slice(1).map((it) => JSON.parse(it.description));
    say(`${kids.length ? "added " : "FAILED"} Make Animals, ${label}: toast ${J(T.toast())} · animals now ${T.R.db.lists.animals.length}${kids[0] ? " · first hatchling " + J({ species: kids[0].species, feedDays: kids[0].feedDays, care: kids[0].care, feedMode: kids[0].feedMode }).slice(0, 200) : ""} · errors ${J(T.errors.slice(0, 2))}`);
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r9-handover.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
