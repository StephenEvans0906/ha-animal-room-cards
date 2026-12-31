// Siphon: ‹ Back on a second step (Stephen, Dec 30 2026: Log, then a kind by mistake, had no way back to the Log choices).
// A tank page's Log sheet → Water Change (the tank's Log tab form) or Purchase (its own form): a ‹ Back at the top left
// and Android Back go back to the Log sheet for that tank, nothing saved ("Nothing Saved"); typing asks first.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot();
  await seed(h);
  const c = h.card(), R = h.R, s = c._state;
  const tank = c._model().tanks.find((x) => !x.archived && !c._isPaused(x));
  const logs = () => JSON.stringify(c._items("todo.fish_log") || []).length;
  s.open = tank.uid; await h.render();
  const n0 = logs();
  // 1. tank page → + Log → Water Change: the form has ‹ Back before What To Log
  await h.tap("#tpfab"); assert.ok(R("#logsheett"), "the Log sheet"); assert.ok(!R("#logback"), "no ‹ Back on the Log sheet");
  await h.tap('[data-logkind="wc"]');
  assert.ok(!R("#logsheett"), "the sheet is gone"); assert.strictEqual(R("#ev").value, "wc");
  const b = R("#logback"); assert.ok(b, "‹ Back on the form"); assert.strictEqual(b.textContent.trim(), "‹ Back"); assert.strictEqual(b.getAttribute("aria-label"), "Back To Log");
  assert.ok(b.compareDocumentPosition(R("#ev")) & 4, "‹ Back comes before What To Log");
  await h.tap("#logback");
  assert.ok(R("#logsheett"), "back to the Log sheet"); assert.strictEqual(s.logTank, tank.uid, "for the same tank");
  assert.strictEqual(h.toast(), "Nothing Saved"); assert.strictEqual(logs(), n0, "nothing saved");
  // 2. typed: ‹ Back asks first, a second tap discards
  await h.tap('[data-logkind="note"]');
  const note = R("#fnote"); note.value = "cloudy"; note.dispatchEvent(new h.w.Event("input", { bubbles: true }));
  await h.tap("#logback");
  assert.ok(/Not saved yet/.test(h.toast()), h.toast()); assert.ok(!R("#logsheett") && R("#ev"), "still on the form");
  await h.tap("#logback");
  assert.ok(R("#logsheett")); assert.strictEqual(h.toast(), "Discarded Changes"); assert.strictEqual(logs(), n0);
  // 3. Android Back on the step: back to the Log sheet, then the sheet closes (the tank page stays)
  await h.tap('[data-logkind="test"]'); assert.ok(R("#logback"), JSON.stringify({ m: s.modal, o: s.open, t: s.ttab, ev: s.ev, f: s.logFrom, ls: s.logSheet, ed: s.editing, el: s.editLog, mv: s.moving, sh: s.sharing, ov: !!R("#ev") }));
  assert.strictEqual(await h.back(), true); assert.ok(R("#logsheett"), "Android Back: the Log sheet again");
  assert.strictEqual(await h.back(), true); assert.ok(!R("#logsheett") && s.open === tank.uid, "then it closes on the tank page");
  // 4. Purchase from the Log sheet: ‹ Back in its head goes back to the Log sheet
  await h.tap("#tpfab"); await h.tap('[data-logkind="expense"]');
  assert.strictEqual(s.modal, "buy"); const pb = R("#logback"); assert.ok(pb && pb.closest(".mhead"), "‹ Back in Purchase's head");
  assert.strictEqual(pb.parentNode.firstElementChild, pb, "top left");
  await h.tap("#logback"); assert.ok(R("#logsheett") && !s.modal, "back to the Log sheet"); assert.strictEqual(s.open, tank.uid);
  // 5. a log saved from the step: no ‹ Back after
  await h.tap('[data-logkind="note"]'); const n2 = R("#fnote"); n2.value = "all good"; n2.dispatchEvent(new h.w.Event("input", { bubbles: true }));
  await h.tap("#logbtn", 200); assert.ok(logs() > n0, "logged: " + h.toast()); assert.ok(!R("#logback"), "no ‹ Back once saved");
  // 6. the tank's own Log tab (not from the sheet) has none
  s.logFrom = null; s.ttab = "log"; await h.render(); assert.ok(!R("#logback"));
  console.log("test6021 ok: Siphon ‹ Back on a second step");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
