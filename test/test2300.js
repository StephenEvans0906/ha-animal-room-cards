// Health Log (test2300): Undo on the Loss that closed a Health case as Lost removes the Loss AND opens the case again
// (Ongoing, no closing date), in the same Undo, with one toast that says so. A case closed some other way since stays.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot(); await seed(h);
  const { R, card } = h;
  const tank = () => card()._model().tanks.find((t) => t.name === "Black Rose");
  const cases = () => h.recs("log").filter((x) => x.d.type === "health");
  const losses = () => h.recs("log").filter((x) => x.d.type === "loss" && x.d.health);
  const page = async (ttab) => { Object.assign(card()._state, { open: tank().uid, ttab, modal: null, logSheet: false }); card()._skipIds = null; await h.render(); };
  const ok = (r) => { assert.ok(r && r.ok !== false, JSON.stringify(r)); return r; };
  ok(await h.send("fish_log", { tank: "Black Rose", type: "health", what: "Ember Tetras", date: "2026-12-18", detail: " · White Spots", extra: { symptoms: ["White Spots"] } }));
  await h.tick(60);
  const lose = async () => {
    await page("overview");
    await h.tap("[data-hllost]", 150);
    assert.strictEqual(R("#ev").value, "loss");
    R("#f_count").value = "1"; await h.tap("#logbtn", 400);
    assert.strictEqual(cases()[0].d.outcome, "lost", "logging the Loss closed the case");
    assert.ok(/Health Case Closed: Lost/.test(h.toast()) && !h.$("toastact").classList.contains("hidden"), `toast with Undo: ${h.toast()}`);
  };
  // 1. Undo: the Loss is gone and the case is Ongoing again
  await lose();
  assert.strictEqual(losses().length, 1);
  h.$("toastact").click(); await h.tick(900);
  assert.strictEqual(losses().length, 0, "the Loss was removed");
  const c = cases()[0];
  assert.ok(!c.d.outcome && c.d.closed == null, `the case is open again: ${c.description}`);
  assert.ok(/↩️ Undone: .*Health Case Open Again/.test(h.toast()), h.toast());
  assert.strictEqual(card().hlOpenAll().length, 1, "listed as open");
  await page("overview");
  assert.ok(/Ongoing/.test(R(".hlblock").textContent) && R("[data-hllost]"), "the tank page shows it Ongoing with Lost again");
  // 2. the case was marked Recovered by hand before the Undo: Undo removes the Loss, the case stays Recovered
  await lose();
  assert.ok(await card()._hlClose(cases()[0].d.id, "recovered", "2026-12-20", true));
  h.$("toastact").click(); await h.tick(900);
  assert.strictEqual(losses().length, 0, "the Loss was removed");
  assert.strictEqual(cases()[0].d.outcome, "recovered", "a case closed another way since is left as it is");
  assert.ok(!/Open Again/.test(h.toast()), h.toast());
  console.log("test2300 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
