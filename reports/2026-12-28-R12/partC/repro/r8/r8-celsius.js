// R8 part C: Day Temps / Night Temps text in Celsius ("28-30°C") is read as a target in °F by both readers (Corkbark
// rmodel.js readRange, the card's RR.readRange since R7), so an 84°F reading is "Too Warm". Also "80-85°F" (control).
// Run: REPO=<checkout> node r8-celsius.js   (output OUT/out/r8-celsius.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const CR = require("../card-rig.js");
const { item, seedStore, sleep, act } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
(async () => {
  for (const temps of ["28-30°C", "28–30 C", "26-32", "80-85°F"]) {
    const rex = { id: "rex", name: "Rex", species: "Ball Python", sex: "Male", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", tempDay: temps, updated: 1, v: 1 };
    const rd = item("2026-12-24 · Rex · Temp / RH", { id: "r1", animalId: "rex", type: "reading", tempF: 84, date: "2026-12-24", sortKey: Date.parse("2026-12-24T12:00:00-07:00"), ts: 1, updated: 1, v: 1 }, "u-r1");
    const T = await L.boot({ store: seedStore({ animals: [item("Rex", rex, "u-rex")], log: [rd], settings: { pro: true } }) });
    const a = T.R.model.byId.rex;
    await act(T, "animal", { id: "rex" }); const ov = T.text("main");
    const h = CR.make({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: rex }] }); await h.ready(); await h.click("[data-open='a1']");
    const pop = h.modal().match(/Day Target[^A-Z]*[A-Z][^A-Z]*/); 
    say(`Day Temps "${temps}" with an 84°F reading → Corkbark tgt ${J(a.tgt)} (from text ${J(a.tgtFromText)}) · alerts ${J((a.alerts || []).map((x) => x.text))} · page has "Too Warm": ${/Too Warm/.test(ov)} · the card's popup: ${J(pop && pop[0])}`);
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r8-celsius.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
