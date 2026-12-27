// test3202 (D9): Corkbark's readers for old stored text (rmodel.js), the same rules the number boxes use (test3191):
// readNum reads "52g", "60%", "$12", "1,250", "1,250.50", "every 10 days", "12 adults" and refuses "3,5", "0x10", "1e3",
// "1 5", "12/26"; readRange reads "84-88", "10-15%", "88-90°F warm hide", "55 to 65%"; readDate reads the other date
// shapes and refuses "Spring 2024", "2024", "12/26", "2026-02-30"; readDays reads "weekly", "10-14", "2 weeks";
// sexOf / stageOf read "male", "F", "1.0", "Adult".
const assert = require("assert");
const M = require("../apps/reptile/www/rmodel.js");
const eq = (f, cases) => { for (const [i, o] of cases) assert.deepStrictEqual(f(i), o, `${f.name || "reader"}(${JSON.stringify(i)})`); };
eq(M.readNum, [["52g", 52], ["60%", 60], ["$12", 12], ["1,250", 1250], ["1,250.50", 1250.5], ["every 10 days", 10], ["12 adults", 12], ["-3", -3], [".5", 0.5], [7, 7],
  ["3,5", null], ["0x10", null], ["1e3", null], ["1 5", null], ["12/26", null], ["abc", null], ["", null], [NaN, null]]);
eq(M.readRange, [["84-88", [84, 88]], ["10-15%", [10, 15]], ["88-90°F warm hide", [88, 90]], ["55 to 65%", [55, 65]], [["60", "80"], [60, 80]], ["88", null], ["90-80", null], ["high", null]]);
eq(M.readDate, [["2026-12-18", "2026-12-18"], ["2026-12-18T10:00:00", "2026-12-18"], ["2026-12-5", "2026-12-05"], ["2026/12/20", "2026-12-20"], ["12/20/2026", "2026-12-20"], ["Dec 21, 2026", "2026-12-21"], ["December 21 2026", "2026-12-21"], ["21 Dec 2026", "2026-12-21"],
  ["Spring 2024", ""], ["2024", ""], ["12/26", ""], ["2026-02-30", ""], ["", ""], [null, ""], [20261218, ""]]);
eq(M.readDays, [["weekly", 7], ["10-14", 10], ["every 10 days", 10], ["2 weeks", 14], ["7", 7], [7, 7], ["often", null]]);
eq(M.sexOf, [["male", "Male"], ["M", "Male"], ["1.0", "Male"], ["F", "Female"], ["female (probed)", "Female"], ["0.1", "Female"], ["unknown", "Unknown"], ["tbd", ""]]);
eq(M.stageOf, [["Adult", "adult"], ["hatchling", "baby"], ["Sub-adult", "juv"], ["juv", "juv"], ["old", ""]]);
eq(M.readExpiry, [["06/2027", "2027-06-30"], ["Jan 2027", "2027-01-31"], ["2027-02", "2027-02-28"], ["2027-01-15", "2027-01-15"], ["soon", ""]]);
console.log("test3202 ok: the readers for old text read what plainly reads and refuse the rest");
