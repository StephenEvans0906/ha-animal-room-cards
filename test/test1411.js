// Supplies running out (test1411): a liquid supply with a bottle size. Add Supply saves the size and starts a full bottle;
// each Dose naming it (tank button, Log form in mL or tsp) comes off mL Left and its toast says what's left; Undo puts it back;
// a pump (no known volume) and a backdated dose from before the bottle don't count; 🔄 New Bottle resets with toast + Undo;
// Edit Supply corrects mL Left (never above the bottle) and keeps it when untouched; fl oz bottles are worked in mL.
const assert = require("assert");
const { boot } = require("./suprun-rig.js");
(async () => {
  const b = await boot();
  const { R, s, card } = b;
  await b.tank("Black Rose", { group: "Fish", size: "40 gal", wcDays: 7, doses: [{ what: "Easy Green", amount: 2, unit: "mL" }] });
  await b.draw();
  // ---- Add Supply with a bottle size ----
  R.getElementById("supadd").click(); await b.tick();
  const set = (id, v) => { const el = R.getElementById(id); el.value = v; el.dispatchEvent(new b.w.Event("change")); };
  assert.ok(R.getElementById("sp_size") && R.getElementById("sp_sizeu"), "Bottle Size on Add Supply");
  assert.ok(R.querySelector("label[data-liq]").hidden, "mL Left only for a bottle");
  set("sp_name", "Easy Green"); set("sp_qty", "1"); set("sp_unit", "bottles"); set("sp_size", "500"); set("sp_sizeu", "mL");
  assert.ok(!R.querySelector("label[data-liq]").hidden, "picking mL shows mL Left");
  R.getElementById("spsave").click(); await b.tick(80);
  assert.strictEqual(b.last().message, "✅ Added Easy Green");
  let raw = b.raw("Easy Green");
  assert.deepStrictEqual([raw.size, raw.sizeU, raw.ml0, raw.mlDay], [500, "mL", 500, "2026-12-20"], JSON.stringify(raw));
  assert.ok(raw.mlAt > 0 && raw.qAt > 0, "the bottle and On Hand count from now");
  await b.draw();
  const row = () => [...R.querySelectorAll(".suprow")].find((x) => /Easy Green/.test(x.textContent));
  assert.ok(/500 mL Left/.test(b.txt(row())), b.txt(row()));
  assert.ok(row().querySelector("[data-supnew]"), "🔄 New Bottle on the row");
  assert.ok(R.querySelector("style") && /\.supchip/.test(R.innerHTML), "its CSS comes with the list");

  // ---- the tank's Dosed button: 2 mL off, toast says so, Undo puts it back ----
  s.open = b.tankUid("Black Rose"); await b.draw();
  R.querySelector("[data-dose='0']").click(); await b.tick(120);
  assert.ok(/✅ Logged: .*Easy Green.* · Easy Green: 498 mL Left$/.test(b.last().message), b.last().message);
  assert.ok(b.last().action, "with Undo");
  assert.strictEqual(b.sup("Easy Green").mlLeft, 498);
  await b.undo();
  assert.ok(/^↩️ Undone/.test(b.last().message), b.last().message);
  assert.strictEqual(b.sup("Easy Green").mlLeft, 500, "Undo puts the mL back");

  // ---- the Log form: 1 tsp is 4.93 mL; 3 pumps is no known volume ----
  const logDose = async (what, amount, unit) => {
    s.ev = "dose"; await b.draw();
    R.getElementById("f_what").value = what; R.getElementById("f_amount").value = amount; R.getElementById("f_unit").value = unit;
    R.getElementById("logbtn").click(); await b.tick(150); card._lastTap = null;
  };
  await logDose("Easy Green", "1", "tsp");
  assert.ok(/Easy Green: 495\.1 mL Left$/.test(b.last().message), b.last().message);
  assert.strictEqual(b.sup("Easy Green").mlLeft, 495.07);
  await logDose("Easy Green", "3", "pumps");
  assert.ok(!/mL Left/.test(b.last().message), "a pump isn't counted: " + b.last().message);
  assert.strictEqual(b.sup("Easy Green").mlLeft, 495.07);
  // a dose dated before the bottle was started (backdated) is the old bottle's
  await b.dose("Black Rose", "Easy Green", 10, "mL", "2026-12-18");
  assert.strictEqual(b.sup("Easy Green").mlLeft, 495.07, "backdated: not this bottle");
  assert.strictEqual(card._supDoseNote({ type: "dose", what: "Easy Green", date: "2026-12-18", extra: { amount: 10, unit: "mL" } }), "", "nor does its toast say so");
  // an entry with no logged time (an older script): counted only from the day after the bottle's day
  await b.local.hass.callService("todo", "add_item", { entity_id: "todo.fish_log", item: "2026-12-20 · Black Rose · Dose · Easy Green", description: JSON.stringify({ id: "old-1", tankId: "black-rose", type: "dose", what: "Easy Green", amount: 9, unit: "mL", date: "2026-12-20", sortKey: 1 }) });
  await b.tick(40);
  assert.strictEqual(b.sup("Easy Green").mlLeft, 495.07, "no time, the bottle's own day: not counted");
  // a dose of another product doesn't touch it; "Easy Green Plus"-style longer names still match the one supply
  await b.dose("Black Rose", "Thrive", 5, "mL");
  assert.strictEqual(b.sup("Easy Green").mlLeft, 495.07);
  // deleting a dose (as Recent's ✕ does) puts it back too
  const tspEntry = card._items("todo.fish_log").find((x) => /"unit":"tsp"/.test(x.description));
  await card._undoQuiet("todo.fish_log", JSON.parse(tspEntry.description).id); await b.tick(60);
  assert.strictEqual(b.sup("Easy Green").mlLeft, 500, "a deleted dose comes back off");

  // ---- 🔄 New Bottle: back to full, toast + Undo ----
  await b.dose("Black Rose", "Easy Green", 100, "mL");
  assert.strictEqual(b.sup("Easy Green").mlLeft, 400);
  s.open = null; await b.draw();
  row().querySelector("[data-supnew]").click(); await b.tick(120);
  assert.strictEqual(b.last().message, "✅ New Bottle: Easy Green · 500 mL Left");
  assert.strictEqual(b.sup("Easy Green").mlLeft, 500);
  await b.undo();
  assert.strictEqual(b.last().message, "↩️ Undone: New Bottle · Easy Green Back To 400 mL");
  assert.strictEqual(b.sup("Easy Green").mlLeft, 400, "Undo puts the old bottle back");
  // New Bottle again, then a dose: counted from the new bottle
  card._lastTap = null; await b.draw();
  row().querySelector("[data-supnew]").click(); await b.tick(120);
  await b.tick(5); await b.dose("Black Rose", "Easy Green", 2, "mL");
  assert.strictEqual(b.sup("Easy Green").mlLeft, 498);

  // ---- Edit Supply: untouched keeps it; a typed mL Left counts from now; never above the bottle ----
  const edit = async () => { s.modal = "supply"; s.supEdit = b.sup("Easy Green").uid; card._edBase = b.raw("Easy Green").updated; await b.draw(); };
  await edit();
  assert.strictEqual(R.getElementById("sp_ml").value, "498");
  R.getElementById("spsave").click(); await b.tick(80);
  assert.strictEqual(b.last().message, "No Changes", "opened and saved untouched: " + b.last().message);
  await edit();
  set("sp_ml", "600"); R.getElementById("spsave").click(); await b.tick(80);
  assert.strictEqual(b.last().message, "⚠️ mL Left Can't Be More Than The Bottle (500 mL)");
  set("sp_ml", "250"); R.getElementById("spsave").click(); await b.tick(80);
  assert.strictEqual(b.last().message, "✅ Saved Easy Green");
  assert.strictEqual(b.sup("Easy Green").mlLeft, 250);
  await b.tick(5); await b.dose("Black Rose", "Easy Green", 2, "mL");
  assert.strictEqual(b.sup("Easy Green").mlLeft, 248);
  // a size with no unit is refused
  await edit(); set("sp_sizeu", ""); R.getElementById("spsave").click(); await b.tick(80);
  assert.strictEqual(b.last().message, "⚠️ Pick The Size Unit: mL, fl oz Or lb");
  // fl oz: shown and worked in mL
  set("sp_size", "16.9"); set("sp_sizeu", "fl oz"); set("sp_ml", ""); R.getElementById("spsave").click(); await b.tick(80);
  assert.strictEqual(b.last().message, "✅ Saved Easy Green");
  const x = b.sup("Easy Green");
  assert.strictEqual(x.bottleMl.toFixed(1), "499.8"); assert.strictEqual(x.mlLeft, 248, "the bottle's unit changed, mL Left kept");
  // clearing the size: an ordinary supply again
  await edit(); set("sp_size", ""); set("sp_sizeu", ""); R.getElementById("spsave").click(); await b.tick(80);
  raw = b.raw("Easy Green");
  assert.ok(!("size" in raw) && !("ml0" in raw) && !("mlAt" in raw), JSON.stringify(raw));
  assert.ok(!b.sup("Easy Green").liquid);
  await b.draw();
  assert.ok(!row().querySelector("[data-supnew]") && !/mL Left/.test(b.txt(row())));
  console.log("test1411 ok: liquid supplies: doses, Undo, New Bottle, Edit");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
