// New Arrival Checklists in Siphon (test1361): livestock Added to a tank offers a quiet "New Arrival Checklist" card on the
// tank page's Overview (one per arrived row; Start Checklist / Dismiss, Dismiss toasts with Undo; an Added entry over 14 days
// old or a Move In is not offered). Started, its steps come from the row's linked guide entry (Quarantine 2-4 Weeks because a
// quarantine tank exists); each is a big checkbox row: checking toasts "✅ Done: <Step>" with Undo, unchecking toasts too;
// the Feed step logs a Feed entry ("· Feed Logged") that its Undo removes too; the water test step's Log A Test opens the
// tank's test form. All done: one line "Arrival Checklist Done ✓ (Dec 20)", which opens the steps again on a tap.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
const EXTRA = ["app/www/plant-data.js", "app/www/plants.js", "app/www/guide.js", "app/www/arrival.js"];

(async () => {
  const h = await boot({ extra: EXTRA });
  await seed(h);
  const c = h.card(), w = h.w;
  const ok = (r) => { assert.ok(r && r.ok !== false, JSON.stringify(r)); return r; };
  ok(await h.send("fish_tank_update", { add: true, tank: "QT 10", changes: { group: "Fish", quarantine: true, qDays: 28, livestock: [] } }));
  // a Move In is not an arrival
  ok(await h.send("fish_log", { tank: "black-rose", type: "added", what: "Moved Guppies", count: 2, extra: { move: "in", moveTank: "murder-bowl" } }));
  await h.tick(80);
  assert.ok(await c._logVia("fish_log", { tank: "black-rose", type: "added", what: "Neon Tetras", count: 4 }, null, "todo.fish_log"));
  await h.tick(80);
  // the row linked to the guide (as Edit Tank's species link stores it)
  const rawT = () => h.recs("tanks").find((x) => x.d.id === "black-rose").d;
  ok(await h.send("fish_tank_update", { tank: "black-rose", changes: { livestock: rawT().livestock.map((x) => (x.name === "Neon Tetras" ? { ...x, species: "neon-tetra" } : x)) } }));
  await h.tick(80);
  const t = () => c._model().tanks.find((x) => x.id === "black-rose");
  c._state.open = t().uid; c._state.modal = null; await h.render();
  const offers = () => h.RA(".arroff");
  assert.strictEqual(offers().length, 1, "one offer: Neon Tetras (not the Ember Tetras from Nov 1, not the Move In)");
  const off = offers()[0];
  assert.strictEqual(off.querySelector("h3").textContent, "New Arrival Checklist");
  assert.strictEqual(h.sq(off.querySelector(".muted").textContent), "A few steps to help the 4 Neon Tetras settle in.");
  assert.deepStrictEqual([...off.querySelectorAll("button")].map((b) => b.textContent), ["Start Checklist", "Dismiss"]);
  assert.ok(off.closest("#tp-overview"), "on the Overview tab");
  assert.ok(!h.w.document.querySelector("#ov[role=alertdialog]") && !h.R(".arr [aria-modal]"), "never a blocking popup");

  // Dismiss, Undo
  await h.tap(h.R("[data-arrdis]"), 150);
  assert.strictEqual(h.toast(), "✅ Checklist Dismissed: Neon Tetras");
  assert.strictEqual(offers().length, 0);
  assert.strictEqual(rawT().arrivals.length, 1); assert.strictEqual(rawT().arrivals[0].state, "off");
  await h.tap(h.$("toastact"), 200);
  assert.strictEqual(h.toast(), "↩️ Undone: Checklist Back");
  assert.strictEqual(offers().length, 1, "offered again");
  assert.deepStrictEqual(rawT().arrivals, []);

  // Start
  await h.tap(h.R("[data-arrgo]"), 150);
  assert.strictEqual(h.toast(), "✅ Arrival Checklist Started: Neon Tetras");
  assert.strictEqual(offers().length, 0);
  const rows = () => h.RA(".arr .arrst");
  const lab = (b) => b.querySelector("b").textContent;
  assert.deepStrictEqual(rows().map(lab), ["Float Bag Or Drip Acclimate", "Match Temp 70-79 °F", "Check pH 5.5-7.5", "Keep 6+ Together", "Quarantine 2-4 Weeks", "Lights Off First Day", "Feed Lightly From Day 2", "First Water Test In 3 Days"]);
  assert.ok(rows().every((b) => b.getAttribute("role") === "checkbox" && b.getAttribute("aria-checked") === "false"));
  assert.ok(/Neon Tetras · Added Dec 20 · 0 Of 8 Done/.test(h.R(".arr .arrh").textContent));
  assert.strictEqual(h.sq(rows()[7].querySelector(".arrdue").textContent), "Day 3 · Dec 23");
  const rec = () => rawT().arrivals[0];
  assert.strictEqual(rec().sp, "neon-tetra"); assert.strictEqual(rec().date, "2026-12-20"); assert.strictEqual(rec().state, "on");

  // check, Undo; check, uncheck
  const step = (id) => h.R(`.arrst[data-arrstep="${id}"]`);
  await h.tap(step("accl"), 150);
  assert.strictEqual(h.toast(), "✅ Done: Float Bag Or Drip Acclimate");
  assert.strictEqual(step("accl").getAttribute("aria-checked"), "true");
  assert.strictEqual(rec().done.accl, "2026-12-20");
  await h.tap(h.$("toastact"), 200);
  assert.strictEqual(h.toast(), "↩️ Undone: Float Bag Or Drip Acclimate");
  assert.strictEqual(step("accl").getAttribute("aria-checked"), "false");
  await h.tap(step("accl"), 150);
  await h.tap(step("accl"), 150);
  assert.strictEqual(h.toast(), "↩️ Not Done: Float Bag Or Drip Acclimate");
  assert.ok(!h.$("toastact").classList.contains("hidden"), "unchecking has Undo too");
  await h.tap(h.$("toastact"), 200);
  assert.strictEqual(step("accl").getAttribute("aria-checked"), "true", "Undo of an uncheck checks it again");

  // Feed: logs a Feed entry; Undo removes both
  const feeds = () => h.recs("log").filter((x) => x.d.type === "feed" && x.d.tankId === "black-rose").length;
  const f0 = feeds();
  await h.tap(step("feed"), 250);
  assert.strictEqual(h.toast(), "✅ Done: Feed Lightly From Day 2 · Feed Logged");
  assert.strictEqual(feeds(), f0 + 1, "a Feed entry");
  assert.ok(rec().logs.feed, "the entry's id is kept with the step");
  await h.tap(h.$("toastact"), 400);
  assert.strictEqual(h.toast(), "↩️ Undone: Feed Lightly From Day 2 · Feed Entry Removed");
  assert.strictEqual(feeds(), f0, "the Feed entry went");
  assert.strictEqual(step("feed").getAttribute("aria-checked"), "false");
  assert.ok(!rec().logs.feed);

  // Log A Test: the tank's test form
  await h.tap(h.R("[data-arrtest]"), 150);
  assert.strictEqual(c._state.ev, "test"); assert.strictEqual(c._state.ttab, "log");
  assert.strictEqual(h.toast(), "📊 Log A Test: Check off the step once it's saved.");
  c._state.ttab = "overview"; await h.render();

  // everything done: one line
  for (const id of ["temp", "water", "group", "quar", "lights", "feed", "test"]) await h.tap(step(id), id === "feed" ? 250 : 150);
  assert.strictEqual(h.toast(), "✅ Done: First Water Test In 3 Days · Arrival Checklist Done");
  assert.strictEqual(rec().doneAt, "2026-12-20");
  const fin = h.R(".arrdone");
  assert.ok(fin && !h.R(".arr .arrst"), "collapsed");
  assert.strictEqual(fin.firstChild.textContent, "Arrival Checklist Done ✓ (Dec 20)");
  assert.strictEqual(fin.getAttribute("aria-expanded"), "false");
  await h.tap(fin, 100);
  assert.strictEqual(h.R(".arrdone").getAttribute("aria-expanded"), "true");
  assert.strictEqual(h.RA(".arr .arrst").length, 8, "a tap shows the steps");
  await h.tap(h.R(".arrdone"), 100);
  assert.ok(!h.R(".arr .arrst"));
  assert.strictEqual(offers().length, 0, "not offered again for the same arrival");

  // the dashboard layout never shows it (the card without the app layout)
  const d = await boot({ layout: false, extra: EXTRA });
  await seed(d);
  await d.send("fish_log", { tank: "black-rose", type: "added", what: "Neon Tetras", count: 4 }); await d.tick(80);
  const dc = d.card(); dc._state.open = dc._model().tanks.find((x) => x.id === "black-rose").uid; await d.render();
  assert.ok(!d.R(".arr") && !/Arrival Checklist/.test(d.root().innerHTML), "no checklist outside the app layout");
  console.log("test1361 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
