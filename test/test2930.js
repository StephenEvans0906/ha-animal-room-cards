// Corkbark Maintenance Days, the pure rule (rmodel.js maintSnap): the shared test vectors (the same in all three apps),
// the gap rule that keeps short schedules exact, the guards, and the cleaned setting / its label.
const assert = require("assert");
const M = require("../apps/reptile/www/rmodel.js");
const S = M.maintSnap;
const ctx = { today: "2026-12-26", lastDone: "2026-12-21", every: 10 };
// the vectors
assert.strictEqual(S("2026-12-31", { days: [1], mode: "closest" }, ctx), "2026-12-28", "Thu → Mon (3 back vs 4 ahead)");
assert.strictEqual(S("2027-01-01", { days: [1], mode: "closest" }, ctx), "2027-01-04", "Fri → next Mon");
assert.strictEqual(S("2026-12-31", { days: [1, 5], mode: "earlier" }, ctx), "2026-12-28");
assert.strictEqual(S("2026-12-29", { days: [1, 5], mode: "later" }, ctx), "2027-01-01");
const c2 = { today: "2026-12-30", lastDone: "2026-12-24", every: 8 };
assert.strictEqual(S("2027-01-01", { days: [6], mode: "earlier" }, c2), "2027-01-02", "prev Dec 26 is past while due isn't late → next");
assert.strictEqual(S("2027-01-01", { days: [6], mode: "earlier" }, { ...c2, every: 1 }), "2027-01-01", "every 1 < gap 7: exact");
assert.strictEqual(S("2027-01-01", { days: [6], mode: "earlier" }, { ...c2, exact: true }), "2027-01-01", "exact: unchanged");
// nothing moves: no set, no days, all 7, a bad date
assert.strictEqual(S("2026-12-31", null, ctx), "2026-12-31");
assert.strictEqual(S("2026-12-31", { days: [], mode: "later" }, ctx), "2026-12-31");
assert.strictEqual(S("2026-12-31", { days: [1, 2, 3, 4, 5, 6, 7], mode: "later" }, ctx), "2026-12-31");
assert.strictEqual(S("", { days: [1], mode: "later" }, ctx), "");
// a due date on a maintenance day stays; a tie goes to the earlier day
assert.strictEqual(S("2026-12-28", { days: [1], mode: "later" }, ctx), "2026-12-28");
assert.strictEqual(S("2027-01-07", { days: [1, 5], mode: "closest" }, { today: "2026-12-26", lastDone: "2026-12-21", every: 14 }), "2027-01-08", "Thu: Fri 1 ahead beats Mon 3 back");
assert.strictEqual(S("2027-01-06", { days: [1, 5], mode: "closest" }, { today: "2026-12-26", lastDone: "2026-12-21", every: 14 }), "2027-01-04", "Wed: Mon 2 back vs Fri 2 ahead → Mon");
// the gap: Mon only 7, Mon + Fri 4 (Fri → Mon), Mon Wed Fri 3
assert.strictEqual(M.maintGap([1]), 7); assert.strictEqual(M.maintGap([1, 5]), 4); assert.strictEqual(M.maintGap([1, 3, 5]), 3);
assert.strictEqual(S("2026-12-31", { days: [1, 5], mode: "earlier" }, { ...ctx, every: 3 }), "2026-12-31", "every 3 < gap 4: exact");
assert.strictEqual(S("2026-12-31", { days: [1, 5], mode: "earlier" }, { ...ctx, every: 4 }), "2026-12-28", "every 4 = gap: moves");
// guards: never on or before the day it was done; never makes an on-time job late
assert.strictEqual(S("2026-12-23", { days: [1], mode: "earlier" }, { today: "2026-12-20", lastDone: "2026-12-21", every: 7 }), "2026-12-28", "Mon Dec 21 = the day done → next");
assert.strictEqual(S("2026-12-24", { days: [1], mode: "earlier" }, { today: "2026-12-26", lastDone: "2026-12-10", every: 14 }), "2026-12-28", "real due Dec 24 passed, Mon Dec 21 passed too: the next Mon on or after it (R5 blocker 6)");
assert.strictEqual(S("2026-12-17", { days: [1], mode: "closest" }, { today: "2026-12-26", lastDone: "2026-12-07", every: 10 }), "2026-12-21", "late: counts from the first Mon on or after the real date");
// the setting, cleaned, and its label
assert.deepStrictEqual(M.maintClean({ days: [5, "1", 9, 5, 0], mode: "x" }), { days: [1, 5], mode: "closest" });
assert.deepStrictEqual(M.maintClean(null), { days: [], mode: "closest" });
assert.strictEqual(M.maintOf({ maint: { days: [1, 2, 3, 4, 5, 6, 7] } }), null);
assert.strictEqual(M.maintLabel({ days: [5, 1], mode: "closest" }), "Mon, Fri · Closest");
assert.strictEqual(M.maintLabel({ days: [], mode: "later" }), "");
console.log("test2930 ok");
