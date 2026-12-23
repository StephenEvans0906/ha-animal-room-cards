// Reptile card: display-name override (frogs -> "Dart Frogs") and ?animal=<key> deep links.
const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://ha.local/dashboard-reptiles/0?animal=loki&x=1#top" });
const w = dom.window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/animal-room-cards.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/reptile-room-card.js"), "utf8"));
const J = JSON.stringify;
const calls = [];
const data = {
  "todo.reptiles": [
    { uid: "u1", summary: "Blackfoot dart frogs", description: J({ id: "frogs", noFeedTracking: true }) },
    { uid: "u2", summary: "Jennie's Ball Python", description: J({ id: "bp_jennie", feedDays: 28 }) },
    { uid: "u3", summary: "Liam's first ball (died)", description: J({ id: "bp_liam", archived: true }) },
    { uid: "u4", summary: "Liam's New Ball", description: J({ id: "bp_liam2", feedDays: 14 }) },
    { uid: "u5", summary: "Betty Ross", description: J({ id: "carpet", feedDays: 7 }) },
    { uid: "u6", summary: "Kyle", description: J({ id: "cham", noFeedTracking: true }) },
    { uid: "u7", summary: "Wet Snake", description: J({ id: "wet", feedDays: 7, haTemp: "sensor.t_wet", haRh: "sensor.h_wet", tgt: { tDay: [80, 90], tNight: [80, 90], rhDay: [55, 65], rhNight: [55, 65] } }) },
    { uid: "u8", summary: "Fine Snake", description: J({ id: "fine", feedDays: 7, haTemp: "sensor.t_fine", haRh: "sensor.h_fine", tgt: { tDay: [80, 90], tNight: [80, 90], rhDay: [55, 65], rhNight: [55, 65] } }) },
  ],
  "todo.reptile_log": [], "todo.reptile_freezer": [], "todo.reptile_briefing": [],
};
const hass = { states: { "sensor.t_wet": { state: "84.6", attributes: { unit_of_measurement: "°F" } }, "sensor.h_wet": { state: "41.5", attributes: {} }, "sensor.t_fine": { state: "85", attributes: { unit_of_measurement: "°F" } }, "sensor.h_fine": { state: "60", attributes: {} } }, connection: { subscribeMessage: (cb, msg) => { setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0); return Promise.resolve(() => {}); },
  sendMessagePromise: async (m) => { calls.push(m.service_data); return { response: { ok: true, summary: "x" } }; } },
  callService: async (d, s, x) => { calls.push(x); return { response: { ok: true, summary: "x" } }; } };
const txt = (el) => el.textContent.replace(/\s+/g, " ");
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const nav = (url) => { w.history.pushState(null, "", url); w.dispatchEvent(new w.CustomEvent("location-changed")); };
const R = w.document.createElement("reptile-room-card"); R.setConfig({}); w.document.body.appendChild(R); R.hass = hass;
setTimeout(async () => {
  const r = R.shadowRoot;
  // 1. Loaded with ?animal=loki: Jennie's Ball Python pop-up opens, param removed, others kept.
  assert.ok(r.querySelector(".modal"), "deep link on load should open a pop-up");
  assert.ok(txt(r.querySelector(".modal .mhead")).includes("Loki"), "loki -> Jennie's Ball Python, shown as Loki");
  assert.ok(r.querySelector(".modal [data-shed]").textContent.includes("🐍"), "snakes keep the snake shed button");
  assert.strictEqual(w.location.search, "?x=1", "animal param removed, other params kept");
  assert.strictEqual(w.location.hash, "#top");
  r.getElementById("close").click();
  // 2. Display name: tile shows "Dart Frogs", not the summary.
  const frogTile = txt(r.querySelector("[data-open='u1']"));
  assert.ok(frogTile.includes("Dart Frogs") && !frogTile.includes("Blackfoot"), "frogs tile shows Dart Frogs");
  // 3. location-changed with ?animal=frogs opens it; title uses the display name.
  nav("/dashboard-reptiles/0?animal=frogs"); await tick();
  assert.ok(txt(r.querySelector(".modal .mhead")).includes("Dart Frogs"), "frogs pop-up opens via location-changed");
  assert.ok(!r.querySelector(".modal [data-shed]"), "no shed button for the frogs");
  assert.strictEqual(w.location.search, "");
  // Scripts still get the real name.
  r.getElementById("editbtn").click();
  assert.strictEqual(r.getElementById("ed_name").value, "Blackfoot dart frogs", "edit form keeps real name");
  r.getElementById("ed_notes").value = "n"; r.getElementById("edsave").click(); await tick();
  assert.ok(calls.some((c) => c && c.animal === "Blackfoot dart frogs" && c.changes && c.changes.notes === "n" && !("name" in c.changes)), "reptile_update gets real name, no rename: " + J(calls));
  r.getElementById("close")?.click();
  // 4. liam_s_ball picks the live animal, not the archived one; betty matches by alias.
  nav("/dashboard-reptiles/0?animal=liam_s_ball"); await tick();
  assert.ok(txt(r.querySelector(".modal .mhead")).includes("Liam's New Ball"));
  r.getElementById("close").click();
  nav("/dashboard-reptiles/0?animal=betty"); await tick();
  assert.ok(txt(r.querySelector(".modal .mhead")).includes("Betty Ross"));
  r.getElementById("close").click();
  nav("/dashboard-reptiles/0?animal=kyle"); await tick();
  assert.ok(r.querySelector(".modal [data-shed]").textContent.includes("🦎 Shed"), "Kyle gets the lizard shed button");
  r.getElementById("close").click();
  assert.strictEqual(r.querySelector('[data-nav="/reptile-room/room"]'), null, "no Sensors button: the Room tab is reached from the tab bar");
  assert.ok(txt(r.querySelector("[data-open='u2']")).includes("Loki"), "Loki tile name");
  // Off-target strip: names only the enclosure out of range, with reading and target; tapping opens it.
  const offRows = [...r.querySelectorAll(".offrow")];
  assert.strictEqual(offRows.length, 1, "one off-target row");
  assert.ok(txt(offRows[0]).includes("Wet Snake") && txt(offRows[0]).includes("42% RH, target 55–65%") && !txt(offRows[0]).includes("°F"), "row shows the RH reading and target: " + txt(offRows[0]));
  assert.ok(txt(r.querySelector("ha-card")).includes("1 off target"), "summary counts off-target enclosures");
  offRows[0].click();
  assert.ok(txt(r.querySelector(".modal .mhead")).includes("Wet Snake"), "tapping the row opens the animal");
  r.getElementById("close").click();
  // 5. Unknown key is ignored: no pop-up.
  nav("/dashboard-reptiles/0?animal=nobody"); await tick();
  assert.ok(!r.querySelector(".modal"), "unknown key opens nothing");
  console.log("test15 ok");
}, 60);
