// test3640 (R11 blocker 7 and finding 14, Corkbark with the shared look): on a Pet Sitter trip the animal page's tiles say
// "With The Sitter", not colored, as the hero, the rows and Today do (the feed, the care and the gear tiles); off the trip a
// late tile says "Overdue 7d" like every other line, never "7d Late".
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const J = JSON.stringify;
const it = (uid, summary, d) => ({ uid, summary, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
const store = (sitter) => ({
  "reptileroom/animals.json": J([
    it("u-rex", "Rex", { id: "rex", species: "Ball Python", group: "snake", feedDays: 7, prey: "Small Rat", acquired: "2025-01-01", added: "2025-01-01", gear: [{ name: "Thermostat", kind: "heat", every: 30, last: "2026-11-20" }] }),
    it("u-fern", "Fern", { id: "fern", species: "Crested Gecko", group: "lizard", feedMode: "none", acquired: "2025-01-01", added: "2025-01-01", care: { mist: 1 }, careSet: { mist: "2026-12-19" } }),
  ]),
  "reptileroom/log.json": J([it("u-l1", "x", { id: "l1", type: "feed", animalId: "rex", date: "2026-12-10", prey: "Small Rat", sortKey: Date.parse("2026-12-10T15:00:00Z") })]),
  "reptileroom/settings.json": J({ pro: true, ...(sitter ? { sitter } : {}) }),
});
const tilesOf = async (T, id) => {
  T.R.ui.animal = id; T.R.render(); await sleep(30);
  return T.$$(".k-tile").map((t) => ({ l: t.querySelector(".k-tile-l").textContent.trim(), v: t.querySelector(".k-tile-v").textContent.trim(), c: t.className }));
};
(async () => {
  // today Dec 24 (the rig); Rex's feed was due Dec 17, the Thermostat Dec 20; Fern's misting is due every day
  let T = await boot(store(null));
  assert.ok(T.w.APPKIT, "the shared look is loaded");
  let rex = await tilesOf(T, "rex");
  const feed = rex.find((t) => t.l === "Feeding"), gear = rex.find((t) => t.l === "Gear");
  assert.ok(feed && feed.v === "Overdue 7d" && /late/.test(feed.c), J(rex));
  assert.ok(gear && gear.v === "Overdue 4d" && /late/.test(gear.c), J(rex));
  assert.ok(!rex.some((t) => /Late/.test(t.v)), `no "Nd Late": ${J(rex)}`);
  let fern = await tilesOf(T, "fern");
  assert.ok(fern.some((t) => /^Overdue \d+d$/.test(t.v) && /late/.test(t.c)), J(fern));
  // on a trip Dec 22 - Dec 30 (Back Dec 30): every tile with the sitter says so, uncolored
  T = await boot(store({ from: "2026-12-22", to: "2026-12-30" }));
  assert.ok(T.R.model.away && T.R.model.away.now, "on the trip");
  rex = await tilesOf(T, "rex");
  assert.ok(!T.$(".k-hero .k-hero-st"), "the hero has no status line: the Feeding tile says it (declutter, Dec 29 2026)");
  for (const l of ["Feeding", "Gear"]) { const t = rex.find((x) => x.l === l); assert.ok(t && t.v === "With The Sitter" && !/\b(late|warn|ok)\b/.test(t.c), `${l}: ${J(rex)}`); }
  fern = await tilesOf(T, "fern");
  const mist = fern.find((t) => /Mist/.test(t.l));
  assert.ok(mist && mist.v === "With The Sitter" && !/\b(late|warn)\b/.test(mist.c), J(fern));
  assert.ok(!T.$$(".k-tile").some((t) => /Late|Overdue/.test(t.textContent)), "nothing late on the trip");
  console.log("test3640 ok: Corkbark's tiles say With The Sitter on a trip and Overdue Nd off it");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
