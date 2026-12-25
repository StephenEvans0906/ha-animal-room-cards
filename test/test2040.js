// Away Dates and Smart Reminders (test2040): SiphonHabits.learn(dates, today, away) leaves the days of a trip out of the
// learned rhythm. A weekly task done either side of a 10-day trip is still weekly (without the trip the 17-day gap is an
// outlier and drops out, so the rhythm rests on fewer dates); the days since the last time leave the trip out; nothing is
// late on a trip day; the phone nudges (nudgeDays) are counted without the trip and never land on it. No away: as before.
const assert = require("assert");
const path = require("path");
global.window = global;
require(path.join(__dirname, "../app/www/habits.js"));
const H = window.SiphonHabits;

const weekly = ["2026-10-25", "2026-11-01", "2026-11-08", "2026-11-15", "2026-11-22"];
// back from a trip (Nov 24 – Dec 3) and done again Dec 10, Dec 17
const d = [...weekly, "2026-12-10", "2026-12-17"], trip = [["2026-11-24", "2026-12-03"]];
const plain = H.learn(d, "2026-12-20"), aw = H.learn(d, "2026-12-20", trip);
assert.strictEqual(plain.every, 7); assert.strictEqual(aw.every, 7);
assert.ok(aw.n > plain.n, `the trip's gap counts as a normal week: ${aw.n} dates vs ${plain.n}`);
assert.strictEqual(H.learn(d, "2026-12-20", []).n, plain.n, "an empty list is no trip");
assert.strictEqual(H.learn(d, "2026-12-20", null).away, undefined, "no trip: no away field");
assert.deepStrictEqual(Object.keys(H.learn(d, "2026-12-20")).sort(), Object.keys(plain).sort(), "the result has the same shape as before");

// a trip that made gaps look longer would have changed the habit to "every 14": with the trip it stays weekly
const two = ["2026-10-04", "2026-10-11", "2026-10-18", "2026-10-25", "2026-11-08", "2026-11-22", "2026-12-06"];
const trips2 = [["2026-10-27", "2026-11-02"], ["2026-11-10", "2026-11-16"], ["2026-11-24", "2026-11-30"]];
assert.strictEqual(H.learn(two, "2026-12-08").every, 14, "without the trips: the newest gaps say every 14");
assert.strictEqual(H.learn(two, "2026-12-08", trips2).every, 7, "with them: still weekly");

// away now: since leaves the trip out, and it is never late on a trip day
const w2 = [...weekly, "2026-11-29"];
const now = H.learn(w2, "2026-12-10", [["2026-12-01", "2026-12-14"]]);
assert.strictEqual(now.since, 1, "only Nov 30 counts (Dec 1-10 are away)");
assert.strictEqual(now.state, "ontrack");
assert.strictEqual(now.next, "2026-12-20", "next: 7 days without the trip (Nov 30, Dec 15-20)");
const late0 = H.learn(w2, "2026-12-12"); assert.strictEqual(late0.state, "late", "fixture: without the trip it would be late");
assert.strictEqual(H.learn(w2, "2026-12-12", [["2026-12-01", "2026-12-14"]]).state, "ontrack", "on a trip day: not late");
// after the trip: late counted from the days at home only
const after = H.learn(w2, "2026-12-24", [["2026-12-01", "2026-12-14"]]);
assert.strictEqual(after.since, 11, "Nov 30 + Dec 15-24");
assert.strictEqual(after.state, "late");
assert.strictEqual(H.sinceOn(after, "2026-12-24"), 11);
assert.strictEqual(H.sinceOn(after, "2026-12-14"), 1, "sinceOn: a trip day adds nothing");

// the phone nudges: from the late day without the trip, every max(3, every) days, never on a trip day
const h = H.learn(w2, "2026-12-10", [["2026-12-01", "2026-12-14"]]);
assert.deepStrictEqual(H.nudgeDays(h, "2026-12-10", "2027-01-20"), ["2026-12-23", "2026-12-30"], "late day 10 and 17 (stops after 21)");
const hp = H.learn(w2, "2026-11-30");
assert.deepStrictEqual(H.nudgeDays(hp, "2026-11-30", "2027-01-20"), ["2026-12-09", "2026-12-16"], "no trip: as before");
// a trip that starts on a nudge day moves it to the first day back
const h3 = H.learn(w2, "2026-12-01", [["2026-12-09", "2026-12-12"]]);
const nd = H.nudgeDays(h3, "2026-12-01", "2026-12-31");
assert.strictEqual(nd[0], "2026-12-13", nd.join());
assert.ok(nd.every((x) => x < "2026-12-09" || x > "2026-12-12"), "never on the trip");
// the phone text uses the days without the trip
assert.strictEqual(H.phoneText({ kind: "wc" }, { ...after, since: H.sinceOn(after, "2026-12-24") }, "Black Rose"), "Black Rose: Water Change usually every 7 days, it's been 11.");
// bad trips are ignored
assert.strictEqual(H.learn(d, "2026-12-20", [["2026-12-03", "2026-11-24"], ["x", "y"], "z"]).n, plain.n);
console.log("test2040 ok");
