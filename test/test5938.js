// Cycling Tracker: fish-in or fishless (test5938; s-betta, Dec 30 2026: her betta was in the tank and the card said "The
// bacteria need an ammonia source: a pinch of fish food… or bottled ammonia"; ammonia 1.0 with a fish got no "change
// water now"). The card asks With Fish / Fishless (aria-pressed; saved as cycling.how, toast with Undo); unset, a tank
// with animals in it is With Fish. With fish: feed lightly, a conditioner, test every day or two, never "bottled ammonia";
// ammonia or nitrite at 0.25 ppm or more says change 25–50% today and retest tomorrow. Fishless keeps the ammonia source.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
const EXTRA = ["cards/share-card.js", "app/www/habits.js", "app/www/away.js", "app/www/cycling.js"];
(async () => {
  const h = await boot({ extra: EXTRA });
  await seed(h);
  const { w } = h, c = h.card(), S = w.ARC.CYCLE.stage;
  // the stage's words (pure)
  const T = (date, nh3, no2, no3) => ({ date, nh3, no2, no3 });
  let r = S([], "2026-12-01", "2026-12-20", "fish");
  assert.ok(/feed lightly/.test(r.say) && /conditioner/.test(r.say) && !/bottled ammonia|ammonia source/.test(r.say), r.say);
  assert.strictEqual(r.act, ""); assert.strictEqual(r.how, "fish");
  r = S([T("2026-12-05", 1, 0, 0)], "2026-12-01", "2026-12-20", "fish");
  assert.strictEqual(r.act, "Ammonia 1 ppm with fish in: change 25–50% of the water today (with a conditioner) and retest tomorrow.");
  assert.ok(r.say.startsWith(r.act) && !/ammonia source/.test(r.say));
  r = S([T("2026-12-05", 2, 0, 0), T("2026-12-09", 0.5, 0.25, 5)], "2026-12-01", "2026-12-20", "fish");
  assert.ok(/^Ammonia 0\.5 ppm and Nitrite 0\.25 ppm with fish in/.test(r.act), r.act);
  r = S([T("2026-12-05", 0.1, 0, 0)], "2026-12-01", "2026-12-20", "fish"); assert.strictEqual(r.act, "", "under 0.25: no action line");
  r = S([T("2026-12-05", 1, 0, 0)], "2026-12-01", "2026-12-20", "fishless");
  assert.strictEqual(r.act, ""); assert.ok(/ammonia source/.test(r.say), "fishless: unchanged");
  assert.ok(/ammonia source/.test(S([], "2026-12-01", "2026-12-20").say), "no how: fishless, as before");
  // in the app: a tank with a betta in it, cycling
  const ok = (x) => { assert.ok(x && x.ok !== false, JSON.stringify(x)); return x; };
  ok(await h.send("fish_tank_update", { add: true, tank: "Bubbles", changes: { group: "Fish", started: "2026-12-01", waterParams: [{ k: "nh3" }, { k: "no2" }, { k: "no3" }], livestock: [{ name: "Betta", count: 1 }], cycling: { on: true, since: "2026-12-01" } } }));
  ok(await h.send("fish_log", { tank: "bubbles", type: "test", date: "2026-12-18", extra: { p_nh3: 1, p_no2: 0, p_no3: 0 } }));
  await h.tick(80);
  const tk = () => c._model().tanks.find((x) => x.id === "bubbles"), raw = () => h.recs("tanks").find((x) => x.d.id === "bubbles").d;
  Object.assign(c._state, { open: tk().uid, modal: null, appMenu: null, ttab: "overview" }); await h.render();
  const card = () => h.R(".cyc"), btn = (k) => card().querySelector(`[data-cychow="${k}"]`);
  assert.ok(card(), "the tracker shows");
  assert.strictEqual(card().querySelector(".cychow").getAttribute("aria-label"), "Cycle Type");
  assert.strictEqual(btn("fish").getAttribute("aria-pressed"), "true", "animals in the tank: With Fish");
  assert.strictEqual(btn("fishless").getAttribute("aria-pressed"), "false");
  assert.ok(/⚠️ Ammonia 1 ppm with fish in: change 25–50% of the water today/.test(card().querySelector(".cycact").textContent));
  assert.ok(!/bottled ammonia|ammonia source/.test(card().textContent), card().textContent);
  // pick Fishless: saved, toast with Undo
  await h.tap(btn("fishless"), 300);
  assert.strictEqual(h.toast(), "✅ Fishless Cycle: Bubbles");
  assert.strictEqual(raw().cycling.how, "fishless");
  assert.strictEqual(btn("fishless").getAttribute("aria-pressed"), "true");
  assert.ok(/ammonia source/.test(card().textContent) && !card().querySelector(".cycact"));
  await h.tap(h.$("toastact"), 300);
  assert.strictEqual(h.toast(), "↩️ Undone: Cycle Type");
  assert.ok(!raw().cycling.how && raw().cycling.on, JSON.stringify(raw().cycling));
  assert.strictEqual(btn("fish").getAttribute("aria-pressed"), "true");
  // an empty tank: Fishless; With Fish chosen stays
  ok(await h.send("fish_tank_update", { add: true, tank: "Empty", changes: { group: "Fish", started: "2026-12-10", livestock: [], cycling: { on: true, since: "2026-12-10" } } }));
  await h.tick(80);
  Object.assign(c._state, { open: c._model().tanks.find((x) => x.id === "empty").uid, ttab: "overview" }); await h.render();
  assert.strictEqual(btn("fishless").getAttribute("aria-pressed"), "true", "no animals: Fishless");
  await h.tap(btn("fish"), 300);
  assert.strictEqual(h.toast(), "✅ Fish-In Cycle: Empty");
  assert.strictEqual(btn("fish").getAttribute("aria-pressed"), "true");
  console.log("ok - the Cycling Tracker asks With Fish / Fishless and gives fish-in advice");
  console.log("test5938 passed");
  process.exit(0);
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
