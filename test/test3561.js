// test3561: the In Blue safety net (owner, Dec 27 2026). In Blue pauses feeding, but after 14 days with no shed logged
// the snake comes back to the feeding list with "In Blue N Days: Log The Shed", in the phone app's model and the HA card.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const M = require("../apps/reptile/www/rmodel.js");
const it = (summary, d, uid) => ({ uid: uid || "u-" + summary, summary, description: JSON.stringify(d) });
let k = 0;
const log = (d) => it("x" + (++k), { sortKey: Date.parse(d.date) + k, ts: Date.parse(d.date) + k, ...d }, "l" + k);
const T = "2026-12-24";
const a = it("Noodle", { id: "noodle", feedDays: 7 });
const app = (blue, extra = []) => M.build({ animals: [a], log: [log({ type: "feed", animalId: "noodle", date: "2026-11-20" }), log({ type: "blue", animalId: "noodle", date: blue }), ...extra], freezer: [] }, { today: T }).animals[0];
// 13 days: still paused, no alert
let n = app("2026-12-11");
assert.strictEqual(n.status, "blue", "13 days in blue stays paused");
assert.ok(!n.alerts.some((x) => /In Blue/.test(x.text)), "no nag before 14 days");
// 14 days: back on the list, due on day 14, with the alert
n = app("2026-12-10");
assert.notStrictEqual(n.status, "blue", "14 days in blue comes back");
assert.strictEqual(n.due, "2026-12-24", "due 14 days after In Blue");
assert.strictEqual(n.status, "due");
assert.ok(n.alerts.some((x) => x.text === "In Blue 14 Days: Log The Shed"), JSON.stringify(n.alerts));
// a shed logged ends it the normal way: due the day after the shed, no alert
n = app("2026-12-01", [log({ type: "shed", animalId: "noodle", date: "2026-12-20", quality: "clean" })]);
assert.strictEqual(n.due, "2026-12-21"); assert.ok(!n.alerts.some((x) => /In Blue/.test(x.text)));
// a feed after the blue also ends it
n = app("2026-12-01", [log({ type: "feed", animalId: "noodle", date: "2026-12-22" })]);
assert.strictEqual(n.due, "2026-12-29"); assert.ok(!n.alerts.some((x) => /In Blue/.test(x.text)));

// The Home Assistant card
const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;
for (const f of ["shared.js", "animal-room-cards.js", "reptile-room-card.js"]) w.eval(fs.readFileSync(path.join(__dirname, "../cards", f), "utf8"));
w.Date.now = () => Date.UTC(2026, 11, 24, 19); // Thursday Dec 24
const { todayStr, addDays } = w.ARC;
const J = JSON.stringify, today = todayStr();
const data = {
  "todo.reptiles": [
    { uid: "u1", summary: "Old Blue", description: J({ id: "oldblue", feedDays: 7, prey: "Hopper (7-9 g)" }) },
    { uid: "u2", summary: "New Blue", description: J({ id: "newblue", feedDays: 7, prey: "Hopper (7-9 g)" }) },
  ],
  "todo.reptile_log": [
    { uid: "a", summary: "f", description: J({ id: "a", animalId: "oldblue", type: "feed", date: addDays(today, -30), sortKey: 1 }) },
    { uid: "b", summary: "b", description: J({ id: "b", animalId: "oldblue", type: "blue", date: addDays(today, -15), sortKey: 2 }) },
    { uid: "c", summary: "f", description: J({ id: "c", animalId: "newblue", type: "feed", date: addDays(today, -30), sortKey: 3 }) },
    { uid: "d", summary: "b", description: J({ id: "d", animalId: "newblue", type: "blue", date: addDays(today, -5), sortKey: 4 }) },
  ],
  "todo.reptile_freezer": [], "todo.reptile_briefing": [],
};
const hass = { states: {}, connection: { subscribeMessage: (cb, msg) => { setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: {} }) }, callService: async () => {} };
const R = w.document.createElement("reptile-room-card");
R.setConfig({}); w.document.body.appendChild(R); R.hass = hass;
setTimeout(() => {
  try {
    const m = R._model(), ob = m.animals.find((x) => x.id === "oldblue"), nb = m.animals.find((x) => x.id === "newblue");
    assert.strictEqual(nb.status, "blue", "5 days in blue stays paused on the card");
    assert.notStrictEqual(ob.status, "blue", "15 days in blue comes back on the card");
    assert.ok(ob.due && ob.due <= nextSatOrToday(), "has a due date: " + ob.due);
    assert.ok(ob.alerts.includes("In Blue 15 Days: Log The Shed"), JSON.stringify(ob.alerts));
    const feedLine = [...R.shadowRoot.querySelectorAll(".muted.small")].map((e) => e.textContent).find((t) => t.startsWith("Feeding:")) || "";
    assert.ok(feedLine.includes("Old Blue") && !feedLine.includes("New Blue"), "next feed line: " + feedLine);
    console.log("ok test3561");
    process.exit(0);
  } catch (e) { console.error(e); process.exit(1); }
}, 150);
function nextSatOrToday() { return w.ARC.nextSat(today); }
