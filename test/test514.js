// Redesign B (test514): Android Back walks the app back one step at a time and never leaves the app early: the ⋮ menu,
// then the Log sheet, then an editor (Edit Tank), then a tank page on Water / Livestock / Log goes to Overview, then the
// tank page closes to the list it came from (Tanks), and Back on Tanks (the first tab, where Siphon opens) leaves the app.
// Also: Today → Tanks; Money → Tanks; a tank opened from Today goes back to Today; a More screen → More's list → Tanks;
// Quick Tips and the Pro sheet close first.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot({ pro: true }); await seed(h);
  const { R, card, $ } = h;
  const st = () => card()._state;
  const tab = () => ["today", "tanks", "money", "more"].find((k) => $(`nav_${k}`).getAttribute("aria-selected") === "true");
  await h.tap($("nav_tanks"));
  const rose = card()._model().tanks.find((t) => t.name === "Black Rose");
  await h.tap(R(`[data-open="${rose.uid}"]`));
  await h.tap("#tt-water");
  await h.tap("#tpmenu");
  assert.ok(R(".amenu"));
  assert.ok(await h.back(), "menu: handled"); assert.ok(!R(".amenu") && st().open === rose.uid && st().ttab === "water", "→ menu closed");
  await h.tap("#tpfab"); assert.ok(R("#sheetov"));
  assert.ok(await h.back()); assert.ok(!R("#sheetov") && st().ttab === "water", "→ sheet closed");
  st().editing = rose.uid; await h.render(); assert.ok(R("#edcancel"));
  assert.ok(await h.back()); assert.ok(!st().editing && st().open === rose.uid, "→ Edit Tank closed, the tank still open");
  assert.strictEqual(st().ttab, "water");
  assert.ok(await h.back()); assert.strictEqual(st().ttab, "overview", "→ Overview");
  assert.ok(await h.back()); assert.ok(!st().open && !R("#ov") && tab() === "tanks", "→ the Tanks list");
  assert.strictEqual(h.left.n, 0);
  assert.strictEqual(await h.back(), true, "Back on Tanks asks first (test6151)"); assert.ok(/Press Back Again To Leave/.test(h.toast()));
  assert.strictEqual(await h.back(), false, "Back on Tanks leaves"); assert.strictEqual(h.left.n, 1);
  // Money → Tanks
  await h.tap($("nav_money")); assert.ok(R("#ov.apptab"));
  assert.ok(await h.back()); assert.ok(tab() === "tanks" && !R("#ov"), "Money → Tanks");
  // a tank opened from Today goes back to Today, then Today → Tanks
  await h.tap($("nav_today"));
  const row = card().widgetRows()[0];
  await h.tap(R(`.trow[data-todayopen="${row.key}"]`)); assert.ok(R("#ov .tpage"));
  assert.ok(await h.back()); assert.ok(tab() === "today" && !R("#ov"), "→ Today");
  assert.ok(await h.back()); assert.ok(tab() === "tanks" && R("#tanks"), "Today → Tanks");
  // More: a screen → the list → Tanks
  await h.tap($("nav_more")); await h.tap($("morehome").querySelector('[data-more="about"]')); // (Units & Display went: US units only)
  assert.strictEqual($("dataview").getAttribute("data-grp"), "about");
  assert.ok(await h.back()); assert.ok(!$("dataview").hasAttribute("data-grp") && !$("dataview").classList.contains("hidden"), "→ More's list");
  assert.ok(await h.back()); assert.ok(tab() === "tanks" && !$("cardview").classList.contains("hidden"), "→ Tanks");
  // the Pro sheet and Quick Tips close first, over a tank page
  await h.tap($("nav_tanks")); await h.tap(R(`[data-open="${rose.uid}"]`));
  h.w.document.dispatchEvent(new h.w.CustomEvent("siphon-pro", { detail: { why: "x" } })); await h.tick();
  assert.ok(!$("prosheet").classList.contains("hidden"));
  assert.ok(await h.back()); assert.ok($("prosheet").classList.contains("hidden") && st().open === rose.uid, "the Pro sheet first");
  assert.strictEqual(h.left.n, 1, "never left early");
  console.log("test514 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
