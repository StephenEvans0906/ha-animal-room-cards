// test3641 (R10 backlog 14, Corkbark): on a Pet Sitter trip a job that comes due later in the trip, up to its last night
// away, says "With The Sitter" (the same rule as Siphon and Leaflitter), never an amber "Due In 2d": a feed, a care and a
// gear piece, in the model, the rows and the tiles. A job due after the trip keeps its due line, and off the trip the same
// jobs read "Due In".
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const J = JSON.stringify;
const it = (uid, summary, d) => ({ uid, summary, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
const store = (sitter) => ({
  "reptileroom/animals.json": J([
    it("u-kiwi", "Kiwi", { id: "kiwi", species: "Leopard Gecko", group: "lizard", feedDays: 5, acquired: "2025-01-01", added: "2025-01-01", care: { mist: 3 }, careSet: { mist: "2026-12-23" },
      gear: [{ name: "Thermostat", kind: "heat", every: 30, last: "2026-11-27" }, { name: "Mat", kind: "heat", every: 30, last: "2026-12-11" }] }),
  ]),
  "reptileroom/log.json": J([it("u-l1", "x", { id: "l1", type: "feed", animalId: "kiwi", date: "2026-12-21", sortKey: Date.parse("2026-12-21T15:00:00Z") })]),
  "reptileroom/settings.json": J({ pro: true, ...(sitter ? { sitter } : {}) }),
});
const page = async (T) => {
  T.R.ui.animal = "kiwi"; T.R.render(); await sleep(30);
  const rows = {}; for (const r of T.$$(".trow")) { const n = r.querySelector(".tn"), d = r.querySelector(".tdue"); if (n && d) rows[n.textContent.trim()] = [d.textContent.trim(), d.className]; }
  return { rows, tiles: T.$$(".k-tile").map((t) => [t.querySelector(".k-tile-l").textContent.trim(), t.querySelector(".k-tile-v").textContent.trim(), t.className]), a: T.R.model.byId.kiwi };
};
(async () => {
  // today Dec 24; the feed is due Dec 26, misting Dec 26, the Thermostat Dec 27, the Mat Jan 10
  let T = await boot(store({ from: "2026-12-22", to: "2026-12-30" }));
  let p = await page(T);
  assert.ok(p.a.away && /^With The Sitter/.test(p.a.statusText), `feed: ${p.a.statusText}`);
  assert.deepStrictEqual(p.rows.Misting && p.rows.Misting[0], "With The Sitter", J(p.rows));
  assert.deepStrictEqual(p.rows.Thermostat && p.rows.Thermostat[0], "With The Sitter", J(p.rows));
  assert.ok(/Due In 17d/.test(p.rows.Mat[0]), `after the trip: ${J(p.rows)}`);
  for (const [l, v, c] of p.tiles.filter(([l]) => /Feeding|Misting|Gear/.test(l))) assert.ok(v === "With The Sitter" && !/\b(warn|late)\b/.test(c), `${l}: ${J(p.tiles)}`);
  assert.ok(!/Due In [12]d/.test(T.$("#app").textContent), "no amber Due In on the trip");
  // off the trip: the same jobs read as due soon
  T = await boot(store(null));
  p = await page(T);
  assert.ok(!p.a.away && /Next Feed/.test(p.a.statusText), p.a.statusText);
  assert.ok(/Due In 2d/.test(p.rows.Misting[0]) && /Due In 3d/.test(p.rows.Thermostat[0]), J(p.rows));
  console.log("test3641 ok: a Corkbark job due later in a trip says With The Sitter");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
