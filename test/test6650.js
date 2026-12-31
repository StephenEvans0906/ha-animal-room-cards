// Duet E8 #1 (test6650): while one of Siphon's aria-modal dialogs is open (Add A Tank, the tank page), a refusal or a result
// is also written into a hidden role=status inside that dialog, so iPhone VoiceOver (which can't see outside an open
// aria-modal dialog) reads it. The #toast goes quiet meanwhile so TalkBack doesn't read it twice, and is polite again after.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot({ pro: true }); await seed(h);
  const { R, card, $, tick } = h;
  // no dialog: only the #toast speaks
  card()._toast("✅ Hello"); await tick(150);
  assert.strictEqual($("toast").getAttribute("aria-live"), "polite");
  assert.ok(!h.root().querySelector(".dlgsay"), "nothing written in the card");
  // Add A Tank open, Save with no name
  const s = card()._state; s.open = null; s.modal = "addtank"; card()._render(); await tick();
  const dlg = h.root().querySelector('[role="dialog"][aria-modal="true"]'); assert.ok(dlg, "Add A Tank is open");
  R("#edsave2").click(); await tick(200);
  assert.match(h.toast(), /Give It A Name/);
  const say = h.root().querySelector('[role="dialog"][aria-modal="true"] > .dlgsay');
  assert.ok(say, "a live region inside the dialog"); assert.strictEqual(say.getAttribute("role"), "status");
  assert.match(say.textContent, /Give It A Name/);
  assert.strictEqual($("toast").getAttribute("aria-live"), "off", "the toast outside is quiet while the dialog speaks");
  // two toasts in a row: only the newer one is said
  card()._toast("⚠️ First"); card()._toast("⚠️ Second"); await tick(200);
  assert.match(h.root().querySelector('[role="dialog"][aria-modal="true"] > .dlgsay').textContent, /Second/);
  // the dialog closes: the toast speaks again
  s.modal = null; card()._render(); await tick();
  card()._toast("✅ Done"); await tick(200);
  assert.strictEqual($("toast").getAttribute("aria-live"), "polite");
  console.log("test6650 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
