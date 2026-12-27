// R9 part C: Day / Night Temps text read as targets (R8's readTemp, rmodel.js:39 and the card's RR, reptile-room-card.js:102).
// R8 reads "28-30°C" and any range with no °F and both ends under 50 as °C. Cases a °F keeper types: a hibernation fridge
// ("40-45", "39-46"), both units in one box ("84-88°F (29-31°C)"), and the R8 cases. Each with a reading the keeper would
// see as fine. Run: REPO=<checkout> node r9-temps.js   (output OUT/out/r9-temps.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const CR = require("../card-rig.js");
const { item, seedStore, act } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
(async () => {
  const cases = [
    ["tempDay", "28-30°C", 84, "R8 case: °C, an 84°F reading is fine"],
    ["tempDay", "80-85°F", 84, "control"],
    ["tempDay", "84-88°F (29-31°C)", 86, "both units in one box"],
    ["tempDay", "29-31°C (84-88°F)", 86, "both units, °C first"],
    ["tempNight", "40-45", 42, "Night Temps for a hibernating tortoise, in °F with no unit"],
    ["tempDay", "39-46", 42, "Day Temps: hibernation fridge, °F, no unit"],
    ["tempDay", "Hibernation 41-46", 43, "words and °F, no unit"],
    ["tempDay", "75", 75, "one number, no unit"],
    ["tempDay", "24", 75, "one number under 50 (°C)"],
  ];
  for (const [field, temps, tempF, why] of cases) {
    const rex = { id: "rex", name: "Rex", species: "Russian Tortoise", sex: "Male", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", [field]: temps, updated: 1, v: 1 };
    const rd = item("2026-12-24 · Rex · Temp / RH", { id: "r1", animalId: "rex", type: "reading", tempF, date: "2026-12-24", sortKey: Date.parse("2026-12-24T12:00:00-07:00"), ts: 1, updated: 1, v: 1 }, "u-r1");
    const T = await L.boot({ store: seedStore({ animals: [item("Rex", rex, "u-rex")], log: [rd], settings: { pro: true } }) });
    const a = T.R.model.byId.rex;
    const h = CR.make({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: rex }] }); await h.ready(); await h.click("[data-open='a1']");
    const pop = h.modal().match(/(Day|Night) Target[^)]*\)/);
    say(`${field} ${J(temps)} (${why}), a ${tempF}°F reading → Corkbark target ${J(a.tgt)} · alerts ${J((a.alerts || []).map((x) => x.text || x))} · card: ${J(pop && pop[0])}`);
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r9-temps.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
