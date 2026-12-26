// Cycling Tracker, the stages (test2050; app/www/cycling.js ARC.CYCLE.stage, pure): from the Water Tests since the start
// (ammonia nh3, nitrite no2, nitrate no3; a test may hold only some of them), the stage is Getting Started / Waiting For
// Ammonia (nothing seen yet) → Ammonia Spike → Nitrite Spike → Nitrate Only (ammonia and nitrite read zero after a spike or
// with nitrate showing); "Looks Cycled" once ammonia and nitrite have read zero on 2+ tests over 7+ days. Guidance is plain
// sentences, never a pass or fail; tests before the start or in the future don't count.
const assert = require("assert");
const path = require("path");
global.window = global;
require(path.join(__dirname, "../app/www/cycling.js"));
const S = window.ARC.CYCLE.stage;
const T = (date, nh3, no2, no3) => ({ date, nh3, no2, no3 });
const say = (r) => {
  assert.ok(/^[A-Z]/.test(r.say) && /[.]$/.test(r.say), `a sentence: ${r.say}`);
  assert.ok(!/\b(pass|fail|failed|passed|safe|unsafe|tick)\b/i.test(r.say + r.title), `no verdict words: ${r.say}`);
  assert.ok(/^[A-Z][a-z]*( [A-Z][a-z]*)*$/.test(r.title), `Title Case: ${r.title}`);
  return r;
};
let r = say(S([], "2026-12-01", "2026-12-20"));
assert.deepStrictEqual([r.key, r.step, r.title, r.looks, r.n], ["start", 0, "Getting Started", false, 0]);
assert.ok(/ammonia source/.test(r.say));
r = say(S([T("2026-12-02", 0, 0, 0)], "2026-12-01", "2026-12-20"));
assert.deepStrictEqual([r.key, r.title], ["start", "Waiting For Ammonia"], "all zero, nothing seen: not cycled, waiting");
r = say(S([T("2026-12-02", 2, 0, 0), T("2026-12-04", 4, 0, null)], "2026-12-01", "2026-12-20"));
assert.deepStrictEqual([r.key, r.step, r.title], ["ammonia", 1, "Ammonia Spike"]);
assert.deepStrictEqual(r.latest, { nh3: 4, no2: 0, no3: 0, date: "2026-12-04", on: { nh3: "2026-12-04", no2: "2026-12-04", no3: "2026-12-02" } }, "each value's latest, from the test that had it");
r = say(S([T("2026-12-02", 4, 0, 0), T("2026-12-08", 1, 2, 5)], "2026-12-01", "2026-12-20"));
assert.deepStrictEqual([r.key, r.step, r.title], ["nitrite", 2, "Nitrite Spike"]);
r = say(S([T("2026-12-02", 4, 0, 0), T("2026-12-08", 1, 2, 5), T("2026-12-14", 0, 0, 20)], "2026-12-01", "2026-12-20"));
assert.deepStrictEqual([r.key, r.step, r.title, r.looks, r.zeroTests], ["nitrate", 3, "Nitrate Only", false, 1]);
assert.ok(/stay at zero for a week/.test(r.say));
// a week of zero/zero: Looks Cycled
r = say(S([T("2026-12-02", 4, 0, 0), T("2026-12-08", 1, 2, 5), T("2026-12-12", 0, 0, 20), T("2026-12-16", 0.05, 0, 30), T("2026-12-19", 0, null, null)], "2026-12-01", "2026-12-20"));
assert.deepStrictEqual([r.key, r.looks, r.zeroDays, r.zeroTests], ["nitrate", true, 7, 3]);
assert.ok(/zero for 7 days/.test(r.say) && /water change/.test(r.say), r.say);
// 6 days: not yet; one test: not yet
assert.strictEqual(S([T("2026-12-08", 1, 2, 5), T("2026-12-12", 0, 0, 20), T("2026-12-18", 0, 0, 30)], "2026-12-01", "2026-12-20").looks, false);
assert.strictEqual(S([T("2026-12-02", 3, 1, 0), T("2026-12-08", 0, 0, 5), T("2026-12-19", 0, 0, 30)], "2026-12-01", "2026-12-20").looks, true, "2 zero tests 11 days apart");
// a spike back after zeros: not cycled
r = S([T("2026-12-02", 4, 0, 0), T("2026-12-10", 0, 0, 20), T("2026-12-18", 0, 0.5, 20)], "2026-12-01", "2026-12-20");
assert.deepStrictEqual([r.key, r.looks], ["nitrite", false]);
// seeded with bacteria (no spike seen) but nitrate showing and zeros: Nitrate Only
r = S([T("2026-12-02", 0, 0, 10), T("2026-12-10", 0, 0, 15)], "2026-12-01", "2026-12-20");
assert.deepStrictEqual([r.key, r.looks], ["nitrate", true]);
// before the start or after today: left out; text and negative values are no reading
r = S([T("2026-11-20", 4, 2, 0), T("2026-12-25", 4, 0, 0), T("2026-12-05", "x", -1, "")], "2026-12-01", "2026-12-20");
assert.deepStrictEqual([r.key, r.n], ["start", 0]);
assert.strictEqual(S([T("2026-12-05", "0.5", "0", null)], "2026-12-01", "2026-12-20").key, "ammonia", "numbers saved as text count");
assert.deepStrictEqual(window.ARC.CYCLE.STEPS.map((x) => x[1]), ["Ammonia Spike", "Nitrite Spike", "Nitrate Only"]);
console.log("test2050 ok");
