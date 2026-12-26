// What Leave and Back mean, the same in all three apps (test2550; D3 #10): Back is the first day home, the days away are
// Leave up to the day before Back (both included), and Leave = Back is a one-day trip. The one definition is sitter.js's
// (SitterSheet.lastAway / firstHome / isAway / awayDays = days); Siphon's away.js keeps a copy (it loads first) and must
// agree with it on every pair of dates; the sheet's trip check and day list follow it, across a month, a year and Feb 29.
const assert = require("assert");
const path = require("path");
global.window = global;
const S = require(path.join(__dirname, "../app/www/sitter.js"));
require(path.join(__dirname, "../app/www/away.js"));
const A = window.ARC.AWAY;

// the rule
assert.strictEqual(S.lastAway("2026-12-27", "2027-01-03"), "2027-01-02", "Back Jan 3: away until Jan 2");
assert.strictEqual(S.firstHome("2026-12-27", "2027-01-03"), "2027-01-03", "Back is the first day home");
assert.strictEqual(S.lastAway("2026-12-21", "2026-12-21"), "2026-12-21", "a one-day trip: that day is away");
assert.strictEqual(S.firstHome("2026-12-21", "2026-12-21"), "2026-12-22");
assert.strictEqual(S.lastAway("2026-12-21", "2026-12-22"), "2026-12-21", "Leave Dec 21, Back Dec 22: one day away too");
assert.strictEqual(S.lastAway("2026-12-22", "2026-12-21"), null, "Back before Leave");
assert.strictEqual(S.lastAway("2026-02-30", "2026-03-02"), null, "not a real date");
assert.deepStrictEqual(S.awayDays("2028-02-27", "2028-03-01"), ["2028-02-27", "2028-02-28", "2028-02-29"], "over Feb 29");
assert.deepStrictEqual(S.days("2026-12-30", "2027-01-02"), ["2026-12-30", "2026-12-31", "2027-01-01"], "days is awayDays");
assert.ok(S.isAway("2026-12-27", "2027-01-03", "2026-12-27") && S.isAway("2026-12-27", "2027-01-03", "2027-01-02"), "Leave and the day before Back");
assert.ok(!S.isAway("2026-12-27", "2027-01-03", "2027-01-03") && !S.isAway("2026-12-27", "2027-01-03", "2026-12-26"), "Back and the day before Leave are home");
assert.ok(S.isAway("2026-12-21", "2026-12-21", "2026-12-21"), "the one-day trip's day");

// the sheet: 7 days with the sitter for Leave Dec 27, Back Jan 3; the text says when you're back
assert.strictEqual(S.trip("2026-12-27", "2027-01-03", "2026-12-25").n, 7);
assert.strictEqual(S.trip("2026-12-21", "2026-12-21", "2026-12-21").n, 1, "a one-day trip is a trip");
assert.ok(S.trip("2026-12-20", "2026-12-21", "2026-12-20").ok, "today is the last day away: still ahead");
assert.strictEqual(S.trip("2026-12-19", "2026-12-21", "2026-12-21").error, "⚠️ That Trip Is Already Over: Pick Dates Ahead", "back today: over");
const sh = S.build({ from: "2026-12-27", to: "2027-01-03", items: [{ id: "a", name: "Tank A", kind: "fish", feed: { every: 1 } }] });
assert.strictEqual(sh.n, 7); assert.strictEqual(sh.days.length, 7); assert.strictEqual(sh.back, "2027-01-03");
assert.strictEqual(sh.items[0].feed.dates.length, 7, "fed every day away, not on the day back");
assert.ok(S.text(sh).startsWith("Pet Sitter Sheet: December 27, 2026 – January 2, 2027 (7 Days, Back January 3, 2027)"), S.text(sh).split("\n")[0]);

// Siphon's copy agrees, every Leave in Dec 2026 – Mar 2028 (a year end, Feb 29) with Back 0-9 days on
const ds = (n) => new Date(Date.parse("2026-12-01T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
let n = 0;
for (let i = 0; i < 460; i += 3) for (let k = 0; k <= 9; k++) {
  const x = { id: "t", from: ds(i), to: ds(i + k), tanks: [] };
  assert.strictEqual(A.lastAway(x), S.lastAway(x.from, x.to), `${x.from} → ${x.to}`);
  assert.strictEqual(A.firstHome(x), S.firstHome(x.from, x.to));
  for (let j = -1; j <= k + 1; j++) assert.strictEqual(!!A.onDay([x], ds(i + j)), S.isAway(x.from, x.to, ds(i + j)), `${x.from} → ${x.to} on ${ds(i + j)}`);
  n++;
}
assert.ok(n > 1000);
// Welcome Back from the Back day (the first day home) for 3 days; a one-day trip's the day after
const tr = [{ id: "w", from: "2026-12-15", to: "2026-12-22", tanks: [], room: true }];
assert.strictEqual(A.backFrom(tr, "2026-12-21", []), null);
assert.strictEqual(A.backFrom(tr, "2026-12-22", []).id, "w"); assert.strictEqual(A.backFrom(tr, "2026-12-24", []).id, "w"); assert.strictEqual(A.backFrom(tr, "2026-12-25", []), null);
assert.strictEqual(A.backFrom([{ id: "d", from: "2026-12-21", to: "2026-12-21", tanks: [] }], "2026-12-22", []).id, "d");
console.log("test2550 ok");
