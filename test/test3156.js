// D9 finding 31, water ranges (test3156): a range limit a test can't have is refused with the box and the span named
// ("⚠️ Max For pH Must Be 0 To 14", "⚠️ Min For Temperature Must Be 32 To 120"); limits a test can have still save.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
(async () => {
  const h = await boot({ files: { "fishroom/tanks.json": J([{ uid: "u-wp", summary: "Ranges", status: "needs_action", description: J({ id: "wp", name: "Ranges", group: "Fish", wcDays: 7, livestock: [], started: "2026-11-01", updated: 1, v: 1, waterParams: [{ k: "temp", lo: 72, hi: 78 }, { k: "ph", lo: 6.5, hi: 7.5 }, { k: "no3", hi: 20 }] }) }]) } });
  const { card } = h;
  const t = () => card()._model().tanks[0], raw = () => h.recs("tanks")[0].d;
  const row = (k) => h.RA("#rows_wp .erow").find((x) => x.querySelector(".r-k").value === k);
  const tryIt = async (k, cls, val) => { card()._state.editing = null; await h.render(); Object.assign(card()._state, { open: t().uid, editing: t().uid, modal: null }); await h.render(); row(k).querySelector(cls).value = val; await h.tap("#edsave", 300); return h.toast(); };
  assert.match(await tryIt("ph", ".r-hi", "34"), /^⚠️ Max For pH Must Be 0 To 14$/);
  assert.match(await tryIt("temp", ".r-lo", "1.5"), /^⚠️ Min For Temp\w* Must Be 32 To 120$/);
  assert.match(await tryIt("no3", ".r-hi", "501"), /^⚠️ Max For Nitrate Must Be 0 To 500$/);
  assert.strictEqual(J(raw().waterParams), J([{ k: "temp", lo: 72, hi: 78 }, { k: "ph", lo: 6.5, hi: 7.5 }, { k: "no3", hi: 20 }]), "nothing saved");
  assert.match(await tryIt("ph", ".r-hi", "8"), /✅ Saved/);
  assert.strictEqual(raw().waterParams.find((x) => x.k === "ph").hi, 8);
  console.log("test3156 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
