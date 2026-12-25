// Breeding (test1420): the hatch-window math in app/www/breeding.js, pure. A berried spell starts at the first Berried
// after the last young (Fry Seen or Birth), restarts when one comes more than the window's longest after it began, and is
// over once young are logged or nothing berried was logged for the longest window plus a week. Shrimp use the species
// guide's `brood: [min, max]` (and `broodTyp`) when the linked species has it, else the dwarf shrimp default (21 to 35
// days, about 30), worded "About". Also: which animals count as shrimp, snails or fish, dates, this month's growth.
const assert = require("assert");
const path = require("path");
global.window = global;
require(path.join(__dirname, "../app/www/species-data.js"));
require(path.join(__dirname, "../app/www/species.js"));
const B = require(path.join(__dirname, "../app/www/breeding.js"));
assert.strictEqual(window.ARC.BREED, B, "on window.ARC.BREED");
const T = "2026-12-20";
const ber = (date, count) => ({ date, ...(count != null ? { count } : {}) });

// the default window: Dec 10 + 30 days = Jan 9, "About"
assert.deepStrictEqual(B.DEF, { min: 21, max: 35, typ: 30, guide: false });
let ep = B.episode([ber("2026-12-10", 2)], [], T, B.DEF);
assert.deepStrictEqual(ep, { since: "2026-12-10", last: "2026-12-10", count: 2, from: "2026-12-31", to: "2027-01-14", hatch: "2027-01-09", about: true, state: "waiting" });
assert.strictEqual(B.epText(ep, T), "Berried Since Dec 10 · 2 Seen · Hatch About Jan 9");
// the guide's own figure: "Around", and its own days
const G = { min: 24, max: 30, typ: 28, guide: true };
ep = B.episode([ber("2026-12-10")], [], T, G);
assert.strictEqual(ep.hatch, "2027-01-07"); assert.strictEqual(ep.about, false); assert.strictEqual(ep.count, null);
assert.strictEqual(B.epText(ep, T), "Berried Since Dec 10 · Hatch Around Jan 7");
// later sightings in the same spell keep its start (and the most seen at once)
ep = B.episode([ber("2026-12-10", 2), ber("2026-12-15", 5), ber("2026-12-18", 3)], [], T, B.DEF);
assert.strictEqual(ep.since, "2026-12-10"); assert.strictEqual(ep.last, "2026-12-18"); assert.strictEqual(ep.count, 5);
// within the hatch window: any day now; past it: was due
ep = B.episode([ber("2026-11-20")], [], T, B.DEF);
assert.strictEqual(ep.state, "due", "Nov 20 + 21 days = Dec 11: the window is open on Dec 20");
ep = B.episode([ber("2026-11-25")], [], "2026-12-15", B.DEF); assert.strictEqual(ep.state, "waiting", "day 20: not yet");
ep = B.episode([ber("2026-11-25")], [], "2026-12-16", B.DEF); assert.strictEqual(ep.state, "due", "day 21: the window is open");
assert.strictEqual(B.epText(ep, "2026-12-16"), "Berried Since Nov 25 · Hatching Any Day Now");
ep = B.episode([ber("2026-11-10")], [], T, B.DEF); assert.strictEqual(ep.to, "2026-12-15"); assert.strictEqual(ep.state, "late");
assert.strictEqual(B.epText(ep, T), "Berried Since Nov 10 · Hatch Was Due Dec 10");
// the state boundaries exactly: from (day min) is due, to (day max) is due, the day after is late
ep = B.episode([ber("2026-11-15")], [], "2026-12-06", B.DEF); assert.strictEqual(ep.state, "due");
ep = B.episode([ber("2026-11-15")], [], "2026-12-20", B.DEF); assert.strictEqual(ep.state, "due");
ep = B.episode([ber("2026-11-15")], [], "2026-12-21", B.DEF); assert.strictEqual(ep.state, "late");
// over: young were seen after it (Fry Seen or Birth), or nothing berried for max + 7 days
assert.strictEqual(B.episode([ber("2026-11-10")], ["2026-12-09"], T, B.DEF), null, "fry after: over");
assert.strictEqual(B.episode([ber("2026-11-10")], ["2026-11-10"], T, B.DEF), null, "young the same day count as after it");
assert.ok(B.episode([ber("2026-12-10")], ["2026-12-01"], T, B.DEF), "young before it: a new spell");
assert.ok(B.episode([ber("2026-11-08")], [], "2026-12-20", B.DEF), "42 days: still shown (was due)");
assert.strictEqual(B.episode([ber("2026-11-07")], [], "2026-12-20", B.DEF), null, "43 days, nothing since: over");
// a new spell when one is logged more than the longest window after the spell began
ep = B.episode([ber("2026-10-01"), ber("2026-10-20"), ber("2026-11-08")], [], "2026-11-10", B.DEF);
assert.strictEqual(ep.since, "2026-11-08", "Nov 8 is 38 days after Oct 1: a new spell");
assert.strictEqual(B.episode([ber("2026-10-01"), ber("2026-11-04")], [], "2026-11-10", B.DEF).since, "2026-10-01", "34 days: the same spell");
// future and bad dates are left out; no berried: null
assert.strictEqual(B.episode([ber("2026-12-25")], [], T, B.DEF), null, "a date ahead is not yet");
assert.strictEqual(B.episode([ber("2026-02-30"), ber("")], [], T, B.DEF), null);
assert.strictEqual(B.episode([], [], T, B.DEF), null);
// no window (not shrimp): just since
ep = B.episode([ber("2026-12-10")], [], T, null);
assert.deepStrictEqual(ep, { since: "2026-12-10", last: "2026-12-10", count: null });
assert.strictEqual(B.epText(ep, T), "Berried Since Dec 10");
// a hatch next year far away carries its year; a near one doesn't
assert.strictEqual(B.day("2027-01-09", T), "Jan 9");
assert.strictEqual(B.day("2025-11-01", T), "Nov 1, 2025");
assert.strictEqual(B.day("2026-02-30", T), "");

// the guide's figure: a species with brood (and broodTyp), else none
assert.deepStrictEqual(B.broodOf({ brood: [24, 30], broodTyp: 28 }), G);
assert.deepStrictEqual(B.broodOf({ brood: [20, 30] }), { min: 20, max: 30, typ: 25, guide: true }, "typical: the middle");
assert.deepStrictEqual(B.broodOf({ brood: [20, 30], broodTyp: 40 }), { min: 20, max: 30, typ: 25, guide: true }, "a typical outside the range is ignored");
for (const bad of [null, {}, { brood: [30, 20] }, { brood: [0, 10] }, { brood: ["x", 3] }, { brood: [21] }]) assert.strictEqual(B.broodOf(bad), null, JSON.stringify(bad));
// kinds and windows, from the linked species first, then the name and the tank
const S = window.SpeciesData;
const cherry = S.byId("neocaridina-shrimp");
assert.strictEqual(B.kindOf({ name: "Reds", species: "neocaridina-shrimp" }, { group: "Fish" }, cherry), "shrimp");
assert.strictEqual(B.kindOf({ name: "Cherry Shrimp" }, { group: "Fish" }, null), "shrimp");
assert.strictEqual(B.kindOf({ name: "Blue Velvet" }, { group: "Shrimp" }, null), "shrimp");
assert.strictEqual(B.kindOf({ name: "Reds" }, { group: "Shrimp" }, null), "shrimp", "a shrimp tank's rows are shrimp");
assert.strictEqual(B.kindOf({ name: "Nerite Snail" }, { group: "Shrimp" }, null), "snail");
assert.strictEqual(B.kindOf({ name: "Ramshorns" }, { group: "Shrimp" }, null), "snail");
assert.strictEqual(B.kindOf({ name: "Otocinclus" }, { group: "Shrimp" }, null), "other", "not shrimp, though in a shrimp tank");
assert.strictEqual(B.kindOf({ name: "Guppies" }, { group: "Fish" }, null), "fish");
assert.strictEqual(B.kindOf({ name: "Blue Crayfish" }, { group: "Invert" }, null), "invert");
assert.deepStrictEqual(B.windowOf({ name: "Cherry Shrimp" }, { group: "Shrimp" }, cherry), cherry.brood ? B.broodOf(cherry) : B.DEF, "cherry shrimp: the guide's when it has one, else the default");
assert.strictEqual(B.windowOf({ name: "Guppies" }, { group: "Fish" }, null), null, "fish: no egg window");
assert.deepStrictEqual(B.windowOf({ name: "Reds" }, { group: "Shrimp" }, { g: "Shrimp", brood: [25, 32] }), { min: 25, max: 32, typ: 29, guide: true });

// this month's growth: the number at the end of last month, now, born this month
const f = { now: 43, points: [{ date: "2026-11-01", n: 10, type: "added", count: 10 }, { date: "2026-11-20", n: 25, type: "count", count: 25 }, { date: "2026-12-05", n: 55, type: "birth", count: 30 }, { date: "2026-12-10", n: 43, type: "loss", count: 12, move: "out", fry: true }] };
assert.deepStrictEqual(B.growth(f, T), { start: 25, now: 43, change: 18, born: 30 });
assert.deepStrictEqual(B.growth({ now: 12, points: [{ date: "2026-12-10", n: 12, type: "added", count: 12 }] }, T), { start: 0, now: 12, change: 12, born: 0 }, "a row made this month starts at 0");
assert.strictEqual(B.nOn(f.points, "2026-11-19"), 10); assert.strictEqual(B.nOn(f.points, "2026-10-01"), 0);
// January: the start is December's last number
assert.deepStrictEqual(B.growth({ now: 60, points: [{ date: "2026-12-31", n: 50, type: "count", count: 50 }, { date: "2027-01-03", n: 60, type: "birth", count: 10 }] }, "2027-01-05"), { start: 50, now: 60, change: 10, born: 10 });
console.log("test1420 ok: hatch windows, berried spells, kinds, growth");
