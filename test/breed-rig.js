// Corkbark breeding tests (test1431+): a phone with a few animals already saved (written to the app's storage before it
// starts), booted with test/reptile-app-rig.js. seed(extra) → the localStorage object; hatch helpers for the sheets.
const J = JSON.stringify;
let n = 0;
const animal = (name, d) => ({ uid: `seed-${++n}`, summary: name, status: "needs_action", description: J({ id: name.toLowerCase().replace(/[^a-z0-9]+/g, "_"), name, archived: false, acquired: "2025-01-01", feedDays: 7, ...d }) });
const entry = (summary, d) => ({ uid: `seedlog-${++n}`, summary, status: "needs_action", description: J({ sortKey: Date.parse(d.date + "T12:00:00Z") + n, ts: n, updated: n, v: 1, source: "app", ...d }) });
const ANIMALS = () => [
  animal("Pumpkin", { species: "Ball Python", sex: "Female", morph: "Pastel", group: "snake", stage: "adult", tgt: { tDay: [78, 88] } }),
  animal("Rex", { species: "Ball Python", sex: "Male", group: "snake", stage: "adult" }),
  animal("Ruby", { species: "Leopard Gecko", sex: "Female", group: "lizard", stage: "adult" }),
];
function seed({ animals = ANIMALS(), log = [], settings = {} } = {}) {
  return { "reptileroom/animals.json": J(animals), "reptileroom/log.json": J(log), "reptileroom/settings.json": J(settings) };
}
module.exports = { seed, animal, entry, ANIMALS };
