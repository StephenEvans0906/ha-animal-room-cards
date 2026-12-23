// Redesign B (test517): fixes from the review. A tank the user named "🐟 Second Button" keeps its name everywhere (the
// app's "Log It As" / "Also Offer" words change only the card's own labels, and a user's emoji is never turned into an
// icon). A widget water-test row and a quick Test (also when Test was already picked) show the Log tab. The Log sheet
// doesn't throw away a typed note: it asks first (tap again to discard). Escape closes the menu, not the page under it.
// Purchase picked in a tank's Log sheet goes back to that tank. Calculators opened from More go back to More.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot({ pro: true }); await seed(h);
  const { R, RA, card, w, $ } = h;
  const r = await h.send("fish_tank_update", { add: true, tank: "🐟 Second Button", changes: { group: "Fish", size: "10 gal", wcDays: 7, livestock: [] } });
  assert.ok(r.ok); await h.tick(80);
  await h.tap($("nav_tanks"));
  const odd = card()._model().tanks.find((t) => t.name === "🐟 Second Button");
  const tc = R(`.tc[data-open="${odd.uid}"]`);
  assert.ok(/🐟 Second Button/.test(tc.textContent), "the card keeps the name and its emoji");
  await h.tap(tc);
  assert.strictEqual(R("#mtitle").textContent, "🐟 Second Button");
  card()._state.editing = odd.uid; await h.render();
  assert.strictEqual(R("#ed_name").value, "🐟 Second Button", "Edit Tank's name box holds the real name");
  await h.tap("#edcancel"); await h.tap("#close");
  // a widget water-test row opens the Log tab on the test form
  const rose = card()._model().tanks.find((t) => t.name === "Black Rose");
  card().widgetOpen(rose.id, "test"); await h.tick();
  assert.ok(card()._state.ttab === "log" && !R("#tp-log").hidden && R("#ev").value === "test", "widget test row → Log tab");
  // a quick Test with Test already picked still shows the Log tab
  await h.tap("#tt-overview");
  await h.tap(R("#tp-overview [data-test]"));
  assert.strictEqual(card()._state.ttab, "log", "quick Test → Log tab");
  // a typed note isn't lost to the Log sheet
  R("#fnote").value = "Cloudy water"; R("#fnote").dispatchEvent(new w.Event("input", { bubbles: true }));
  await h.tap("#tt-overview"); await h.tap("#tpfab");
  const n0 = h.toast();
  await h.tap('[data-logkind="wc"]');
  assert.ok(/Not saved yet/i.test(h.toast()) && R("#sheetov"), `the sheet asks first (${h.toast()})`);
  await h.tick(700); await h.tap('[data-logkind="wc"]');
  assert.ok(!R("#sheetov") && R("#ev").value === "wc", "the second tap goes on");
  // Escape closes the menu only
  await h.tap("#tpmenu");
  R(".amenu [role=menuitem]").dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true })); await h.tick();
  assert.ok(!R(".amenu") && R("#ov .tpage"), "Escape: the menu closes, the tank stays");
  // Purchase from a tank's Log sheet goes back to the tank
  await h.tap("#tt-overview"); await h.tap("#tpfab"); await h.tap('[data-logkind="expense"]');
  assert.strictEqual(card()._state.modal, "buy");
  assert.ok(await h.back());
  assert.ok(!card()._state.modal && card()._state.open === rose.uid, "Back from Purchase → the tank");
  // Calculators from More → Back → More
  await h.tap("#close");
  await h.tap($("nav_more")); await h.tap($("morehome").querySelector('[data-more="calc"]'));
  assert.strictEqual(card()._state.modal, "calc");
  assert.ok(await h.back());
  assert.ok(!$("dataview").classList.contains("hidden") && $("nav_more").getAttribute("aria-selected") === "true", "Back from Calculators → More");
  console.log("test517 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
