// (was test93 on main; renumbered on merge)
// Reptile Room due dates come from Home Assistant's feeding schedule sensor (sensor.reptile_feeding_schedule,
// filled by script.reptile_feeding_due) when it is there and dated today; otherwise the card works them out itself.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/animal-room-cards.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/reptile-room-card.js"), "utf8"));
w.Date.now = () => Date.UTC(2026, 11, 19, 19); // Saturday Dec 19
const { todayStr, addDays } = w.ARC;
const J = JSON.stringify;
const today = todayStr();
const data = {
  "todo.reptiles": [{ uid: "u1", summary: "Corn", description: J({ id: "corn", species: "Corn snake", feedDays: 7, prey: "Small pinky mouse (1-2 g)" }) }],
  "todo.reptile_log": [{ uid: "l1", summary: "fed", description: J({ id: "a1", animalId: "corn", type: "feed", date: addDays(today, -21), sortKey: 1 }) }],
  "todo.reptile_freezer": [], "todo.reptile_briefing": [],
};
const sched = (t, due) => ({ state: "1", attributes: { today: t, animals: [{ id: "corn", show: "Corn Snake", due, status: "ok" }] } });
const hass = {
  states: { "sensor.reptile_feeding_schedule": sched(today, addDays(today, 7)) },
  connection: { subscribeMessage: (cb, msg) => { setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: {} }) },
  callService: async () => {},
};
const R = w.document.createElement("reptile-room-card");
R.setConfig({});
w.document.body.appendChild(R);
R.hass = hass;
setTimeout(() => {
  const corn = () => R._model().animals.find((a) => a.id === "corn");
  assert.strictEqual(corn().due, addDays(today, 7), "uses the sensor's due date");
  assert.strictEqual(corn().status, "ok", "status follows the sensor's date");
  hass.states["sensor.reptile_feeding_schedule"] = sched(addDays(today, -1), addDays(today, 7));
  assert.strictEqual(corn().status, "late", "a sensor from yesterday is ignored");
  delete hass.states["sensor.reptile_feeding_schedule"];
  assert.strictEqual(corn().status, "late", "no sensor: the card works it out");
  hass.states["sensor.reptile_feeding_schedule"] = sched(today, addDays(today, 7)); hass.local = true;
  assert.strictEqual(corn().status, "late", "the phone app ignores it");
  // Right after a Fed tap the sensor still names the older feed: the card's own date wins until the sensor catches up
  hass.local = false;
  data["todo.reptile_log"].push({ uid: "l2", summary: "fed", description: J({ id: "a2", animalId: "corn", type: "feed", date: today, sortKey: 2 }) });
  R._items = ((orig) => (id) => (id === "todo.reptile_log" ? data["todo.reptile_log"] : orig.call(R, id)))(R._items);
  hass.states["sensor.reptile_feeding_schedule"] = { state: "1", attributes: { today, animals: [{ id: "corn", due: addDays(today, -7), status: "late", last: `${addDays(today, -21)} feed` }] } };
  assert.notStrictEqual(corn().status, "late", "a just-fed animal leaves the list before the sensor updates");
  hass.states["sensor.reptile_feeding_schedule"] = { state: "1", attributes: { today, animals: [{ id: "corn", due: addDays(today, 14), status: "ok", last: `${today} feed` }] } };
  assert.strictEqual(corn().due, addDays(today, 14), "once the sensor has seen the feed, its date wins again");
  console.log("test93 ok");
}, 300);
