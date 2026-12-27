// Top Off typed by the inch (test3111): on a tank with its length and width, Log Something → Top Off has Amount Added
// with a Unit choice In (to start) / Gal. 1.5 In saves in 1.5 and gal 4.2 (36 × 18 × 1.5 ÷ 231) and toasts
// "✅ Top Off: 1½ In (≈4.2 Gal) · RO/DI" with Undo; Gal saves gallons only; 0 is refused. A tank without dimensions has
// Gallons Added only (no Unit choice). Edit Entry shows Inches Added for one by the inch: new inches work the gallons out
// again; new gallons alone drop the inches.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot(); await seed(h);
  await h.send("fish_tank_update", { tank: "Black Rose", changes: { volume: 33 } }); await h.tick(100); // (not a standard size: no assumed footprint, test3115)
  const { R, card } = h;
  const r0 = await h.send("fish_tank_update", { add: true, tank: "Reef Long", changes: { group: "Fish", dimL: 36, dimW: 18, dimH: 16, dimUnit: "in", wcDays: 7, livestock: [] } });
  assert.ok(r0 && r0.ok !== false); await h.tick(100);
  const tank = (n) => card()._model().tanks.find((t) => t.name === n);
  const form = async (n) => { Object.assign(card()._state, { open: tank(n).uid, ttab: "log", ev: "topoff", modal: null, logSheet: false, editLog: null }); card()._skipIds = null; await h.render(); };
  const tops = () => h.recs("log").filter((x) => x.d.type === "topoff");

  await form("Reef Long");
  assert.ok(R("#f_gal") && R("#f_topu"), "amount and unit");
  assert.deepStrictEqual([...R("#f_topu").options].map((o) => o.textContent), ["In", "Gal"]);
  assert.strictEqual(R("#f_topu").value, "in", "In to start");
  assert.ok(/Amount Added \(Optional\)/.test(R("#f_gal").closest("label").textContent));
  R("#f_gal").value = "0"; await h.tap("#logbtn", 150);
  assert.ok(/⚠️ .*Inches Added Must Be Above 0/.test(h.toast()) && !tops().length, `0 refused: ${h.toast()}`);
  R("#f_gal").value = "1.5"; R("#f_what").value = "RO/DI"; await h.tap("#logbtn", 250);
  let e = tops().slice(-1)[0];
  assert.ok(e && e.d.in === 1.5 && e.d.gal === 4.2 && e.d.what === "RO/DI", `typed inches: ${e && e.description}`);
  assert.strictEqual(h.toast().trim(), "✅ Top Off: 1½ In (≈4.2 Gal) · RO/DI", "toast");
  assert.ok(!h.$("toastact").classList.contains("hidden"), "with Undo");
  // Gal instead
  await form("Reef Long");
  R("#f_gal").value = "3"; R("#f_topu").value = "gal"; await h.tap("#logbtn", 250);
  e = tops().slice(-1)[0];
  assert.ok(e.d.gal === 3 && e.d.in == null, `typed gallons: ${e.description}`);
  assert.ok(/✅ Logged: .*Top Off.*3 gal/.test(h.toast()), h.toast());

  // no dimensions: gallons only
  await form("Black Rose");
  assert.ok(R("#f_gal") && !R("#f_topu"), "Black Rose: Gallons Added, no unit choice");
  assert.ok(/Gallons Added/.test(R("#f_gal").closest("label").textContent));

  // Edit Entry: Inches Added on the inch entry
  const inch = tops().find((x) => x.d.in === 1.5);
  const fields = card()._editFields(inch.d).map((f) => f[0]);
  assert.ok(fields.includes("in") && fields.includes("gal"), `fields: ${fields.join(",")}`);
  assert.ok(!card()._editFields(e.d).map((f) => f[0]).includes("in"), "a gallons one has no Inches Added");
  const edit = async (uid, set) => {
    Object.assign(card()._state, { open: tank("Reef Long").uid, ttab: "log", editLog: uid, editLogEid: "todo.fish_log" }); await h.render();
    for (const [k, v] of Object.entries(set)) { assert.ok(R(`#le_${k}`), `le_${k}`); R(`#le_${k}`).value = v; }
    await card()._saveLogEdit(); await h.tick(150);
  };
  await edit(inch.uid, { in: "2" });
  let x = h.recs("log").find((y) => y.d.id === inch.d.id);
  assert.ok(x.d.in === 2 && x.d.gal === 5.6, `inches edited, gallons follow: ${x.description}`);
  assert.ok(/ · 2 in \(≈5\.6 gal\)$/.test(x.summary) && /✅ Saved/.test(h.toast()), `${x.summary} | ${h.toast()}`);
  await edit(inch.uid, { gal: "6" });
  x = h.recs("log").find((y) => y.d.id === inch.d.id);
  assert.ok(x.d.gal === 6 && x.d.in == null && / · 6 gal$/.test(x.summary), `gallons edited, inches dropped: ${x.description} ${x.summary}`);
  console.log("test3111 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
