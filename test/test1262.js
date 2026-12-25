// QA night (test1262), Siphon: a Today check-circle tap kept its 5-second timer in card._armT, the same field the
// shared "tap again" arm (_armFor: delete an entry, Archive, supply delete, Cancel Order, Clear Samples) keeps its
// timers object in. After one Today tap, _armFor threw ("Cannot create property ... on number") before it noted the
// arm time, so the second half of a double tap on a log entry's ✕ deleted it. Now the Today timer has its own field,
// and _armFor never trusts a bare timer id.
// Also: a species searched by an L-number however it is typed ("L-046", "l46", "L 46"), and a 📈 Graph closed by hand
// stays closed when the tank's Water tab is drawn again.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot({ pro: true }); await seed(h);
  const { R, card } = h;
  await h.tap(h.$("nav_today"));
  for (const g of h.RA("[data-tgopen]")) await h.tap(`[data-tgopen="${g.dataset.tgopen}"]`);
  const wc = card().widgetRows().find((r) => r.key.startsWith("wc|"));
  assert.ok(wc, "a water change row");
  await h.tap(R(`[data-todaycheck="${wc.key}"]`));
  assert.ok(/^Tap Again To Log: /.test(h.toast()), "the circle is armed");
  // the shared arm, as the log's ✕ uses it: no throw, the arm time is noted, so a tap right after is the same double tap
  const c = card();
  let reset = 0;
  assert.doesNotThrow(() => c._armFor("del", () => true, () => { reset++; }), "_armFor after a Today tap");
  c._tapTrusted = true;
  assert.strictEqual(c._armFresh("del"), true, "a tap right after arming is the rest of the double tap");
  assert.ok(c._armT && typeof c._armT === "object", "its timers stay an object");
  // even a stray timer id left in _armT is not trusted
  c._armT = 21;
  assert.doesNotThrow(() => c._armFor("arch", () => true, () => {}));
  assert.ok(c._armFresh("arch"));
  // and the Today circle still logs on its second tap
  const n = h.list("log").length;
  await h.tick(400);
  await h.tap(R(`[data-todaycheck="${wc.key}"]`), 20);
  assert.strictEqual(h.list("log").length, n + 1, "the second Today tap logs");
  // L-numbers
  const S = h.w.SpeciesData;
  for (const q of ["L046", "L-046", "l46", "L 46"]) assert.strictEqual((S.match(q) || {}).id, "zebra-pleco", q);
  assert.strictEqual((S.match("L-333") || {}).id, "king-tiger-pleco", "L-333");
  // the Graph stays closed
  await h.tap(h.$("nav_tanks"));
  const rose = card()._model().tanks.find((t) => t.name === "Black Rose");
  await h.tap(R(`[data-open="${rose.uid}"]`));
  await h.tap("#tt-water");
  const btn = R("#tp-water [data-wp]");
  if (btn) { await h.tap(btn); }
  const g = () => R("#tp-water details.graph");
  assert.ok(g() && g().open, "the Graph is open after a parameter is picked");
  g().open = false; g().dispatchEvent(new h.w.Event("toggle")); await h.tick();
  await h.tap("#tt-log"); await h.tap("#tt-water"); await h.render();
  assert.ok(g() && !g().open, "closed by hand, it stays closed after the Log tab and back");
  console.log("test1262 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
