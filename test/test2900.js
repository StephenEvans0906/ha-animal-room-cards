// Maintenance Days (test2900): the pure rule window.ARC.maintSnap(due, set, ctx) (MAINT in cards/animal-room-cards.js),
// with the shared test vectors every app's maintSnap must pass, plus clean / gap / txt.
const assert = require("assert");
const { boot } = require("./suprun-rig.js");
(async () => {
  const b = await boot({ now: "2026-12-26T10:00:00", layout: "app" });
  const M = b.w.ARC.MAINT, snap = b.w.ARC.maintSnap;
  assert.strictEqual(typeof snap, "function");
  const ctx = { today: "2026-12-26", lastDone: "2026-12-21", every: 10 };
  // the shared vectors
  assert.strictEqual(snap("2026-12-31", { days: [1], mode: "closest" }, ctx), "2026-12-28", "Thu → Mon (3 back vs 4 ahead)");
  assert.strictEqual(snap("2027-01-01", { days: [1], mode: "closest" }, ctx), "2027-01-04", "Fri → next Mon");
  assert.strictEqual(snap("2026-12-31", { days: [1, 5], mode: "earlier" }, ctx), "2026-12-28");
  assert.strictEqual(snap("2026-12-29", { days: [1, 5], mode: "later" }, ctx), "2027-01-01");
  const c2 = { today: "2026-12-30", lastDone: "2026-12-24", every: 8 };
  assert.strictEqual(snap("2027-01-01", { days: [6], mode: "earlier" }, c2), "2027-01-02", "prev Sat Dec 26 is past while due isn't late → next Sat");
  assert.strictEqual(snap("2027-01-01", { days: [6], mode: "earlier" }, { ...c2, every: 1 }), "2027-01-01", "every 1: unchanged");
  assert.strictEqual(snap("2027-01-01", { days: [6], mode: "earlier" }, { ...c2, exact: true }), "2027-01-01", "exact: unchanged");
  // off: no set, no days, all 7
  assert.strictEqual(snap("2026-12-31", null, ctx), "2026-12-31");
  assert.strictEqual(snap("2026-12-31", { days: [], mode: "closest" }, ctx), "2026-12-31");
  assert.strictEqual(snap("2026-12-31", { days: [1, 2, 3, 4, 5, 6, 7], mode: "earlier" }, ctx), "2026-12-31");
  // a due date already on a maintenance day stays; a tie goes earlier
  assert.strictEqual(snap("2026-12-28", { days: [1], mode: "later" }, ctx), "2026-12-28");
  assert.strictEqual(snap("2026-12-30", { days: [1, 5], mode: "closest" }, ctx), "2026-12-28", "Wed: Mon 2 back, Fri 2 ahead → Mon");
  // never on or before the day it was done
  assert.strictEqual(snap("2026-12-23", { days: [1], mode: "earlier" }, { today: "2026-12-22", lastDone: "2026-12-21", every: 7 }), "2026-12-28");
  // a late job counts from the first maintenance day on or after its real due date (never from an earlier one)
  assert.strictEqual(snap("2026-12-17", { days: [1], mode: "closest" }, { today: "2026-12-26", lastDone: "2026-12-07", every: 10 }), "2026-12-21");
  // a passed maintenance day rolls on (R5 blocker 6): real Tue Dec 22, Mon only Closest, seen on Thu Dec 24 → Mon Dec 28
  assert.strictEqual(snap("2026-12-22", { days: [1], mode: "closest" }, { today: "2026-12-24", lastDone: "2026-12-15", every: 7 }), "2026-12-28");
  // gap: Mon only 7, Mon + Fri 4; every below the gap keeps the date exact
  assert.strictEqual(M.gap([1]), 7); assert.strictEqual(M.gap([1, 5]), 4); assert.strictEqual(M.gap([1, 3, 5]), 3);
  assert.strictEqual(snap("2026-12-31", { days: [1, 5], mode: "earlier" }, { ...ctx, every: 3 }), "2026-12-31", "every 3 < gap 4");
  assert.strictEqual(snap("2026-12-31", { days: [1, 5], mode: "earlier" }, { ...ctx, every: 4 }), "2026-12-28", "every 4 = gap 4: moved");
  assert.strictEqual(snap("2026-12-31", { days: [1], mode: "earlier" }, { today: "2026-12-26" }), "2026-12-28", "no every: moved");
  assert.strictEqual(snap("", { days: [1] }, ctx), "", "no date: unchanged"); assert.strictEqual(snap(null, { days: [1] }, ctx), null);
  // clean / on / txt
  assert.strictEqual(JSON.stringify(M.clean({ days: [5, 1, 1, 9, "x", 0], mode: "nope" })), JSON.stringify({ days: [1, 5], mode: "closest" }));
  assert.strictEqual(M.on({ days: [1, 2, 3, 4, 5, 6, 7] }), false); assert.strictEqual(M.on({ days: [6] }), true); assert.strictEqual(M.on(null), false);
  assert.strictEqual(M.txt({ days: [5, 1], mode: "closest" }), "Mon, Fri · Closest");
  assert.strictEqual(M.txt({ days: [6], mode: "earlier" }), "Sat · Earlier");
  assert.strictEqual(M.txt({ days: [] }), "Off");
  // the same date for any start of the week: a whole year of due dates lands only on maintenance days (or stays, when late)
  for (let i = 0; i < 365; i++) {
    const due = b.w.ARC.addDays("2026-12-27", i), out = snap(due, { days: [2, 6], mode: "closest" }, { today: "2026-12-26", lastDone: "2026-12-20", every: 14 });
    assert.ok([2, 6].includes(M.iso(out)), `${due} → ${out}`);
    assert.ok(Math.abs(b.w.ARC.daysBetween(due, out)) <= 3, `${due} → ${out}: at most 3 days away`);
  }
  console.log("test2900 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
