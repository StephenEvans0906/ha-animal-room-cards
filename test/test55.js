// Reptile off-target list at the top: only clearly-off tanks (3°F+ or 10+ RH points) get a box, worst first
// (°F outside target, plus RH points outside / 5), then by name; small misses go on one "Slightly off" line.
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

const tgt = { tDay: [80, 90], tNight: [80, 90], rhDay: [50, 70], rhNight: [50, 70] };
const rec = (uid, summary, id) => ({ uid, summary, status: "needs_action", description: J({ id, noFeedTracking: true, haTemp: `sensor.t_${id}`, haRh: `sensor.h_${id}`, tgt }) });
const animals = [
  rec("a", "Alpha", "alpha"),   // 1°F cold -> 1
  rec("b", "Bravo", "bravo"),   // 20 RH points dry -> 4
  rec("c", "Charlie", "charlie"), // 6°F hot -> 6
  rec("d", "Delta", "delta"),   // fine, not listed
  rec("e", "Echo", "echo"),     // 2°F hot + 10 RH points wet -> 4 (ties Bravo, so by name: Bravo, Echo)
];
const v = { alpha: [79, 60], bravo: [85, 30], charlie: [96, 60], delta: [85, 60], echo: [92, 80] };
const states = {};
Object.entries(v).forEach(([k, [t, h]]) => {
  states[`sensor.t_${k}`] = { state: String(t), attributes: { unit_of_measurement: "°F" } };
  states[`sensor.h_${k}`] = { state: String(h), attributes: {} };
});
const data = { "todo.reptiles": animals, "todo.reptile_log": [], "todo.reptile_freezer": [], "todo.reptile_briefing": [] };
const hass = {
  states,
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
  const rows = [...R.shadowRoot.querySelectorAll(".offt .offrow b")].map((e) => e.textContent.replace("⚠️", "").trim());
  assert.deepStrictEqual(rows, ["Charlie", "Bravo", "Echo"], "only clearly-off tanks get a box, worst first: " + J(rows));
  const ids = [...R.shadowRoot.querySelectorAll(".offt .offrow")].map((e) => e.dataset.open);
  assert.deepStrictEqual(ids, ["c", "b", "e"], "each row still opens its own animal");
  const slight = R.shadowRoot.querySelector(".offslight");
  assert.ok(slight, "slightly-off line shown");
  assert.deepStrictEqual([...slight.querySelectorAll("[data-open]")].map((e) => e.textContent), ["Alpha"], "small misses listed on one line, worst first");
  assert.ok(R.shadowRoot.querySelector("ha-card").textContent.includes("3 Off Target"), "summary counts only clearly-off tanks");
  slight.querySelector("[data-open='a']").click();
  await tick();
  assert.ok(R.shadowRoot.querySelector(".modal .mhead").textContent.includes("Alpha"), "tapping a slightly-off name opens that animal");
  console.log("test55 ok");
})().catch((e) => { console.error(e); process.exit(1); });
