// D9 blocker 1, schedules (test3152): schedules older versions and the Home Assistant chat wrote as text read as days
// ("7 days" 7, "daily" 1, "weekly" 7, "3d" 3, "2 weeks" 14, "monthly" 30); text that can't be read ("10,5") is kept and falls
// back as before. Edit Tank saved with no change says "No Changes" and writes nothing; a save that changes one box never
// rewrites the others.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
(async () => {
  const mk = (id, name, d) => ({ uid: `u-${id}`, summary: name, status: "needs_action", description: J({ id, name, group: "Fish", livestock: [], started: "2026-11-01", updated: 1, v: 1, ...d }) });
  const h = await boot({ files: { "fishroom/tanks.json": J([
    mk("s2", "Sched Words", { wcDays: "7 days", feedDays: "daily", testDays: "weekly", topDays: "3d" }),
    mk("s3", "Sched Comma", { wcDays: "10,5", feedDays: "1.5", testDays: "-7", topDays: "0" }),
    mk("s4", "Sched More", { wcDays: "2 weeks", feedDays: "every 2 days", testDays: "monthly", topDays: "0x10" }),
  ]) } });
  const { card, R } = h;
  const by = (id) => card()._model().tanks.find((t) => t.id === id);
  const raw = (id) => h.recs("tanks").find((x) => x.d.id === id).d;
  assert.deepStrictEqual(["wcDays", "feedDays", "testDays", "topDays"].map((k) => by("s2")[k]), [7, 1, 7, 3], "words read as days");
  assert.deepStrictEqual(["wcDays", "feedDays", "testDays", "topDays"].map((k) => by("s3")[k]), [30, 2, "", ""], "\"10,5\" isn't read (no 105, no 10.5): the old fallback");
  assert.deepStrictEqual(["wcDays", "feedDays", "testDays", "topDays"].map((k) => by("s4")[k]), [14, 2, 30, ""]);
  const open = async (id) => { const t = by(id); card()._state.editing = null; await h.render(); Object.assign(card()._state, { open: t.uid, editing: t.uid, modal: null }); await h.render(); };
  for (const id of ["s2", "s3", "s4"]) {
    const before = J(raw(id));
    await open(id);
    await h.tap("#edsave", 300);
    assert.strictEqual(h.toast(), "No Changes", `${id}: a save with no change`);
    assert.strictEqual(J(raw(id)), before, `${id}: nothing written`);
  }
  await open("s2"); R("#ed_wcDays").value = "5"; await h.tap("#edsave", 300);
  assert.match(h.toast(), /✅ Saved/);
  assert.deepStrictEqual(["wcDays", "feedDays", "testDays", "topDays"].map((k) => raw("s2")[k]), [5, "daily", "weekly", "3d"], "only the changed box is rewritten");
  // a changed box still follows the number rules
  await open("s3"); R("#ed_feedDays").value = "abc"; await h.tap("#edsave", 300);
  assert.match(h.toast(), /Feed Every \(Days\) Must Be A Whole Number/);
  assert.strictEqual(raw("s3").feedDays, "1.5");
  console.log("test3152 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
