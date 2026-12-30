// Cycling Tracker in the app (test2051): a tank page's ⋮ → Track Cycling starts it (toast with Undo; a tank tracking its
// own list of water values without Ammonia / Nitrite / Nitrate gets them, without targets). The Overview card reads the
// Water Tests logged since the start: the stage (a list with the current step marked), the latest readings, plain
// guidance; "✅ Looks Cycled" after a week of zero ammonia and nitrite. Log A Test opens the tank's test form. Mark As
// Cycled / Stop Tracking end it (Undo brings it back); a confirmed tank shows "Cycled ✓ (Dec 20)". Add Tank's "Track
// Cycling (New Tank)" starts it in the same save. Share Tank never says anything about it.
const assert = require("assert");
const { boot, seed, tick } = require("./app-boot.js");
const EXTRA = ["cards/share-card.js", "app/www/habits.js", "app/www/away.js", "app/www/cycling.js"];

(async () => {
  const h = await boot({ extra: EXTRA });
  await seed(h);
  const { w } = h, c = h.card();
  const ok = (r) => { assert.ok(r && r.ok !== false, JSON.stringify(r)); return r; };
  // a tank with its own water values (no nitrite)
  ok(await h.send("fish_tank_update", { add: true, tank: "Cube", changes: { group: "Fish", started: "2026-12-01", waterParams: [{ k: "temp", lo: 74, hi: 80 }, { k: "nh3" }], livestock: [] } }));
  await h.tick(80);
  const tk = () => c._model().tanks.find((x) => x.id === "cube");
  const raw = () => h.recs("tanks").find((x) => x.d.id === "cube").d;
  Object.assign(c._state, { open: tk().uid, modal: null, appMenu: "tank" }); await h.render();
  const item = h.R("[data-cycstart]");
  assert.ok(item && item.getAttribute("role") === "menuitem" && /Track Cycling/.test(item.textContent));
  await h.tap(item, 200);
  assert.strictEqual(h.toast(), "✅ Tracking Cycling: Cube · Nitrite, Nitrate Added To Water Tests");
  assert.strictEqual(JSON.stringify(raw().cycling), '{"on":true,"since":"2026-12-20"}');
  assert.strictEqual(raw().waterParams.map((p) => p.k).join(), "temp,nh3,no2,no3");
  assert.ok(raw().waterParams.slice(2).every((p) => p.lo == null && p.hi == null), "no targets");
  assert.ok(!c._state.appMenu, "the menu closed");
  const card = () => h.R(".cyc");
  assert.ok(card() && card().closest("#tp-overview"), "on the Overview");
  assert.strictEqual(card().querySelector("h2").textContent, "🔄 Cycling Tracker");
  assert.strictEqual(card().getAttribute("aria-label"), "Cycling Tracker");
  assert.ok(/Started Dec 20 · Day 1 · Getting Started/.test(h.sq(card().querySelector(".cych").textContent)));
  // Undo: off again, the values put back
  await h.tap(h.$("toastact"), 300);
  assert.strictEqual(h.toast(), "↩️ Undone: Not Tracking Cycling");
  assert.strictEqual(raw().waterParams.map((p) => p.k).join(), "temp,nh3");
  assert.strictEqual(raw().cycling.on, false); assert.ok(!card());
  // started on Dec 1 (as if from Add Tank), with tests
  ok(await h.send("fish_tank_update", { tank: "cube", changes: { cycling: { on: true, since: "2026-12-01" }, waterParams: [{ k: "nh3" }, { k: "no2" }, { k: "no3" }] } }));
  const test = (date, nh3, no2, no3) => h.send("fish_log", { tank: "cube", type: "test", date, extra: { p_nh3: nh3, p_no2: no2, p_no3: no3 } });
  ok(await test("2026-11-20", 8, 8, 0)); // (before the start: doesn't count)
  ok(await test("2026-12-03", 2, 0, 0));
  await h.tick(80); await h.render();
  const cur = () => { const x = card().querySelector('[aria-current="step"]'); return x ? h.sq(x.textContent) : ""; };
  assert.strictEqual(cur(), "1 Ammonia Spike");
  assert.strictEqual(h.sq(card().querySelector(".cycsteps").getAttribute("aria-label")), "Cycle Stages");
  assert.ok(/Latest Dec 3: Ammonia 2 · Nitrite 0 · Nitrate 0 ppm/.test(card().textContent));
  ok(await test("2026-12-08", 1, 2, 5)); await h.tick(80); await h.render();
  assert.strictEqual(cur(), "2 Nitrite Spike");
  assert.ok(/(Done)/.test(card().querySelector(".cycst.done").textContent), "an earlier step says done to a screen reader");
  ok(await test("2026-12-12", 0, 0, 20)); await h.tick(80); await h.render();
  assert.strictEqual(cur(), "3 Nitrate Only");
  assert.ok(!/Looks Cycled/.test(card().textContent), "8 days of zero needed: not yet");
  assert.ok(/once they stay at zero for a week/.test(card().textContent));
  ok(await test("2026-12-19", 0, 0, 30)); await h.tick(80); await h.render();
  assert.ok(/✅ Looks Cycled/.test(card().textContent), card().textContent);
  assert.ok(/have read zero for 7 days/.test(card().textContent));
  assert.strictEqual([...card().querySelectorAll("button")].map((b) => b.textContent).join("|"), "With Fish|Fishless|Log A Test|Mark As Cycled|Stop Tracking"); // (With Fish / Fishless: test5938)
  assert.strictEqual(card().querySelector("[data-cycoff]").getAttribute("aria-label"), "Stop Tracking Cycling For Cube");
  assert.ok(/\.cycbtns > button \{ min-height: 48px/.test(card().parentNode.innerHTML) || /min-height: 48px/.test(h.R("#tp-overview style").textContent), "48px buttons");
  // Log A Test: the tank's test form
  await h.tap(card().querySelector("[data-cyctest]"), 150);
  assert.ok(c._state.open === tk().uid && c._state.ev === "test" && c._state.ttab === "log" && h.R("#tp-log") && !h.R("#tp-log").hidden, "the test form opened: Cube's Log tab, Water Test");
  Object.assign(c._state, { open: tk().uid, modal: null, ttab: "overview", logSheet: false }); await h.render();
  // Mark As Cycled, Undo, again
  await tick(500);
  await h.tap(h.R("[data-cycdone]"), 200);
  assert.strictEqual(h.toast(), "✅ Marked As Cycled: Cube");
  assert.strictEqual(raw().cycling.on, false); assert.strictEqual(raw().cycling.done, "2026-12-20"); assert.strictEqual(raw().cycling.since, "2026-12-01");
  assert.ok(/Cycled ✓ \(Dec 20\)/.test(h.R(".cycfin").textContent));
  await h.tap(h.$("toastact"), 300);
  assert.strictEqual(h.toast(), "↩️ Undone: Tracking Cycling Again");
  assert.strictEqual(raw().cycling.on, true); assert.ok(!raw().cycling.done);
  await tick(500);
  await h.tap(h.R("[data-cycoff]"), 200);
  assert.strictEqual(h.toast(), "✅ Stopped Tracking Cycling: Cube");
  assert.ok(!h.R(".cyc"), "stopped: no card");
  assert.ok(raw().cycling.off === "2026-12-20");
  // the ⋮ menu offers it again
  c._state.appMenu = "tank"; await h.render();
  assert.ok(h.R("[data-cycstart]"));
  c._state.appMenu = null;

  // Share Tank: no cycling words, whatever the stage
  ok(await h.send("fish_tank_update", { tank: "cube", changes: { cycling: { on: true, since: "2026-12-01" } } })); await h.tick(80);
  const sd = JSON.stringify(c._shareData(tk())), sh = c._shareHtml(tk());
  assert.ok(!/cycl/i.test(sd) && !/Cycl|Nitrate Only|Spike/.test(sh), "nothing about cycling on the share card");

  // Add Tank: "Track Cycling (New Tank)" (the app layout only)
  Object.assign(c._state, { open: null, modal: "addtank" }); await h.render();
  const box = h.R("#ed_cycling");
  assert.ok(box && /Track Cycling \(New Tank\)/.test(box.parentNode.textContent));
  box.checked = true; box.dispatchEvent(new w.Event("change", { bubbles: true }));
  await h.render();
  assert.ok(h.R("#ed_cycling").checked, "kept through a redraw");
  h.R("#ed_name").value = "Nano"; await h.tap("#edsave", 400);
  assert.strictEqual(h.toast(), "✅ Added Nano");
  assert.strictEqual(JSON.stringify(h.recs("tanks").find((x) => x.d.name === "Nano").d.cycling), '{"on":true,"since":"2026-12-20"}');
  assert.ok(h.recs("tanks").find((x) => x.d.name === "Nano").d.fat.cycling > 0, "stamped like every initial setting");
  // closed without saving: the next Add Tank starts unchecked
  Object.assign(c._state, { open: null, modal: "addtank" }); await h.render();
  h.R("#ed_cycling").checked = true; h.R("#ed_cycling").dispatchEvent(new w.Event("change", { bubbles: true }));
  c._state.modal = null; await h.render();
  // the next Add Tank starts unchecked; a tank added without it has none
  Object.assign(c._state, { open: null, modal: "addtank" }); await h.render();
  assert.ok(!h.R("#ed_cycling").checked);
  h.R("#ed_name").value = "Pico"; await h.tap("#edsave", 400);
  assert.ok(!h.recs("tanks").find((x) => x.d.name === "Pico").d.cycling);
  // a broken value: the page still draws
  ok(await h.send("fish_tank_update", { tank: "pico", changes: { cycling: "yes" } })); await h.tick(80);
  Object.assign(c._state, { open: c._model().tanks.find((x) => x.id === "pico").uid, modal: null, ttab: "overview" }); await h.render();
  assert.ok(h.R("#tp-overview") && !h.R(".cyc"));
  console.log("test2051 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
