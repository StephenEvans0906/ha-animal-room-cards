// D9 finding 11 (test3151): Siphon is US units only, so "20L" / "40L" in a size are the 20 Long / 40 Long (gallons, the long
// footprint), never liters. A size is read as liters only when it says liters or ltr ("75 liters", "60 ltr"); a bare
// "60 L" is not read. Nothing guessed is made permanent: an Edit Tank save that changes another box keeps the size as saved.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
(async () => {
  const mk = (id, name, d) => ({ uid: `u-${id}`, summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, livestock: [], started: "2026-11-01", updated: 1, v: 1, ...d }) });
  const h = await boot({ files: { "fishroom/tanks.json": J([mk("l20", "Shrimp Rack", { size: "20L" }), mk("l40", "Pea Puffers", { size: "40 L" }), mk("lt", "Euro", { size: "75 liters" }), mk("lr", "Ltr", { size: "60 ltr" }), mk("bl", "Bare L", { size: "60 L" }), mk("lw", "Long Word", { size: "20 long" })]) } });
  const { card, R } = h;
  const by = (id) => card()._model().tanks.find((t) => t.id === id);
  assert.strictEqual(by("l20").volume, 20, "20L is 20 gallons");
  assert.strictEqual(by("l20")._std.std, "20 Long", "with the 20 Long footprint");
  assert.strictEqual(`${by("l20")._std.l}x${by("l20")._std.w}`, "30x12");
  assert.strictEqual(by("l40").volume, 40, "40 L is 40 gallons");
  assert.strictEqual(by("l40")._std.std, "40 Long");
  assert.strictEqual(by("lw")._std.std, "20 Long", "\"20 long\"");
  assert.strictEqual(by("lt").volume, 19.8, "75 liters ≈ 19.8 gal");
  assert.strictEqual(by("lr").volume, 15.9, "60 ltr ≈ 15.9 gal");
  assert.ok(by("bl").volume === "" || by("bl").volume == null, "a bare \"60 L\" is not read (not a standard long, not said to be liters)");
  // an Edit Tank save that changes only Water Change Every: the size is kept as saved (no volume made permanent)
  const t = by("l20"); Object.assign(card()._state, { open: t.uid, editing: t.uid, modal: null }); await h.render();
  assert.strictEqual(R("#ed_volume").value, "20", "the box shows what the app reads");
  R("#ed_wcDays").value = "5"; await h.tap("#edsave", 300);
  assert.match(h.toast(), /Saved/);
  const raw = h.recs("tanks").find((x) => x.d.id === "l20").d;
  assert.strictEqual(raw.size, "20L"); assert.strictEqual(raw.volume, undefined, "no volume written"); assert.strictEqual(raw.wcDays, 5);
  console.log("test3151 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
