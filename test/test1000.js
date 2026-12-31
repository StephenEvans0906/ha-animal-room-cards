// Corkbark polish (apps/reptile): the model. Animal types (a frog, toad, salamander, newt or axolotl is an Amphibian,
// guessed from the species unless picked), feeding modes (Every N Days / Log Only / Not Tracked: only the first is
// ever due, and only it uses up freezer weeks), weights tracked for reptiles and only on request for amphibians,
// day / night humidity and temperature targets checked against the newest reading.
const assert = require("assert");
const M = require("../apps/reptile/www/rmodel.js");
const it = (summary, d) => ({ uid: "u-" + summary, summary, description: JSON.stringify(d) });
let k = 0;
const log = (d) => it("x" + (++k), { sortKey: Date.parse(d.date) + k, ts: Date.parse(d.date) + k, ...d });
const T = "2026-12-24";
// 1. types from the species, a picked type wins
for (const [sp, g] of [["Blue Dart Frog", "amphibian"], ["White's Tree Frog", "amphibian"], ["Pacman Frog", "amphibian"], ["Axolotl", "amphibian"], ["Tiger Salamander", "amphibian"], ["Fire Belly Newt", "amphibian"], ["American Toad", "amphibian"],
  ["Ball Python", "snake"], ["California Kingsnake", "snake"], ["Rough Green Snake", "snake"], ["Green Tree Python", "snake"], ["Veiled Chameleon", "lizard"], ["Crested Gecko", "lizard"], ["Bearded Dragon", "lizard"],
  ["Russian Tortoise", "turtle"], ["", "other"], ["Tarantula", "other"]]) assert.strictEqual(M.guessGroup(sp), g, sp);
let m = M.build({ animals: [it("Odd", { id: "odd", species: "Ball Python", group: "lizard" }), it("Bad", { id: "bad", species: "Pacman Frog", group: "dragon" })], log: [] }, { today: T });
assert.strictEqual(m.animals[0].group, "lizard"); assert.strictEqual(m.animals[1].group, "amphibian", "an unknown stored type falls back to the guess");
// 2. feeding modes: Log Only is never due, Not Tracked (old noFeedTracking) neither; neither counts toward freezer weeks
{
  const fz = it("Fuzzies", { id: "fuzzies", name: "Fuzzies" });
  const A = [it("Kiwi", { id: "kiwi", feedDays: 7, freezerItem: "fuzzies" }), it("Tar", { id: "tar", species: "Blackfoot Dart Frog", feedMode: "log", feedDays: 2, freezerItem: "fuzzies" }), it("Ziggy", { id: "ziggy", species: "Veiled Chameleon", noFeedTracking: true, freezerItem: "fuzzies" })];
  const L = [log({ type: "freezer", item: "fuzzies", kind: "count", qty: 10, date: "2026-12-01" }), log({ type: "feed", animalId: "kiwi", date: "2026-12-10" }), log({ type: "feed", animalId: "tar", date: "2026-11-01", prey: "Fruit Flies", count: 30 })];
  m = M.build({ animals: A, log: L, freezer: [fz] }, { today: T });
  const [kiwi, tar, zig] = m.animals;
  assert.strictEqual(kiwi.status, "late"); assert.strictEqual(tar.feedMode, "log"); assert.strictEqual(tar.status, "log"); assert.strictEqual(tar.statusText, "Last Fed 8 Weeks Ago"); assert.strictEqual(tar.due, null);
  assert.strictEqual(zig.feedMode, "none"); assert.strictEqual(zig.statusText, "Feeding Not Tracked"); assert.strictEqual(zig.noFeedTracking, true);
  assert.deepStrictEqual(m.todayRows.filter((r) => r.kind === "feed").map((r) => r.a.id), ["kiwi"]);
  assert.deepStrictEqual(m.freezer[0].eaters.map((a) => a.id), ["kiwi", "tar"], "a Log Only eater still eats from the freezer");
  assert.strictEqual(m.freezer[0].perWeek, 1, "only the scheduled eater sets the rate");
  assert.strictEqual(m.upcoming.length, 0);
  const w = M.widgetData(m); assert.ok(w.rows.every((r) => r.name === "Kiwi"));
  // a new Log Only frog with no feeds
  m = M.build({ animals: [it("Pac", { id: "pac", species: "Pacman Frog", feedMode: "log" })], log: [] }, { today: T });
  assert.strictEqual(m.animals[0].statusText, "No Feeds Logged Yet"); assert.strictEqual(m.dueCount, 0);
}
// 3. weights: reptiles yes; amphibians only when turned on or already weighed; turned off hides the losing-weight alert
{
  const W = (id) => [300, 290, 280].map((g, i) => log({ type: "weight", animalId: id, grams: g, date: `2026-12-0${i + 1}` }));
  m = M.build({ animals: [it("Pip", { id: "pip", species: "Ball Python" }), it("Azul", { id: "azul", species: "Blue Dart Frog" }), it("Chubs", { id: "chubs", species: "Chubby Frog", trackWeight: true }), it("Bowser", { id: "bowser", species: "Ball Python", trackWeight: false }), it("Man", { id: "man", species: "Pacman Frog" })], log: [...W("bowser"), ...W("man")] }, { today: T });
  const by = (id) => m.animals.find((a) => a.id === id);
  assert.strictEqual(by("pip").trackWeight, true); assert.strictEqual(by("azul").trackWeight, false); assert.strictEqual(by("chubs").trackWeight, true);
  assert.strictEqual(by("bowser").trackWeight, false); assert.ok(!by("bowser").alerts.some((x) => x.k === "weight"), "turned off: no weight alert");
  assert.strictEqual(by("man").trackWeight, true, "an amphibian already weighed keeps its weights"); assert.ok(by("man").alerts.some((x) => x.k === "weight"));
}
// 4. targets and readings: day / night ranges, humidity first for amphibians, a stale reading raises nothing
{
  const tgt = { rhDay: [40, 50], rhNight: [80, 100], tDay: [75, 85], tNight: [65, 72] };
  const A = [it("Ziggy", { id: "ziggy", species: "Veiled Chameleon", noFeedTracking: true, tgt }), it("Azul", { id: "azul", species: "Blue Dart Frog", tgt: { rhDay: [70, 90], tDay: [68, 78] } }), it("Old", { id: "old", species: "Blue Dart Frog", tgt: { rhDay: [70, 90] } })];
  const L = [log({ type: "reading", animalId: "ziggy", rh: 60, tempF: 70, night: true, date: "2026-12-23" }), log({ type: "reading", animalId: "azul", rh: 55, date: "2026-12-24" }), log({ type: "reading", animalId: "old", rh: 20, date: "2026-12-01" })];
  m = M.build({ animals: A, log: L }, { today: T });
  const [z, az, old] = m.animals;
  assert.deepStrictEqual(z.alerts.map((x) => x.text), ["Humidity Low: 60% (Night Target 80–100%)"], "a night reading is checked against night targets (70°F is inside 65–72)");
  assert.deepStrictEqual(z.targets.map((t) => t.k), ["tDay", "tNight", "rhDay", "rhNight"], "temperature first for a chameleon");
  assert.deepStrictEqual(az.targets.map((t) => t.k), ["rhDay", "tDay"], "humidity first for a frog");
  assert.deepStrictEqual(az.alerts.map((x) => x.k), ["rh"]); assert.strictEqual(az.lastReading.rh, 55);
  assert.strictEqual(old.alerts.length, 0, "a reading older than 3 days raises nothing");
  // (a reading is Today's one Out Of Range row, never repeated under Needs Doing: corktrust #12)
  assert.ok(m.byId.azul.alerts.some((x) => x.k === "rh" && /Humidity Low: 55%/.test(x.text)) && !m.todayRows.some((r) => r.kind === "alert" && r.a.id === "azul" && /Humidity/.test(r.text)));
  assert.strictEqual(m.dueCount, 0, "warnings are not due tasks");
  // broken targets are ignored, never thrown
  m = M.build({ animals: [it("X", { id: "x", tgt: { rhDay: [90, 10], tDay: "hot", rhNight: [null, 5] } })], log: [log({ type: "reading", animalId: "x", rh: 1, tempF: 200, date: T })] }, { today: T });
  assert.strictEqual(m.animals[0].targets.length, 0); assert.strictEqual(m.animals[0].alerts.length, 0);
  assert.strictEqual(M.rangeOf({ a: [1, 2] }, "a")[1], 2); assert.strictEqual(M.rangeOf(null, "a"), null);
}
console.log("test1000 ok");
