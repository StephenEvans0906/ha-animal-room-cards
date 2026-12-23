// Smart Reminders (test480): the habit math in app/www/habits.js (window.SiphonHabits). The usual interval of a task is
// the median of its newest gaps with one-off outliers left out; at least 4 dates (3 gaps that agree); a habit that
// changed is followed after 3 gaps; an irregular task has none; nudges come between lateFrom and stopAfter only.
const assert = require("assert");
const path = require("path");
const H = require(path.join(__dirname, "../app/www/habits.js"));
const J = JSON.stringify;
const T = "2026-12-21";
const back = (...offs) => offs.map((n) => H.addDays(T, -n)); // dates n days before T
// dates from gaps, newest last, the last one `since` days before T
const fromGaps = (gaps, since) => { const out = [H.addDays(T, -since)]; for (let i = gaps.length - 1; i >= 0; i--) out.unshift(H.addDays(out[0], -gaps[i])); return out; };

// ---- the basics ----
assert.strictEqual(H.median([3, 1, 2]), 2); assert.strictEqual(H.median([4, 1, 3, 2]), 2.5); assert.ok(isNaN(H.median([])));
assert.strictEqual(H.addDays("2026-12-30", 3), "2027-01-02"); assert.strictEqual(H.between("2026-02-27", "2026-03-01"), 2);
assert.ok(H.real("2028-02-29") && !H.real("2026-02-30") && !H.real("12/20/2026") && !H.real(null) && !H.real(20261220));

// ---- every 6 days, last one 9 days ago: late, "You usually ... It's been 9." ----
{
  const h = H.learn(fromGaps([6, 6, 6, 6, 6], 9), T);
  assert.ok(h, "learned");
  assert.strictEqual(h.every, 6); assert.strictEqual(h.since, 9); assert.strictEqual(h.state, "late");
  assert.strictEqual(h.lateFrom, 8, "6 days + 2 days' leeway"); assert.strictEqual(h.stopAfter, 18);
  assert.strictEqual(h.next, H.addDays(T, -3)); assert.strictEqual(h.n, 6); assert.strictEqual(h.changed, false);
  assert.strictEqual(H.nudgeText({ kind: "wc" }, h, "Black Rose"), "You usually change Black Rose's water every 6 days. It's been 9.");
  assert.strictEqual(H.nudgeText({ kind: "wc" }, h), "You usually change the water every 6 days. It's been 9.");
  assert.strictEqual(H.tileText({ kind: "wc" }, h), "💧 Usually Every 6d · It's Been 9d");
  assert.strictEqual(H.phoneText({ kind: "wc" }, h, "Black Rose"), "Black Rose: Water Change usually every 6 days, it's been 9.");
  // on track: 7 days (within the leeway) is not late yet
  assert.strictEqual(H.learn(fromGaps([6, 6, 6, 6], 7), T).state, "ontrack");
  assert.strictEqual(H.learn(fromGaps([6, 6, 6, 6], 8), T).state, "late", "day 8 nudges");
  // long past it: stopped nudging (quiet), never nags for weeks
  assert.strictEqual(H.learn(fromGaps([6, 6, 6, 6], 19), T).state, "quiet");
}

// ---- not enough: a task done once, twice or three times says nothing ----
assert.strictEqual(H.learn(back(3), T), null, "once");
assert.strictEqual(H.learn(back(3, 9), T), null, "twice");
assert.strictEqual(H.learn(back(3, 9, 15), T), null, "three times (2 gaps)");
assert.ok(H.learn(back(3, 9, 15, 21), T), "four times (3 gaps)");
// several entries on one day count once; future dates and junk are left out
assert.strictEqual(H.learn([...back(3, 3, 3, 9, 9), "2027-05-01", "nope", null, 7], T), null, "two days only");
assert.strictEqual(H.learn(back(1, 8, 15, 22), "bad"), null); assert.strictEqual(H.learn("x", T), null);
// in any order
assert.strictEqual(H.learn(back(22, 1, 15, 8), T).every, 7);

// ---- robust: one-off outliers don't move the usual ----
{
  // a missed week (14) and a second change after a spill (1) among weekly changes
  const h = H.learn(fromGaps([7, 7, 1, 7, 14, 7, 7, 7], 2), T);
  assert.strictEqual(h.every, 7, J(h));
  // a month away (30) in the middle
  assert.strictEqual(H.learn(fromGaps([5, 5, 30, 5, 5, 5], 1), T).every, 5);
  // slightly irregular (6, 7, 6, 8, 6) is still a 6-day habit
  assert.strictEqual(H.learn(fromGaps([6, 7, 6, 8, 6], 2), T).every, 6);
  // only the newest 8 gaps count: a year-old rhythm long gone doesn't
  assert.strictEqual(H.learn(fromGaps([30, 30, 30, 30, 30, 30, 10, 10, 10, 10, 10, 10, 10, 10], 2), T).every, 10);
}

// ---- irregular: no habit to speak of ----
assert.strictEqual(H.learn(fromGaps([2, 9, 4, 14, 3, 11], 1), T), null, "all over the place");
assert.strictEqual(H.learn(fromGaps([3, 20, 3, 20], 1), T), null, "two rhythms at once");

// ---- adapts: a new rhythm takes over after its 3rd gap ----
{
  const h = H.learn(fromGaps([6, 6, 6, 6, 6, 10, 10, 10], 2), T);
  assert.strictEqual(h.every, 10, J(h)); assert.strictEqual(h.changed, true);
  // two new gaps aren't enough yet: still 6, so day 9 nudges
  const h2 = H.learn(fromGaps([6, 6, 6, 6, 6, 10, 10], 9), T);
  assert.strictEqual(h2.every, 6, J(h2));
  // faster too: weekly to every 3 days
  assert.strictEqual(H.learn(fromGaps([7, 7, 7, 7, 7, 3, 3, 3], 1), T).every, 3);
}

// ---- daily: fed every day (a fast day now and then) ----
{
  const h = H.learn(fromGaps([1, 1, 1, 2, 1, 1, 1, 1], 3), T);
  assert.strictEqual(h.every, 1); assert.strictEqual(h.lateFrom, 3, "a daily task: 2 days' leeway"); assert.strictEqual(h.state, "late");
  assert.strictEqual(H.nudgeText({ kind: "feed" }, h), "You usually feed every day. It's been 3 days.");
  assert.strictEqual(H.tileText({ kind: "feed" }, h), "🍽️ Usually Daily · It's Been 3d");
  assert.strictEqual(H.learn(fromGaps([1, 1, 1, 1], 2), T).state, "ontrack", "a day missed is fine");
}

// ---- longer rhythms and the leeway ----
assert.strictEqual(H.learn(fromGaps([30, 30, 30], 41), T).state, "ontrack", "30 days: 12 days' leeway");
assert.strictEqual(H.learn(fromGaps([30, 30, 30], 42), T).state, "late");
assert.strictEqual(H.learn(fromGaps([200, 200, 200], 1), T), null, "past 120 days is no rhythm");

// ---- the phone nudge days: first late day, then every max(3, every), three at most, never past stopAfter ----
{
  const h = H.learn(fromGaps([6, 6, 6, 6], 5), T); // last 5 days ago: late from day 8 (in 3 days)
  const all = H.nudgeDays(h, T, H.addDays(T, 30));
  assert.strictEqual(J(all), J([H.addDays(T, 3), H.addDays(T, 9)]), `day 8 and day 14 (day 20 is past stopAfter 18): ${J(all)}`);
  assert.strictEqual(J(H.nudgeDays(h, H.addDays(T, 4), H.addDays(T, 30))), J([H.addDays(T, 9)]), "only from `from`");
  assert.strictEqual(J(H.nudgeDays(null, T, T)), "[]"); assert.strictEqual(J(H.nudgeDays(h, "x", T)), "[]");
  const d = H.learn(fromGaps([1, 1, 1, 1], 0), T); // daily, done today: day 3, 6, 9 (step 3), stopAfter 10
  assert.strictEqual(J(H.nudgeDays(d, T, H.addDays(T, 13))), J([H.addDays(T, 3), H.addDays(T, 6), H.addDays(T, 9)]));
  const m = H.learn(fromGaps([30, 30, 30], 0), T); // monthly: day 42, 72 (step 30); stopAfter 90
  assert.strictEqual(J(H.nudgeDays(m, T, H.addDays(T, 100))), J([H.addDays(T, 42), H.addDays(T, 72)]));
}

// ---- a fixed schedule vs the usual ----
{
  const h6 = H.learn(fromGaps([6, 6, 6, 6], 1), T);
  assert.strictEqual(H.differs(h6, 7), true, "7 vs 6 (a day)"); assert.strictEqual(H.differs(h6, 6), false); assert.strictEqual(H.differs(h6, 0), false); assert.strictEqual(H.differs(null, 7), false);
  const h14 = H.learn(fromGaps([13, 13, 13], 1), T);
  assert.strictEqual(H.differs(h14, 14), false, "14 vs 13 is close enough (15%)"); assert.strictEqual(H.differs(h14, 21), true);
  assert.strictEqual(H.schedText(h6, 7), "Set To Every 7 Days · You Usually Go 6");
  assert.strictEqual(H.useLabel(h6), "Use My Usual 6 Days");
  const h1 = H.learn(fromGaps([1, 1, 1], 0), T);
  assert.strictEqual(H.useLabel(h1), "Use My Usual: Every Day"); assert.strictEqual(H.schedText(h1, 2), "Set To Every 2 Days · You Usually Go Daily");
}

// ---- wording for each kind: warm, Title Case, no verdicts ----
{
  const h = H.learn(fromGaps([21, 21, 21], 30), T);
  assert.strictEqual(H.nudgeText({ kind: "gear", what: "FX4", verb: "Clean" }, h), "You usually clean FX4 every 21 days. It's been 30.");
  assert.strictEqual(H.nudgeText({ kind: "gear", what: "CO2", verb: "Refill" }, h), "You usually refill CO2 every 21 days. It's been 30.");
  assert.strictEqual(H.nudgeText({ kind: "dose", what: "Easy Green" }, h), "You usually dose Easy Green every 21 days. It's been 30.");
  assert.strictEqual(H.nudgeText({ kind: "test" }, h, "Guppies"), "You usually test Guppies' water every 21 days. It's been 30.");
  assert.strictEqual(H.tileText({ kind: "gear", what: "FX4" }, h), "🧽 FX4: Usually Every 21d · It's Been 30d");
  assert.strictEqual(H.tileText({ kind: "dose", what: "Easy Green" }, h), "🧪 Easy Green: Usually Every 21d · It's Been 30d");
  assert.strictEqual(H.phoneText({ kind: "gear", what: "FX4" }, h, "Nano"), "Nano: FX4 usually every 21 days, it's been 30.");
  assert.strictEqual(H.noun({ kind: "test" }), "Water Test"); assert.strictEqual(H.noun({ kind: "feed" }), "Feeding"); assert.strictEqual(H.noun({ kind: "gear" }), "Filter");
  // and no verdict or guilt words anywhere
  // labels (badge, schedule line, button) in Title Case; the nudge and the phone line are sentences (AGENTS.md rule 4)
  for (const s of [H.tileText({ kind: "test" }, h), H.schedText(h, 7), H.useLabel(h)]) for (const wd of s.split(/[\s·:]+/).filter(Boolean)) assert.ok(!/^\p{Ll}/u.test(wd), `Title Case: "${wd}" in "${s}"`);
  assert.ok(/^You usually [a-z ]+'s water every \d+ days\. It's been \d+\.$/.test(H.nudgeText({ kind: "wc" }, h, "Black Rose").replace("Black Rose", "x")));
  const all = [H.nudgeText({ kind: "wc" }, h, "Black Rose"), H.tileText({ kind: "test" }, h), H.phoneText({ kind: "feed" }, h, "Nano"), H.schedText(h, 7), H.useLabel(h)];
  for (const s of all) {
    assert.ok(!/\b(should|forgot|forget|neglect|behind|bad|good|healthy|unhealthy|safe|unsafe|must|overdue)\b/i.test(s), `no verdicts or guilt: ${s}`);
  }
}
console.log("test480 ok");
