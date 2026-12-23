// Reptile tile order: feeding status first (late, due, blue, ok, none), then within each group
// Snakey (gtp), Betty (carpet), snakes, lizards, frogs, each by species then name.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;
w.eval(read("cards/shared.js"));
w.eval(read("cards/animal-room-cards.js"));
w.eval(read("cards/reptile-room-card.js"));

const rec = (uid, summary, d) => ({ uid, summary, status: "needs_action", description: J(d) });
// Listed out of order on purpose. None tracked for feeding, except two snakes with an old feed (overdue).
const animals = [
  rec("f1", "White's Tree Frogs (9)", { id: "white_s_tree_frogs_9", noFeedTracking: true, species: "White's Tree Frog (Litoria caerulea)" }),
  rec("l1", "Kyle", { id: "cham", noFeedTracking: true, species: "Veiled Chameleon (Chamaeleo calyptratus)" }),
  rec("s1", "Rough Green Snake", { id: "rough_green_snake", noFeedTracking: true, species: "Rough Green Snake (Opheodrys aestivus)" }),
  rec("f2", "Blue Dart Frogs", { id: "blue_dart_frogs", noFeedTracking: true, species: "Blue Dart Frog (Dendrobates tinctorius)" }),
  rec("b", "Betty Ross", { id: "carpet", noFeedTracking: true, species: "Carpet Python (Morelia spilota)" }),
  rec("l2", "Dean", { id: "dean", noFeedTracking: true, species: "Crested Gecko (Correlophus ciliatus)" }),
  rec("s2", "Jennie's California King", { id: "calking", noFeedTracking: true, species: "California Kingsnake (Lampropeltis californiae)" }),
  rec("g", "Snakey", { id: "gtp", noFeedTracking: true, species: "Green Tree Python (Morelia viridis)" }),
  rec("s3", "Zachary's Ball", { id: "bp", noFeedTracking: true, species: "Ball Python (Python regius)" }),
  rec("o1", "Mystery", { id: "mystery", noFeedTracking: true, species: "" }),
  // overdue (late) group: these two lead, Snakey-first rule still applies inside the group order
  rec("s4", "Corn Snake", { id: "corn", feedDays: 7, species: "Corn Snake (Pantherophis guttatus)" }),
  rec("s5", "Liam's New Ball", { id: "bp_liam2", feedDays: 14, species: "Ball Python (Python regius)" }),
];
const log = [
  rec("x1", "fed", { id: "e1", animalId: "corn", type: "feed", date: "2026-01-03", sortKey: 1 }),
  rec("x2", "fed", { id: "e2", animalId: "bp_liam2", type: "feed", date: "2026-01-03", sortKey: 2 }),
];
const data = { "todo.reptiles": animals, "todo.reptile_log": log, "todo.reptile_freezer": [], "todo.reptile_briefing": [] };
const hass = {
  states: {},
  connection: {
    subscribeMessage: (cb, msg) => { setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0); return Promise.resolve(() => {}); },
    sendMessagePromise: async () => ({ response: { ok: true } }),
  },
  callService: async () => {},
};

(async () => {
  const R = w.document.createElement("reptile-room-card");
  R.setConfig({});
  w.document.body.appendChild(R);
  R.hass = hass;
  await tick(80);
  const names = [...R.shadowRoot.querySelectorAll(".tile .tname")].map((e) => e.textContent.trim());
  assert.deepStrictEqual(names, [
    // late: snakes, by species (Ball Python before Corn Snake)
    "Liam's New Ball", "Corn Snake",
    // not tracked: Snakey, Betty, snakes, lizards, frogs, then anything else
    "Snakey", "Betty Ross",
    "Zachary's Ball", "Jennie's California King", "Rough Green Snake",
    "Dean", "Kyle",
    "Blue Dart Frogs", "White's Tree Frogs (9)",
    "Mystery",
  ], "tile order: " + J(names));
  console.log("test53 ok");
})().catch((e) => { console.error(e); process.exit(1); });
