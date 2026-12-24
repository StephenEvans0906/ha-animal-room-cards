// iPhone screen sweep (test710, docs/launch/iphone-sweep.md): a tank page's Log tab has no floating + Log button. The tab holds
// the Log form itself, and on a small iPhone (an SE, 375 wide) the floating button sat over the form's own Log button and its
// fields. Every other tab keeps it, and it still opens the Log sheet for that tank; going back to Overview brings it back.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot({ pro: true }); await seed(h);
  const { R, card } = h;
  await h.tap(h.$("nav_tanks"));
  const rose = card()._model().tanks.find((t) => t.name === "Black Rose");
  await h.tap(R(`[data-open="${rose.uid}"]`));
  for (const k of ["overview", "water", "livestock"]) { await h.tap(`#tt-${k}`); assert.ok(R("#tpfab"), `${k}: + Log is there`); }
  await h.tap("#tt-log");
  assert.ok(R("#tp-log #ev") && R("#tp-log #logbtn"), "Log: the form is there");
  assert.ok(!R("#tpfab"), "Log: no floating + Log over the form");
  // a quick button that opens the Log tab (a test) doesn't bring it back either
  await h.tap("#tt-overview"); assert.ok(R("#tpfab"), "back on Overview: + Log again");
  await h.tap(R("#tp-overview [data-test]"));
  assert.strictEqual(card()._state.ttab, "log"); assert.ok(!R("#tpfab"), "the test form: no + Log");
  await h.tap("#tt-overview"); await h.tap("#tpfab");
  assert.ok(R("#sheetov"), "+ Log still opens the Log sheet");
  console.log("test710 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
