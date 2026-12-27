// Cycling Tracker (test2555; D3 #5): "Looks Cycled" needs ammonia and nitrite at zero on 2+ tests whose first and last are
// 7+ days apart. A later test of nitrate only doesn't stretch that run: zero on Dec 10 and Dec 12, then nitrate alone on
// Dec 19, is Nitrate Only (2 days), not Looks Cycled. Each latest value keeps the date it was read (latest.on).
const assert = require("assert");
const path = require("path");
global.window = global;
require(path.join(__dirname, "../app/www/cycling.js"));
const S = window.ARC.CYCLE.stage;
const T = (date, nh3, no2, no3) => ({ date, nh3, no2, no3 });
const base = [T("2026-12-03", 2, null, null), T("2026-12-08", 1, 2, null), T("2026-12-10", 0, 0, 20), T("2026-12-12", 0, 0, 20)];
const r = S(base.concat([T("2026-12-19", null, null, 30)]), "2026-12-01", "2026-12-20");
assert.strictEqual(r.key, "nitrate"); assert.strictEqual(r.looks, false, "not Looks Cycled");
assert.strictEqual(r.zeroDays, 2, "Dec 10 to Dec 12"); assert.strictEqual(r.zeroTests, 2);
assert.strictEqual(r.title, "Nitrate Only");
assert.strictEqual(JSON.stringify(r.latest), JSON.stringify({ nh3: 0, no2: 0, no3: 30, date: "2026-12-19", on: { nh3: "2026-12-12", no2: "2026-12-12", no3: "2026-12-19" } }));
// a zero test a week after the first: Looks Cycled, counted to that test
const r2 = S(base.concat([T("2026-12-17", 0, 0, 25), T("2026-12-19", null, null, 30)]), "2026-12-01", "2026-12-20");
assert.ok(r2.looks && r2.zeroDays === 7, JSON.stringify(r2));
assert.ok(/read zero for 7 days/.test(r2.say), r2.say);
// ammonia alone counts as a test of the run (nitrite not tested that day)
const r3 = S(base.concat([T("2026-12-18", 0, null, null)]), "2026-12-01", "2026-12-20");
assert.ok(r3.looks && r3.zeroDays === 8, JSON.stringify(r3));
console.log("test2555 ok");
