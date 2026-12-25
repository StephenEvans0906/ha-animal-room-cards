// Supplies running out (test1410): the pure math in window.ARC.SUPRUN. Units to mL, what a count supply counts, the use
// rate from the newest 8 weeks with irregular doses, no forecast on sparse data (under 3 uses, or all on one day), a pause
// slowing the forecast, the wording, and the CO2 refill forecast from the gaps between refills.
const assert = require("assert");
const { boot } = require("./suprun-rig.js");
(async () => {
  const b = await boot({ now: "2026-12-20T10:00:00" });
  const R = b.w.ARC.SUPRUN, T = "2026-12-20";
  // units
  assert.strictEqual(R.toMl(5, "mL"), 5);
  assert.strictEqual(R.toMl(2, "tsp"), 9.86);
  assert.strictEqual(R.toMl(20, "drops"), 1);
  assert.ok(Math.abs(R.toMl(1, "fl oz") - 29.5735) < 1e-9);
  assert.strictEqual(R.toMl(3, "pumps"), null, "a pump isn't a known volume");
  assert.strictEqual(R.toMl(0, "mL"), null);
  assert.strictEqual(R.sizeMl({ size: 16.9, sizeU: "fl oz" }).toFixed(1), "499.8", "fl oz bottles are worked in mL");
  assert.strictEqual(R.sizeMl({ size: 5, sizeU: "lb" }), null, "a CO2 cylinder is no bottle");
  assert.ok(R.isCo2({ size: 5, sizeU: "lb" }) && !R.isCo2({ size: 500, sizeU: "mL" }));
  // counts: tabs count tablets, a dose with no unit counts single things, mL never comes off a count
  assert.strictEqual(R.doseCount(2, "tablets", "tabs"), 2);
  assert.strictEqual(R.doseCount(null, "", "tabs"), 1, "no amount: one");
  assert.strictEqual(R.doseCount(3, "", "Tabs"), 3);
  assert.strictEqual(R.doseCount(5, "mL", "tabs"), null);
  assert.strictEqual(R.doseCount(1, "", "bottles"), null, "a dose isn't a bottle");
  assert.strictEqual(R.doseCount(1, "", ""), null, "no unit on the supply: not counted");
  assert.strictEqual(R.doseCount(2, "capfuls", "capfuls"), 2, "the same unit counts");

  // sparse: under 3 uses, or every use on one day, gives no forecast
  assert.strictEqual(R.forecast(100, [], T), null);
  assert.strictEqual(R.forecast(100, [{ date: "2026-12-10", amt: 2 }, { date: "2026-12-17", amt: 2 }], T), null, "2 doses: none");
  assert.strictEqual(R.forecast(100, [{ date: "2026-12-19", amt: 2 }, { date: "2026-12-19", amt: 2 }, { date: "2026-12-19", amt: 2 }], T), null, "one day: none");
  // uses older than 8 weeks don't count
  assert.strictEqual(R.forecast(100, [{ date: "2026-09-01", amt: 2 }, { date: "2026-09-08", amt: 2 }, { date: "2026-12-15", amt: 2 }], T), null, "old doses are left out");

  // regular weekly 2 mL: 2/7 mL a day; 100 mL lasts 350 days
  const weekly = ["2026-11-29", "2026-12-06", "2026-12-13", "2026-12-20"].map((date) => ({ date, amt: 2 }));
  let f = R.forecast(100, weekly, T);
  assert.ok(Math.abs(f.perDay - 2 / 7) < 1e-9, J(f));
  assert.strictEqual(f.days, 350); assert.strictEqual(f.date, "2027-12-05");
  // irregular doses (different days and amounts): the amount after the first over the days between first and last
  const irr = [{ date: "2026-11-25", amt: 2 }, { date: "2026-11-29", amt: 3 }, { date: "2026-12-03", amt: 2 }, { date: "2026-12-10", amt: 2 }, { date: "2026-12-14", amt: 4 }];
  f = R.forecast(60, irr, T);
  assert.ok(Math.abs(f.perDay - 9 / 19) < 1e-9, "irregular: (13 - 4) mL over 19 days");
  assert.strictEqual(f.days, Math.floor(60 / (9 / 19)));
  // a pause (over twice the usual gap since the last): counted to today, so it slows down
  const paused = [{ date: "2026-11-01", amt: 5 }, { date: "2026-11-03", amt: 5 }, { date: "2026-11-05", amt: 5 }];
  f = R.forecast(50, paused, T);
  assert.ok(Math.abs(f.perDay - 10 / 49) < 1e-9, "paused: 10 mL over the 49 days since the first");
  // nothing left: runs out today
  f = R.forecast(0, weekly, T); assert.strictEqual(f.days, 0); assert.strictEqual(R.leftTxt(f), "Runs Out Today"); assert.strictEqual(R.outTxt(f), "");
  // wording
  assert.strictEqual(R.leftTxt({ days: 21, date: "2027-01-10" }), "About 3 Weeks Left");
  assert.strictEqual(R.leftTxt({ days: 9 }), "About 9 Days Left");
  assert.strictEqual(R.leftTxt({ days: 1 }), "About 1 Day Left");
  assert.strictEqual(R.leftTxt({ days: 90 }), "About 3 Months Left");
  assert.strictEqual(R.leftTxt({ days: 800 }), "About 2 Years Left");
  assert.strictEqual(R.outTxt({ days: 31, date: "2027-01-20" }), "Runs Out Around Jan 20");
  assert.strictEqual(R.lowDays({}), 14); assert.strictEqual(R.lowDays({ lowDays: 21 }), 21); assert.strictEqual(R.lowDays({ lowDays: "x" }), 14);

  // CO2: one refill is no forecast; two give "Last One Lasted"; more average the gaps (the newest 6)
  assert.strictEqual(R.refill(["2026-11-01"], T), null);
  let c = R.refill(["2026-10-01", "2026-11-19"], T);
  assert.deepStrictEqual([c.avg, c.n, c.next], [49, 1, "2027-01-07"]);
  assert.strictEqual(R.lastsTxt(c), "Last One Lasted 7 Weeks"); assert.strictEqual(R.nextTxt(c), "Next Refill Around Jan 7");
  c = R.refill(["2026-08-01", "2026-09-15", "2026-11-01", "2026-12-15"], T); // gaps 45, 47, 44
  assert.deepStrictEqual([c.avg, c.n, c.next], [45, 3, "2027-01-29"]);
  assert.strictEqual(R.lastsTxt(c), "Usually Lasts 6 Weeks");
  // the same refill logged twice (within 3 days) is one; dates after today and bad dates are left out
  c = R.refill(["2026-10-01", "2026-10-02", "2026-11-19", "2027-02-01", "nope"], T);
  assert.deepStrictEqual([c.avg, c.n], [48, 1]);
  // overdue
  c = R.refill(["2026-09-01", "2026-10-01"], T); assert.ok(c.days < 0); assert.strictEqual(R.nextTxt(c), "Refill Was Due Around Oct 31");
  console.log("test1410 ok: supplies run-out math");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
const J = JSON.stringify;
