// D9 finding 13 (test3157): a tank saved without an id (an older or hand-made record) works: a quick log lands on the tank
// (not General) and its status moves, and Edit Tank saves. The first save or entry gives the tank a real id made from its
// name; the stand-in id the page uses meanwhile is never saved anywhere.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
(async () => {
  const tanks = [{ uid: "u-noid", summary: "No Id Tank", status: "needs_action", description: J({ name: "No Id Tank", group: "Fish", wcDays: 7, livestock: [{ name: "Guppies", count: 5 }], started: "2026-11-01", updated: 1, v: 1 }) },
    { uid: "u-n2", summary: "Second No Id", status: "needs_action", description: J({ name: "Second No Id", group: "Fish", wcDays: 7, livestock: [], started: "2026-11-01", updated: 1, v: 1 }) }];
  const h = await boot({ files: { "fishroom/tanks.json": J(tanks) } });
  const { card, R } = h;
  const t = (n) => card()._model().tanks.find((x) => x.name === n);
  Object.assign(card()._state, { open: t("No Id Tank").uid, ttab: "overview", modal: null }); await h.render();
  // (the quick Water Change is a menu of amounts: open it, pick one)
  const job = h.R('[data-qjob="wc"]'); if (job) await h.tap(job, 100);
  const wc = job ? h.R('.k-qmenu [data-wc]') : h.RA(".qb").find((b) => /Water Change/.test(b.textContent));
  await h.tap(wc, 300);
  assert.match(h.toast(), /✅ Logged: Water Change · No Id Tank/);
  const logs = h.recs("log");
  assert.strictEqual(logs.length, 1); assert.strictEqual(logs[0].d.tankId, "no-id-tank", "on the tank, not General");
  assert.strictEqual(h.recs("tanks").find((x) => x.uid === "u-noid").d.id, "no-id-tank", "the tank now has a real id");
  assert.match(t("No Id Tank").statusText, /Water Change In 7d/);
  // Edit Tank on the other one
  card()._state.open = null; Object.assign(card()._state, { open: t("Second No Id").uid, editing: t("Second No Id").uid }); await h.render();
  R("#ed_wcDays").value = "5"; await h.tap("#edsave", 300);
  assert.match(h.toast(), /✅ Saved Second No Id/);
  const d = h.recs("tanks").find((x) => x.uid === "u-n2").d;
  assert.strictEqual(d.id, "second-no-id"); assert.strictEqual(d.wcDays, 5);
  assert.ok(!J(h.recs("tanks").concat(h.recs("log"))).includes("~noid~"), "the stand-in id is never saved");
  console.log("test3157 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
