// D9 blocker 1, sizes (test3153): an Edit Tank save that changes no size box keeps the size exactly as saved (size "75g",
// volume "75g", "20g long" with volume 20). Typing a Volume that the size text already says ("20g long", Volume 20) keeps the
// text, so its words and the 20 Long footprint stay; a Height added to it keeps "Long"; a different volume rewrites it.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
(async () => {
  const mk = (id, name, d) => ({ uid: `u-${id}`, summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, livestock: [], started: "2026-11-01", updated: 1, v: 1, ...d }) });
  const h = await boot({ files: { "fishroom/tanks.json": J([
    mk("ax", "Axolotl", { size: "75g" }), mk("vg", "Volume With Unit", { volume: "75g" }), mk("lv", "Pluto Two", { size: "20g long", volume: 20, volumeUnit: "gal" }),
    mk("lg", "Pluto", { size: "20g long" }), mk("lh", "Pluto Three", { size: "20g long" }), mk("br", "Essie", { size: "40g Breeder" }), mk("rk", "Fire Red", { size: "10g (rack)" }),
  ]) } });
  const { card, R } = h;
  const by = (id) => card()._model().tanks.find((t) => t.id === id);
  const raw = (id) => h.recs("tanks").find((x) => x.d.id === id).d;
  const open = async (id) => { const t = by(id); card()._state.editing = null; await h.render(); Object.assign(card()._state, { open: t.uid, editing: t.uid, modal: null }); await h.render(); };
  assert.strictEqual(by("vg").volume, 75, "volume \"75g\" reads as 75");
  for (const id of ["ax", "vg", "lv", "br"]) { const b = J(raw(id)); await open(id); await h.tap("#edsave", 300); assert.strictEqual(h.toast(), "No Changes", id); assert.strictEqual(J(raw(id)), b, id); }
  // one other box changed: the size is untouched
  for (const id of ["vg", "lv", "rk"]) { const b = raw(id); await open(id); R("#ed_wcDays").value = "5"; await h.tap("#edsave", 300); const a = raw(id); assert.strictEqual(a.wcDays, 5); assert.strictEqual(J([a.size, a.volume, a.volumeUnit]), J([b.size, b.volume, b.volumeUnit]), `${id}: size kept`); }
  assert.strictEqual(by("lv")._std.std, "20 Long", "the long footprint stays");
  // the same volume typed again: the text stays as typed
  await open("lg"); R("#ed_volume").value = ""; await h.tap("#edsave", 300); // (all size boxes emptied: the size goes)
  assert.strictEqual(raw("lg").size, "");
  await open("br"); R("#ed_volume").value = "40.0"; await h.tap("#edsave", 300);
  assert.strictEqual(raw("br").size, "40g Breeder", "typed 40 on a 40g Breeder: words kept"); assert.strictEqual(raw("br").volume, 40);
  // a Height added to a 20g long: "Long" stays in the readable size, and the footprint is still the 30 × 12
  await open("lh"); R("#ed_dimH").value = "12"; await h.tap("#edsave", 300);
  assert.strictEqual(raw("lh").size, "20 gal Long · ? × ? × 12 in"); assert.strictEqual(by("lh")._std.std, "20 Long");
  // a different volume: the size is written from the boxes
  await open("rk"); R("#ed_volume").value = "29"; await h.tap("#edsave", 300);
  assert.strictEqual(raw("rk").size, "29 gal"); assert.strictEqual(raw("rk").volume, 29);
  // Volume and the dimensions' volume: the hint says which one is saved
  await open("rk"); R("#ed_dimL").value = "24"; R("#ed_dimW").value = "12"; R("#ed_dimH").value = "16"; R("#ed_dimH").dispatchEvent(new h.w.Event("input")); R("#ed_dimH").dispatchEvent(new h.w.Event("change")); await h.tick(30);
  assert.match(R("#ed_volcalc").textContent, /≈ 19\.9 gal From Dimensions · Saved: Your Volume \(29 gal\)/);
  R("#ed_volume").value = ""; R("#ed_volume").dispatchEvent(new h.w.Event("input")); R("#ed_volume").dispatchEvent(new h.w.Event("change")); await h.tick(30);
  assert.match(R("#ed_volcalc").textContent, /From Dimensions · Used As The Volume/);
  console.log("test3153 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
