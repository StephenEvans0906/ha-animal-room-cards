// test7002 (Stephen, Jan 1 2027, decision 5): a Feb 29 hatch or start date's yearly anniversary is Feb 28 in a year with
// no Feb 29, everywhere, as the share card already counts (test1340): the photo timeline of all three apps (Siphon and
// Leaflitter: cards/phototimeline.js; Corkbark: rstore.js PT), Corkbark's share card age and Leaflitter's colony age
// (isocharts.js). A month is full on the same day or on a shorter month's last day (Jan 31 → Feb 28 is one month).
// There is no "turns N" reminder in any app to match.
const assert = require("assert");
const path = require("path");
const ms = (d) => new Date(`${d}T12:00:00`).getTime();
// Siphon and Leaflitter photo timeline
const TL = require(path.join(__dirname, "../cards/phototimeline.js"));
assert.strictEqual(TL.ageText("2024-02-29", ms("2025-02-28")), "Age 1 Yr", "timeline: Feb 28 next year is a year");
assert.strictEqual(TL.ageText("2024-02-29", ms("2025-02-27")), "Age 11 Mo", "timeline: the day before is not");
assert.strictEqual(TL.ageText("2024-02-29", ms("2028-02-28")), "Age 3 Yr 11 Mo", "timeline: a leap year waits for Feb 29");
assert.strictEqual(TL.ageText("2024-02-29", ms("2028-02-29")), "Age 4 Yr", "timeline: Feb 29 in a leap year");
assert.strictEqual(TL.ageText("2024-05-15", ms("2025-05-15")), "Age 1 Yr", "timeline: an ordinary day");
assert.strictEqual(TL.ageText("2024-05-15", ms("2025-05-14")), "Age 11 Mo");
// Corkbark photo timeline
const RS = require(path.join(__dirname, "../apps/reptile/www/rstore.js")), PT = RS.PT;
assert.strictEqual(PT.animalAge({ hatched: "2024-02-29" }, ms("2025-02-28")), "Age 1 Yr", "Corkbark: Feb 28 next year is a year");
assert.strictEqual(PT.animalAge({ hatched: "2024-02-29" }, ms("2025-02-27")), "Age 11 Months");
assert.strictEqual(PT.ageText("2024-02-29", ms("2026-02-28")), "Owned 2 Yr", "Corkbark: owned since Feb 29");
// Corkbark share card (unchanged, the rule the others follow)
const SH = require(path.join(__dirname, "../apps/reptile/www/rshare.js"));
assert.strictEqual(SH.age("2024-02-29", "2025-02-28").text, "1 Year");
// Leaflitter colony age (isocharts.js, in a window)
const { JSDOM } = require("jsdom");
const fs = require("fs");
const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" });
for (const f of ["cards/shared.js", "apps/isopod/src/isocharts.js"]) dom.window.eval(fs.readFileSync(path.join(__dirname, "..", f), "utf8"));
const IC = dom.window.ARC.ISOCHARTS;
assert.strictEqual(IC.ageText("2024-02-29", "2025-02-28"), "1 Year", "Leaflitter: Feb 28 next year is a year");
assert.strictEqual(IC.ageText("2024-02-29", "2025-02-27"), "11 Months");
assert.strictEqual(IC.ageText("2024-02-29", "2025-02-28", true), "1 Yr");
console.log("test7002 ok");
