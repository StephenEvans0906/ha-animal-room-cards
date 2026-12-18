// Dates on the night the clocks go back (Duet D1): an entry backdated late that evening still sorts before today's.
process.env.TZ = "America/Denver";
const assert = require("assert");
const FL = require("../app/www/fishlogic.js");
// Sun Nov 1 2026 is 25 hours long in Denver. 00:10 that day: today's entry; 23:30: an entry dated yesterday (Oct 31).
const at = (h, m) => new Date(2026, 10, 1, h, m).getTime();
const today = FL.sortKeyFor("2026-11-01", at(0, 10)), yesterday = FL.sortKeyFor("2026-10-31", at(23, 30));
assert.ok(yesterday < today, `backdated entry sorts first (${new Date(yesterday).toISOString()} < ${new Date(today).toISOString()})`);
// the time of day still orders same-day entries
assert.ok(FL.sortKeyFor("2026-11-01", at(9, 0)) < FL.sortKeyFor("2026-11-01", at(21, 0)));
process.env.TZ = "Europe/London";
assert.ok(FL.sortKeyFor("2026-10-24", new Date(2026, 9, 25, 23, 30).getTime()) < FL.sortKeyFor("2026-10-25", new Date(2026, 9, 25, 0, 10).getTime()), "London clocks-back night");
console.log("test76 ok");
