// Top Off (test1400): a log kind of its own, by volume. The tank page's 🚰 buttons (Top Off with no amount, +1 / +2 / +5 gal)
// log a `topoff` entry with `gal` (never `pct`), confirmed with a toast that has Undo; Undo takes it back out. Log Something
// has Top Off with Gallons Added (optional) and Water (optional); 0 gallons is refused with a toast. The entry reads
// "Top Off · 2 gal" in Recent and its summary, and Edit Entry offers Gallons Added.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot(); await seed(h);
  await h.send("fish_tank_update", { tank: "Black Rose", changes: { volume: 33 } }); await h.tick(100); // (not a standard size: no assumed footprint, test3115)
  const { R, card } = h;
  const tank = () => card()._model().tanks.find((t) => t.name === "Black Rose");
  const open = async () => { Object.assign(card()._state, { open: tank().uid, ttab: "overview", modal: null, logSheet: false }); await h.render(); };
  const tops = () => h.recs("log").filter((x) => x.d.type === "topoff");
  await open();
  for (const g of ["0", "1", "2", "5"]) assert.ok(R(`[data-top="${g}"]`), `the tank page has 🚰 ${g === "0" ? "Top Off" : `+${g} gal`}`);
  assert.strictEqual(R('[data-top="0"]').getAttribute("aria-label"), "Top Off");
  assert.strictEqual(R('[data-top="2"]').getAttribute("aria-label"), "Top Off 2 gal");

  // Top Off with no amount
  await h.tap('[data-top="0"]', 200);
  let e = tops().slice(-1)[0];
  assert.ok(e, "a top off was logged");
  assert.strictEqual(e.d.tankId, tank().id);
  assert.ok(e.d.gal == null && e.d.pct == null, `no amount, never a percent: ${e.description}`);
  assert.ok(/^✅ Logged: .*Top Off/.test(h.toast()) && !h.$("toastact").classList.contains("hidden"), `toast with Undo: ${h.toast()}`);
  assert.ok(/ · Top Off$/.test(e.summary), `summary: ${e.summary}`);
  // Undo takes it out
  h.$("toastact").click(); await h.tick(300);
  assert.strictEqual(tops().length, 0, "Undo took the top off back out");

  // +2 gal
  await open();
  await h.tap('[data-top="2"]', 200);
  e = tops().slice(-1)[0];
  assert.ok(e && e.d.gal === 2 && e.d.pct == null, `2 gallons: ${e && e.description}`);
  assert.ok(/Top Off · 2 gal$/.test(e.summary), `summary says the gallons: ${e.summary}`);
  assert.ok(/Top Off · Black Rose · 2 gal/.test(h.toast()), `toast: ${h.toast()}`);
  assert.ok(tank().lastTop && tank().lastTop._d.gal === 2, "Last Top Off is this one");
  // Recent says it
  card()._state.ttab = "log"; await h.render();
  assert.ok(h.sq(R("#tp-log").textContent).includes("Top Off · 2 gal"), "Recent: Top Off · 2 gal");

  // Log Something: Top Off, typed gallons and water
  card()._state.ev = "topoff"; card()._skipIds = null; await h.render();
  assert.strictEqual(R("#ev").value, "topoff");
  assert.ok(R("#f_gal") && R("#f_what"), "Gallons Added and Water boxes");
  assert.ok(!R("#f_pct"), "no percent box");
  assert.ok(/Gallons Added/.test(R("#f_gal").closest("label").textContent), "labelled Gallons Added");
  assert.ok([...R("#whatlist").querySelectorAll("option")].some((o) => o.value === "RO/DI"), "RO/DI offered");
  R("#f_gal").value = "0"; await h.tap("#logbtn", 150);
  assert.ok(/⚠️ .*Gallons Added Must Be Above 0/.test(h.toast()), `0 gal refused: ${h.toast()}`);
  assert.strictEqual(tops().length, 1, "nothing saved");
  R("#f_gal").value = "1.5"; R("#f_what").value = "RO/DI"; await h.tap("#logbtn", 250);
  e = tops().slice(-1)[0];
  assert.ok(e && e.d.gal === 1.5 && e.d.what === "RO/DI" && tops().length === 2, `typed top off: ${e && e.description}`);
  assert.ok(/✅ Logged: Top Off/.test(h.toast()) && /RO\/DI/.test(h.toast()) && /1\.5 gal/.test(h.toast()), `toast: ${h.toast()}`);

  // Edit Entry offers Gallons Added for a top off
  const fields = card()._editFields(e.d).map((f) => f[0]);
  assert.ok(fields.includes("gal") && !fields.includes("pct"), `Edit Entry fields: ${fields.join(",")}`);
  console.log("test1400 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
