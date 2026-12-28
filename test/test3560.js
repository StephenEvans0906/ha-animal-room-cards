// test3560: a freezer pull only counts for the current feeding. A pull from a week ago that never got a feed
// must not keep the row on "✓ Pulled" (owner, Dec 27 2026: Betty's fuzzy showed pulled from Dec 21).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/animal-room-cards.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/reptile-room-card.js"), "utf8"));

const FRI = Date.UTC(2026, 11, 11, 19), MON = Date.UTC(2026, 11, 14, 19);
w.Date.now = () => FRI;
const { todayStr, addDays } = w.ARC;
const J = JSON.stringify;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");

const oldDate = addDays(todayStr(), -21);
const buyDate = addDays(todayStr(), -5);

const data = {
  "todo.reptiles": [
    { uid: "u2", summary: "Milo's Ball", description: J({ id: "bp_liam", species: "Ball python", enclosure: "Quarantine", feedDays: 14, prey: "Small rat (50-60 g)", freezerItem: "smallrat" }) },
    { uid: "u3", summary: "Jennie's King", description: J({ id: "king_jennie", species: "Kingsnake", feedDays: 14, prey: "Small rat (60-80 g)", freezerItem: "smallrat" }) },
    { uid: "u1", summary: "Corn", description: J({ id: "corn", species: "Corn snake", feedDays: 7, prey: "Small pinky mouse (1-2 g), F/T", freezerItem: "pinky" }) },
  ],
  "todo.reptile_log": [
    { uid: "l1", summary: "fed", description: J({ id: "a1", animalId: "corn", type: "feed", date: oldDate, sortKey: 1 }) },
    { uid: "l2", summary: "fed", description: J({ id: "a2", animalId: "bp_liam", type: "feed", date: oldDate, sortKey: 2 }) },
    { uid: "l3", summary: "fed", description: J({ id: "a3", animalId: "king_jennie", type: "feed", date: oldDate, sortKey: 3 }) },
    { uid: "f1", summary: "buy", description: J({ id: "a4", type: "freezer", item: "smallrat", kind: "buy", qty: 1, date: buyDate, sortKey: 4 }) },
    { uid: "p1", summary: "pull", description: J({ id: "a6", type: "freezer", item: "pinky", kind: "pull", qty: 1, animalId: "corn", date: addDays(todayStr(), -7), sortKey: 6 }) },
    { uid: "p2", summary: "pull", description: J({ id: "a7", type: "freezer", item: "smallrat", kind: "pull", qty: 1, animalId: "king_jennie", date: todayStr(), sortKey: 7 }) },
    { uid: "f2", summary: "buy", description: J({ id: "a5", type: "freezer", item: "pinky", kind: "buy", qty: 0, date: buyDate, sortKey: 5 }) },
  ],
  "todo.reptile_freezer": [
    { uid: "z1", summary: "Small rat", description: J({ id: "smallrat", name: "Small rat", low: 2, source: "order", vendor: "RodentPro" }) },
    { uid: "z2", summary: "Pinky", description: J({ id: "pinky", name: "Pinky mouse", low: 2, source: "shop", vendor: "Reptile Junction" }) },
  ],
  "todo.reptile_briefing": [],
};

const calls = [];
const hass = {
  states: {},
  connection: {
    subscribeMessage: (cb, msg) => {
      setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0);
      return Promise.resolve(() => {});
    },
    sendMessagePromise: async (m) => { calls.push(m.service + " " + JSON.stringify(m.service_data)); return ({ response: { ok: true, summary: "x", id: "x1" } }); },
  },
  callService: async (d, sv, x) => { calls.push(d + "." + sv + " " + JSON.stringify(x)); },
};

const R = w.document.createElement("reptile-room-card");
R.setConfig({});
w.document.body.appendChild(R);
R.hass = hass;

setTimeout(async () => {
  try {
    const r = R.shadowRoot;
    const rows = [...r.querySelectorAll(".fllist .flrow")];
    const row = (n) => rows.find((el) => el.querySelector("b") && el.querySelector("b").textContent.trim() === n);
    assert.ok(row("Corn") && row("Jennie's King") && row("Milo's Ball"), "all three rows");
    assert.ok(row("Corn").querySelector("[data-flpull]"), "a week-old pull leaves Corn's Pulled button tappable");
    assert.ok(!row("Corn").textContent.includes("✓ Pulled"), "Corn is not shown as pulled");
    assert.ok(row("Jennie's King").textContent.includes("✓ Pulled") && !row("Jennie's King").querySelector("[data-flpull]"), "today's pull shows ✓ Pulled for that animal only");
    assert.ok(row("Milo's Ball").querySelector("[data-flpull]"), "a pull for one animal never checks another eating the same item");
    console.log("ok test3560");
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}, 120);
