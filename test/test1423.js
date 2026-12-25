// Breeding (test1423, the app): Tanks ⋮ → Breeding, the whole room. Berried Now (each with its hatch), Expected Hatches
// (soonest first; "About" for the default, "Around" when the linked species has the guide's brood figure), and Colony
// Growth this month (Siphon Pro: the net change, start → now, born; Free sees how many colonies and a ⭐ button that asks
// for Pro). A row opens its tank on Livestock; Back (✕ or Android) goes back to Breeding, then Tanks. No livestock: no
// menu item. The dashboard has none of it.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const EXTRA = ["app/www/breeding.js"];
const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };

const setup = async (pro) => {
  const h = await boot({ extra: EXTRA, pro });
  const log = (t, a) => h.send("fish_log", { tank: t, ...a });
  // the guide's figure for cherry shrimp (another helper fills the guide; here it is set for the test)
  const cherry = h.w.SpeciesData.byId("neocaridina-shrimp"); cherry.brood = [24, 30]; cherry.broodTyp = 28; delete cherry.broodAbout; // (a firm figure; the real one is About, test1168)
  return { h, log };
};
(async () => {
  {
    const h = await boot({ extra: EXTRA });
    ok(await h.send("fish_tank_update", { add: true, tank: "Empty", changes: { group: "Fish", livestock: [] } })); await h.tick(120);
    await h.tap("#appmenu");
    assert.ok(h.R("#sgdopen") || h.R("#exportopen"), "the menu is open");
    assert.ok(!h.R("#bropen"), "no livestock: no Breeding in the menu");
  }
  const { h, log } = await setup(true);
  ok(await h.send("fish_tank_update", { add: true, tank: "Rack 1", changes: { group: "Shrimp", livestock: [{ name: "Reds", count: 20, species: "neocaridina-shrimp" }] } }));
  ok(await h.send("fish_tank_update", { add: true, tank: "Rack 2", changes: { group: "Shrimp", livestock: [] } }));
  ok(await h.send("fish_tank_update", { add: true, tank: "Snail Tub", changes: { group: "Invert", livestock: [] } }));
  ok(await log("Rack 2", { type: "added", what: "Blue Velvet", count: 10, date: "2026-11-01" }));
  ok(await log("Rack 2", { type: "count", what: "Blue Velvet", count: 30, date: "2026-11-25" }));
  ok(await log("Rack 2", { type: "berried", what: "Blue Velvet", count: 3, date: "2026-12-01" }));
  ok(await log("Rack 2", { type: "birth", what: "Blue Velvet", count: 25, date: "2026-12-06" }));
  ok(await log("Rack 2", { type: "berried", what: "Blue Velvet", count: 2, date: "2026-12-15" }));
  ok(await log("Rack 1", { type: "berried", what: "Reds", count: 4, date: "2026-12-05" }));
  ok(await log("Snail Tub", { type: "added", what: "Ramshorns", count: 5, date: "2026-12-02" }));
  ok(await log("Snail Tub", { type: "birth", what: "Ramshorns", count: 40, date: "2026-12-18" }));
  ok(await log("Snail Tub", { type: "loss", what: "Ramshorns", count: 3, date: "2026-12-19" }));
  await h.tick(150);
  await h.tap("#appmenu");
  const item = h.R("#bropen");
  assert.ok(item && h.sq(item.textContent) === "Breeding" && item.getAttribute("role") === "menuitem", "Breeding in the Tanks menu");
  await h.tap(item);
  assert.strictEqual(h.card()._state.modal, "breed");
  assert.strictEqual(h.sq(h.R("#mtitle").textContent), "Breeding");
  assert.strictEqual(h.R("#close").getAttribute("aria-label"), "Back");
  const heads = h.RA(".brh3").map((x) => h.sq(x.textContent));
  assert.deepStrictEqual(heads, ["Berried Now", "Expected Hatches", "Colony Growth In Dec"]);
  const sec = (name) => h.RA(".brh3").find((x) => h.sq(x.textContent) === name).nextElementSibling;
  const lines = (name) => [...sec(name).querySelectorAll(".britem")].map((b) => h.sq(b.textContent).replace(/›$/, "").trim());
  // berried now, oldest spell first; the guide's figure says Around, the default About
  assert.deepStrictEqual(lines("Berried Now"), ["RedsRack 1Berried Since Dec 5 · 4 Seen · Hatch Around Jan 2", "Blue VelvetRack 2Berried Since Dec 15 · 2 Seen · Hatch About Jan 14"]);
  // expected hatches, soonest first, with days to go
  assert.deepStrictEqual(lines("Expected Hatches"), ["RedsRack 1Around Jan 2 · 13 Days To Go", "Blue VelvetRack 2About Jan 14 · 25 Days To Go"]);
  // colony growth this month: start of the month → now, born
  const tot = h.sq(h.R(".brtot").textContent);
  assert.strictEqual(tot, "+67This Month Across 2 Colonies · 30 → 97 · 65 Born", tot);
  // (Reds were typed into Add Tank with no log entries yet: no history to measure, so not listed)
  assert.deepStrictEqual([...h.R(".brtot").nextElementSibling.querySelectorAll(".britem")].map((b) => h.sq(b.textContent).replace(/›$/, "").trim()), ["RamshornsSnail Tub+42 · 0 → 42 · 40 Born", "Blue VelvetRack 2+25 · 30 → 55 · 25 Born"]);
  assert.ok(h.RA(".britem").every((b) => b.tagName === "BUTTON"), "rows are buttons");
  const css = h.card().shadowRoot.querySelector("style").textContent;
  assert.ok(/\.brm \.britem \{[^}]*min-height: 56px/.test(css), "rows at least 48px");
  // a row opens its tank on Livestock; ✕ goes back to Breeding
  await h.tap(sec("Berried Now").querySelector(".britem"));
  assert.strictEqual(h.card()._state.open, h.card()._model().tanks.find((x) => x.name === "Rack 1").uid);
  assert.strictEqual(h.card()._state.ttab, "livestock");
  assert.ok(h.R('[data-brrowcard="Reds"]').open, "its Breeding card");
  assert.ok(/Berried Since Dec 5 · 4 Seen · Hatch Around Jan 2/.test(h.sq(h.R('[data-brrowcard="Reds"]').textContent)));
  assert.ok(!/About: a typical/.test(h.sq(h.R('[data-brrowcard="Reds"]').textContent)), "the guide's figure: no About line");
  await h.tap("#close");
  assert.strictEqual(h.card()._state.modal, "breed", "✕: back to Breeding");
  // Android Back: tank (Livestock → Overview → closed) → Breeding → Tanks
  await h.tap(sec("Expected Hatches").querySelectorAll(".britem")[1]);
  assert.strictEqual(h.card()._state.open, h.card()._model().tanks.find((x) => x.name === "Rack 2").uid);
  assert.strictEqual(await h.back(), true); assert.strictEqual(h.card()._state.ttab, "overview");
  assert.strictEqual(await h.back(), true); assert.strictEqual(h.card()._state.modal, "breed", "Back: Breeding again");
  assert.strictEqual(await h.back(), true); assert.strictEqual(h.card()._state.modal, null);
  assert.ok(h.R("#tanks"), "on Tanks");
  // opened another way afterwards, a tank closes to Tanks as before
  await h.tap(h.R(`[data-open="${h.card()._model().tanks.find((x) => x.name === "Rack 1").uid}"]`));
  await h.tap("#close"); assert.strictEqual(h.card()._state.modal, null);

  // Free: berried and hatches, growth behind Pro
  const F = await setup(false);
  ok(await F.h.send("fish_tank_update", { add: true, tank: "Rack 1", changes: { group: "Shrimp", livestock: [] } }));
  ok(await F.log("Rack 1", { type: "added", what: "Cherry Shrimp", count: 10, date: "2026-11-01" }));
  ok(await F.log("Rack 1", { type: "berried", what: "Cherry Shrimp", date: "2026-12-10" }));
  await F.h.tick(150);
  await F.h.tap("#appmenu"); await F.h.tap("#bropen");
  const fb = F.h.sq(F.h.R(".brbody").textContent);
  assert.ok(/Berried Since Dec 10 · Hatch About Jan 9/.test(fb), fb);
  assert.ok(!F.h.R(".brtot"), "no growth numbers on Free");
  const pb = F.h.R("#brpro");
  assert.ok(pb && F.h.sq(pb.textContent) === "⭐ Colony Growth With Siphon Pro" || /Colony Growth With Siphon Pro/.test(F.h.sq(pb.textContent)), "the Pro button");
  assert.ok(/1 Colony Tracked/.test(fb));
  let why = null; F.h.w.document.addEventListener("siphon-pro", (e) => { why = e.detail && e.detail.why; });
  F.h.card().addEventListener("siphon-pro", (e) => { why = e.detail && e.detail.why; });
  await F.h.tap(pb);
  assert.strictEqual(why, "breeding", "asks for Pro");
  // empty room: the words for each part
  const E = await setup(true);
  ok(await E.h.send("fish_tank_update", { add: true, tank: "Black Rose", changes: { group: "Fish", livestock: [{ name: "Ember Tetras", count: 12 }] } }));
  await E.h.tick(120); await E.h.tap("#appmenu"); await E.h.tap("#bropen");
  const eb = E.h.sq(E.h.R(".brbody").textContent);
  assert.ok(/No berried females logged lately\. Log Berried from a tank's Livestock tab when you see eggs\./.test(eb), eb);
  assert.ok(/No hatches expected\./.test(eb) && /No colony counts yet\./.test(eb), eb);
  console.log("test1423 ok: the room's Breeding page, Pro and Free, back paths");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
