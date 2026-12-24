// Competitor gap 2 (test851, docs/launch/competitor-gaps.md): a rival's review: "a new parameter applies to one tank
// only". Edit Tank's Water Preset has a "Same As Another Tank" group: picking a tank fills Water Values To Track with
// its values, targets and custom values (Copper ppm…), keeps its preset when it has one (so marine stays salt), toasts
// how many were copied, and Save stores them on this tank; the source tank is unchanged. The tank itself and tanks
// with no values aren't offered. Both layouts (dashboard and the app's sections).
const assert = require("assert");
const { boot, rec, tick, J, P } = require("./species-boot.js");
const AB = require("./app-boot.js");
const reef = [{ k: "temp", lo: 76, hi: 79 }, { k: "sg", lo: 1.024, hi: 1.026 }, { k: "c_copper", name: "Copper", unit: "ppm", lo: 0, hi: 0 }];
const tanks = () => [
  rec("Reef Display", { id: "reef", name: "Reef Display", group: "Fish", wcDays: 7, waterPreset: "marine", waterParams: reef, livestock: [] }),
  rec("Shrimp Rack", { id: "rack", name: "Shrimp Rack", group: "Shrimp", wcDays: 7, waterParams: [{ k: "tds", lo: 150, hi: 250 }, { k: "c_kh2", name: "Silicate", unit: "ppm", hi: 2 }], livestock: [] }),
  rec("Empty Tub", { id: "tub", name: "Empty Tub", group: "Fish", wcDays: 7, waterParams: [], livestock: [] }),
  rec("QT Tank", { id: "qt", name: "QT Tank", group: "Fish", wcDays: 7, livestock: [] }),
];
(async () => {
  const h = await boot({ tanks: tanks() });
  const R = h.R, edit = async (uid) => { Object.assign(h.card._state, { open: uid, editing: uid }); h.card._render(); await tick(); };
  await edit("u-qt");
  const sel = h.$("ed_waterPreset");
  const og = sel.querySelector('optgroup[label="Same As Another Tank"]');
  assert.ok(og, "the group is there");
  assert.deepStrictEqual([...og.querySelectorAll("option")].map((o) => o.textContent), ["Reef Display (3 Values)", "Shrimp Rack (2 Values)"], "only tanks with values, not this one, not the empty one");
  sel.value = "tank:u-reef"; sel.dispatchEvent(new h.w.Event("change", { bubbles: true })); await tick();
  assert.strictEqual(h.last(), "✅ Copied 3 Water Values From Reef Display: Change Any Target, Then Save");
  assert.strictEqual(sel.value, "marine", "the source's preset, so the water type follows");
  const rows = [...R.querySelectorAll("#rows_wp .erow")];
  assert.strictEqual(rows.length, 3);
  assert.deepStrictEqual(rows.map((r) => r.querySelector(".r-k").value), ["temp", "sg", "custom"]);
  assert.strictEqual(rows[2].querySelector(".r-cname").value, "Copper"); assert.strictEqual(rows[2].querySelector(".r-cunit").value, "ppm");
  R.getElementById("edsave").click(); await tick(150);
  const qt = h.tank("QT Tank");
  assert.strictEqual(qt.waterPreset, "marine");
  assert.deepStrictEqual(qt.waterParams.map((p) => [p.k.startsWith("c_") ? p.name : p.k, p.lo, p.hi]), [["temp", 76, 79], ["sg", 1.024, 1.026], ["Copper", 0, 0]], J(qt.waterParams));
  assert.strictEqual(J(h.tank("Reef Display").waterParams), J(reef), "the source tank is unchanged");
  // a tank with no preset: the preset goes to None, the rows stay
  await edit("u-tub");
  const sel2 = h.$("ed_waterPreset");
  sel2.value = "tank:u-rack"; sel2.dispatchEvent(new h.w.Event("change", { bubbles: true })); await tick();
  assert.strictEqual(sel2.value, ""); assert.strictEqual(R.querySelectorAll("#rows_wp .erow").length, 2);
  assert.strictEqual(h.last(), "✅ Copied 2 Water Values From Shrimp Rack: Change Any Target, Then Save");
  // a lone tank: no group
  const h1 = await boot({ tanks: [tanks()[3]] });
  Object.assign(h1.card._state, { open: "u-qt", editing: "u-qt" }); h1.card._render(); await tick();
  assert.ok(!h1.$("ed_waterPreset").querySelector("optgroup"), "no other tank: nothing to copy");

  // the app layout (Edit Tank in sections)
  const a = await AB.boot(); await AB.seed(a);
  const lotl = a.card()._model().tanks.find((t) => t.name === "Lotl Lounge");
  Object.assign(a.card()._state, { open: lotl.uid, editing: lotl.uid }); a.card()._render(); await AB.tick();
  const s3 = a.R("#ed_waterPreset");
  const opt = [...s3.querySelectorAll('optgroup[label="Same As Another Tank"] option')];
  assert.ok(opt.some((o) => o.textContent === "Black Rose (3 Values)"), opt.map((o) => o.textContent).join());
  s3.value = opt.find((o) => /Black Rose/.test(o.textContent)).value; s3.dispatchEvent(new a.w.Event("change", { bubbles: true })); await AB.tick();
  assert.strictEqual(s3.value, "planted"); assert.strictEqual(a.RA("#rows_wp .erow").length, 3);
  assert.ok(/^✅ Copied 3 Water Values From Black Rose/.test(a.toast()), a.toast());
  console.log("test851 ok: Same As Another Tank copies water values and custom values to another tank");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
