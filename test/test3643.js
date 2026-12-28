// test3643 (R11 finding 12, second half): the 14-day In Blue safety net agrees between Corkbark's model (rmodel.js) and the
// Reptiles card for every feeding mode. A "Logged, No Schedule" animal (feedMode "log") In Blue for 20 days is never told
// it's late in either: no due date, no "In Blue 20 Days: Log The Shed" alert, not on the card's feeding list; a scheduled
// snake In Blue as long comes back as late with the alert in both; a "Don't Track Feeding" one in neither.
const assert = require("assert");
const path = require("path");
const R = require("./reptile-rig.js");
const M = require(path.join(__dirname, "../apps/reptile/www/rmodel.js"));
const J = JSON.stringify;
const day = "2026-12-21"; // (the card rig's today)
const animals = [
  { uid: "u-n", summary: "Noodle", description: { id: "noodle", species: "Ball Python", group: "snake", feedMode: "log", acquired: "2025-01-01", added: "2025-01-01" } },
  { uid: "u-s", summary: "Sam", description: { id: "sam", species: "Ball Python", group: "snake", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01" } },
  { uid: "u-o", summary: "Olive", description: { id: "olive", species: "Ball Python", group: "snake", feedMode: "none", noFeedTracking: true, acquired: "2025-01-01", added: "2025-01-01" } },
];
let k = 0;
const L = (animalId, type, date) => ({ uid: `u-l${++k}`, summary: "x", description: { id: `l${k}`, animalId, type, date, sortKey: Date.parse(date + "T15:00:00Z") + k } });
const log = ["noodle", "sam", "olive"].flatMap((id) => [L(id, "feed", "2026-11-20"), L(id, "blue", "2026-12-01")]);
(async () => {
  // Corkbark's model
  const S = (x) => x.map((i) => ({ ...i, description: J(i.description) }));
  const app = M.build({ animals: S(animals), log: S(log), freezer: [] }, { today: day, settings: {} });
  const A = (id) => app.byId[id];
  // the card
  const h = R.make({ "todo.reptiles": animals, "todo.reptile_log": log }); await h.ready();
  const cm = h.card._model(), C = (id) => cm.animals.find((a) => a.id === id);
  const late = (a) => a.status === "late" || a.status === "due";
  const blueAlert = (list) => (list || []).some((x) => /In Blue \d+ Days/.test(typeof x === "string" ? x : x.text));
  // Logged, No Schedule: never late, no alert, in both
  assert.ok(!late(A("noodle")) && !A("noodle").due && !blueAlert(A("noodle").alerts), `app noodle: ${A("noodle").status} ${J(A("noodle").alerts)}`);
  assert.ok(!late(C("noodle")) && !C("noodle").due && !blueAlert(C("noodle").alerts), `card noodle: ${C("noodle").status} ${C("noodle").statusText} ${J(C("noodle").alerts)}`);
  assert.ok(!/Overdue|Late/.test(C("noodle").statusText), C("noodle").statusText);
  // a scheduled snake: back on the list as late, with the alert, in both
  assert.ok(late(A("sam")) && blueAlert(A("sam").alerts), `app sam: ${A("sam").status} ${J(A("sam").alerts)}`);
  assert.ok(late(C("sam")) && blueAlert(C("sam").alerts), `card sam: ${C("sam").status} ${J(C("sam").alerts)}`);
  // Don't Track Feeding: neither
  assert.ok(!late(A("olive")) && !blueAlert(A("olive").alerts) && !late(C("olive")) && !blueAlert(C("olive").alerts), "olive");
  // the card's Feed list leaves Noodle out
  const text = h.w.document.body.innerHTML + (h.card.shadowRoot ? h.card.shadowRoot.innerHTML : "");
  assert.ok(!/Noodle[^<]{0,40}Overdue/.test(text), "the card never says Noodle is overdue");
  console.log("test3643 ok: the In Blue safety net agrees between Corkbark and the card for Logged, No Schedule animals");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
