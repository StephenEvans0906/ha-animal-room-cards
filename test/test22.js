// Reptile Room Feeding List section: ordering (smallest prey first, quarantine last),
// freezer pull summary with short-stock warning, and tapping a row opens the animal modal.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/animal-room-cards.js"), "utf8"));

const { todayStr, addDays } = w.ARC;
const J = JSON.stringify;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");

const oldDate = addDays(todayStr(), -21);
const buyDate = addDays(todayStr(), -5);

const data = {
  "todo.reptiles": [
    { uid: "u2", summary: "Liam's Ball", description: J({ id: "bp_liam", species: "Ball python", enclosure: "Quarantine", feedDays: 14, prey: "Small rat (50-60 g)", freezerItem: "smallrat" }) },
    { uid: "u3", summary: "Jennie's King", description: J({ id: "king_jennie", species: "Kingsnake", feedDays: 14, prey: "Small rat (60-80 g)", freezerItem: "smallrat" }) },
    { uid: "u1", summary: "Corn", description: J({ id: "corn", species: "Corn snake", feedDays: 7, prey: "Small pinky mouse (1-2 g), F/T", freezerItem: "pinky" }) },
  ],
  "todo.reptile_log": [
    { uid: "l1", summary: "fed", description: J({ id: "a1", animalId: "corn", type: "feed", date: oldDate, sortKey: 1 }) },
    { uid: "l2", summary: "fed", description: J({ id: "a2", animalId: "bp_liam", type: "feed", date: oldDate, sortKey: 2 }) },
    { uid: "l3", summary: "fed", description: J({ id: "a3", animalId: "king_jennie", type: "feed", date: oldDate, sortKey: 3 }) },
    { uid: "f1", summary: "buy", description: J({ id: "a4", type: "freezer", item: "smallrat", kind: "buy", qty: 1, date: buyDate, sortKey: 4 }) },
    { uid: "f2", summary: "buy", description: J({ id: "a5", type: "freezer", item: "pinky", kind: "buy", qty: 0, date: buyDate, sortKey: 5 }) },
  ],
  "todo.reptile_freezer": [
    { uid: "z1", summary: "Small rat", description: J({ id: "smallrat", name: "Small rat", low: 2, source: "order", vendor: "RodentPro" }) },
    { uid: "z2", summary: "Pinky", description: J({ id: "pinky", name: "Pinky mouse", low: 2, source: "shop", vendor: "Reptile Junction" }) },
  ],
  "todo.reptile_briefing": [],
};

const hass = {
  states: {},
  connection: {
    subscribeMessage: (cb, msg) => {
      setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0);
      return Promise.resolve(() => {});
    },
    sendMessagePromise: async () => ({ response: { ok: true, summary: "x", id: "x1" } }),
  },
  callService: async () => {},
};

const R = w.document.createElement("reptile-room-card");
R.setConfig({});
w.document.body.appendChild(R);
R.hass = hass;

setTimeout(() => {
  try {
    const r = R.shadowRoot;
    const cardTxt = txt(r.querySelector("ha-card"));

    // Section heading contains 'Feeding List'
    assert.ok(cardTxt.includes("Feeding List"), "card text contains Feeding List");
    const firstSect = r.querySelector(".sect2");
    assert.ok(txt(firstSect).includes("Feeding List"), "Feeding List section heading rendered");

    // Rows ordered: Corn (1-2 g), Jennie's King (60-80 g), Liam's Ball (50-60 g, Quarantine last)
    const rows = [...r.querySelectorAll(".fllist .flrow")];
    assert.strictEqual(rows.length, 3, "expected 3 feeding list rows");
    assert.deepStrictEqual(
      rows.map((el) => txt(el.querySelector("b"))),
      ["Corn", "Jennie's King", "Liam's Ball"],
      "rows ordered smallest prey first, quarantine last"
    );
    assert.ok(txt(rows[2]).includes("Last, Own Tools"), "quarantine row shows Last, Own Tools badge");

    // Pull summary shows 'Pull 2 Small rat' with 'Not enough' (only 1 in freezer)
    const pullCards = [...r.querySelectorAll(".fzgrid .fz")];
    const smallPull = pullCards.find((el) => txt(el).includes("Pull 2 Small rat"));
    assert.ok(smallPull, "Pull 2 Small rat card shown");
    assert.ok(smallPull.classList.contains("low"), "Pull 2 Small rat flagged low");
    assert.ok(txt(smallPull).includes("Short 1"), "Short caption for order item");
    assert.ok([...r.querySelectorAll(".offrow")].some((el) => txt(el).includes("Order Or Bridge")), "order banner");
    assert.ok(txt(smallPull.querySelector(".fzn")).startsWith("1"), "shows 1 in freezer for Small rat");

    const pinkyPull = pullCards.find((el) => txt(el).includes("Pull 1 Pinky mouse"));
    assert.ok(pinkyPull, "Pull 1 Pinky mouse card shown");
    assert.ok(pinkyPull.classList.contains("low"), "Pinky pull flagged low");
    assert.ok(txt(pinkyPull).includes("Buy 1 at Reptile Junction"), "Pinky buy caption");
    const banners = [...r.querySelectorAll(".offrow")].map((el) => txt(el));
    assert.ok(banners.some((t) => t.includes("Shop Run") && t.includes("Buy 1 Pinky mouse")), "Shop Run banner");

    // Tapping a row opens that animal's modal
    rows[1].click();
    const modal = r.querySelector(".modal");
    assert.ok(modal, "tapping a feeding list row opens a modal");
    assert.strictEqual(txt(modal.querySelector(".mtitle")), "Jennie's King", "modal shows tapped animal");

    console.log("test22 ok");
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}, 50);
