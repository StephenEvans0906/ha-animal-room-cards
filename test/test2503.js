// Health Log (test2503, D2 S1): deleting the Loss that closed a Health case as Lost (✕ twice in Recent) opens the case
// again, as the Loss's own Undo does (test2300), and the Deleted toast says so. A case with another Loss still on it, or
// closed some other way since, is left as it is.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot(); await seed(h);
  const { R, RA, card } = h;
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
    R("#f_count").value = "1"; await h.tap("#logbtn", 400);
    assert.strictEqual(cases()[0].d.outcome, "lost", "logging the Loss closed the case");
  };
  const del = async (uid) => {
    await page("log");
    const btn = () => RA("[data-del]").find((b) => b.dataset.del === uid);
    assert.ok(btn(), "the Loss has a ✕ in Recent");
    await h.tap(btn(), 600); await h.tap(btn(), 700);
  };
  // 1. delete the Loss: gone, and the case is Ongoing again
  await lose();
  const l1 = losses()[0];
  await del(l1.uid);
  assert.strictEqual(losses().length, 0, "the Loss was deleted");
  const c = cases()[0];
  assert.ok(!c.d.outcome && c.d.closed == null, `the case is open again: ${c.description}`);
  assert.ok(/🗑️ Deleted: .*Health Case Open Again/.test(h.toast()), h.toast());
  assert.strictEqual(card().hlOpenAll().length, 1, "listed as open");
  // 2. closed Recovered by hand since: deleting the Loss leaves it Recovered
  await lose();
  assert.ok(await card()._hlClose(cases()[0].d.id, "recovered", "2026-12-20", true));
  await del(losses()[0].uid);
  assert.strictEqual(losses().length, 0);
  assert.strictEqual(cases()[0].d.outcome, "recovered", "a case closed another way since is left as it is");
  assert.ok(!/Open Again/.test(h.toast()), h.toast());
  // 3. two Losses on a Lost case: deleting one leaves it Lost (the other Loss is still behind it)
  assert.ok(await card()._hlClose(cases()[0].d.id, null, null, true));
  await lose();
  const cid = cases()[0].d.id;
  ok(await h.send("fish_log", { tank: "Black Rose", type: "loss", what: "Ember Tetras", count: 1, extra: { health: cid } }));
  await h.tick(80);
  assert.strictEqual(losses().length, 2);
  await del(losses()[0].uid);
  assert.strictEqual(losses().length, 1);
  assert.strictEqual(cases()[0].d.outcome, "lost", "still Lost: another Loss closes it");
  console.log("test2503 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
