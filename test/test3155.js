// D9 blocker 1, water ranges (test3155): a range saved as text reads as numbers ("20 ppm" 20; "6.5-7.0" in Min gives Min
// 6.5 and Max 7.0), and an Edit Tank save keeps each range box left as drawn exactly as saved.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
(async () => {
  const wp = [{ k: "temp", lo: "72", hi: "78" }, { k: "ph", lo: "6.5-7.0" }, { k: "no3", hi: "20 ppm" }];
  const h = await boot({ files: { "fishroom/tanks.json": J([{ uid: "u-wp", summary: "Text Ranges", status: "needs_action", description: J({ id: "wp", name: "Text Ranges", group: "Fish", wcDays: 7, livestock: [], started: "2026-11-01", updated: 1, v: 1, waterParams: wp }) }]) } });
  const { card, R } = h;
  const t = () => card()._model().tanks[0], raw = () => h.recs("tanks")[0].d;
  assert.strictEqual(J(t().wp), J([{ k: "temp", lo: 72, hi: 78 }, { k: "ph", lo: 6.5, hi: 7 }, { k: "no3", hi: 20 }]));
  const open = async () => { card()._state.editing = null; await h.render(); Object.assign(card()._state, { open: t().uid, editing: t().uid, modal: null }); await h.render(); };
  await open(); await h.tap("#edsave", 300);
  assert.strictEqual(h.toast(), "No Changes"); assert.strictEqual(J(raw().waterParams), J(wp));
  await open(); R("#ed_wcDays").value = "5"; await h.tap("#edsave", 300);
  assert.match(h.toast(), /✅ Saved/); assert.strictEqual(J(raw().waterParams), J(wp), "ranges as saved");
  // only the box changed is rewritten: Max for pH typed, Min keeps "6.5-7.0"
  await open();
  const ph = h.RA("#rows_wp .erow").find((x) => x.querySelector(".r-k").value === "ph");
  assert.strictEqual(ph.querySelector(".r-lo").value, "6.5"); assert.strictEqual(ph.querySelector(".r-hi").value, "7");
  ph.querySelector(".r-hi").value = "7.2"; await h.tap("#edsave", 300);
  assert.strictEqual(J(raw().waterParams.find((x) => x.k === "ph")), J({ k: "ph", lo: "6.5-7.0", hi: 7.2 }));
  assert.strictEqual(J(t().wp.find((x) => x.k === "ph")), J({ k: "ph", lo: 6.5, hi: 7.2 }));
  // a Water Preset picked here fills the rows in again: those are saved as shown, not the old values
  await open();
  R("#ed_waterPreset").value = "coldwater"; R("#ed_waterPreset").dispatchEvent(new h.w.Event("change")); await h.tick(30);
  await h.tap("#edsave", 300);
  assert.strictEqual(J(raw().waterParams.find((x) => x.k === "ph")), J({ k: "ph", lo: 7, hi: 8 }), "the preset's pH range");
  console.log("test3155 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
