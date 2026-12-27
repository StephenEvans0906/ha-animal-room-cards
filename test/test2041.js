// Away Dates, the pure rules (test2041; app/www/away.js): a stored trip is cleaned (bad dates, Back before Leave → none;
// notes cut to 140); trips() reads them from the tanks' records, one per id, with the tanks it is on and room when any
// copy says so; a room trip counts for every tank, a chosen-tanks trip only for its tanks; lateDays() leaves the trip's
// days out (0 on a trip day: never Late while away); nextTrip / backFrom (Welcome Back for 3 days after, until seen);
// check() refuses with Title Case toasts; listFor() replaces a trip by id and drops ones over a year old.
const assert = require("assert");
const path = require("path");
global.window = global;
require(path.join(__dirname, "../app/www/away.js"));
const A = window.ARC.AWAY;

assert.strictEqual(A.clean({ id: "a", from: "2026-12-10", to: "2026-12-09" }), null, "Back before Leave");
assert.strictEqual(A.clean({ id: "a", from: "2026-02-30", to: "2026-03-02" }), null, "no such date");
assert.strictEqual(A.clean({ from: "2026-12-01", to: "2026-12-02" }), null, "no id");
assert.deepStrictEqual(A.clean({ id: 5, from: "2026-12-01", to: "2026-12-02", note: `  ${"x".repeat(200)} `, room: "yes", zz: 1 }), { id: "5", from: "2026-12-01", to: "2026-12-02", note: "x".repeat(140) }, "cleaned: id a string, note cut, room only when true");

const J = (o) => ({ description: JSON.stringify(o) });
const recs = [
  J({ id: "a", away: [{ id: "r1", from: "2026-12-15", to: "2026-12-22", room: true, note: "Beach" }, { id: "t1", from: "2027-01-10", to: "2027-01-12" }] }),
  J({ id: "b", away: [{ id: "r1", from: "2026-12-15", to: "2026-12-22", room: true, note: "Beach" }, "junk", null] }),
  J({ id: "c" }), { description: "not json" }, J({ id: "d", away: "x" }),
];
const all = A.trips(recs);
assert.deepStrictEqual(all.map((x) => [x.id, x.tanks, !!x.room]), [["r1", ["a", "b"], true], ["t1", ["a"], false]]);
assert.deepStrictEqual(A.forTank(all, "c").map((x) => x.id), ["r1"], "a room trip counts for a tank without the record too");
assert.deepStrictEqual(A.forTank(all, "a").map((x) => x.id), ["r1", "t1"]);
assert.deepStrictEqual(A.forTank(all, "b").map((x) => x.id), ["r1"], "a chosen-tanks trip only for its tanks");
// Back is the first day home (test2550): Leave Dec 15, Back Dec 22 = away Dec 15-21
assert.strictEqual(A.onDay(all, "2026-12-15").id, "r1"); assert.strictEqual(A.onDay(all, "2026-12-21").id, "r1", "the day before Back is away");
assert.strictEqual(A.onDay(all, "2026-12-22"), null, "the Back day is home");
assert.deepStrictEqual(A.ranges(all), [["2026-12-15", "2026-12-21"], ["2027-01-10", "2027-01-11"]]);

// late days without the trip
const rs = [["2026-12-15", "2026-12-22"]];
assert.strictEqual(A.lateDays("2026-12-10", "2026-12-14", rs), 4, "before the trip: as usual");
assert.strictEqual(A.lateDays("2026-12-10", "2026-12-18", rs), 0, "on a trip day: never late");
assert.strictEqual(A.lateDays("2026-12-16", "2026-12-23", rs), 0, "came due on the trip: due the day back");
assert.strictEqual(A.lateDays("2026-12-16", "2026-12-25", rs), 2);
assert.strictEqual(A.lateDays("2026-12-10", "2026-12-25", rs), 7, "5 days before + 2 after");
assert.strictEqual(A.lateDays("2026-12-26", "2026-12-25", rs), 0, "not due yet");
assert.strictEqual(A.lateDays("2026-12-10", "2026-12-14", []), 4, "no trips");
assert.strictEqual(A.awayIn([["2026-12-01", "2026-12-05"], ["2026-12-04", "2026-12-06"]], "2026-12-01", "2026-12-31"), 6, "overlapping trips count once");

// the next trip, Welcome Back
assert.strictEqual(A.nextTrip(all, "2026-12-10").id, "r1"); assert.strictEqual(A.nextTrip(all, "2026-12-20").id, "r1", "the one on now");
assert.strictEqual(A.nextTrip(all, "2026-12-22").id, "t1", "back home: the next one"); assert.strictEqual(A.nextTrip(all, "2027-02-01"), null);
assert.strictEqual(A.backFrom(all, "2026-12-22", []).id, "r1", "the Back day");
assert.strictEqual(A.backFrom(all, "2026-12-24", []).id, "r1", "3 days from the Back day");
assert.strictEqual(A.backFrom(all, "2026-12-25", []), null, "then not");
assert.strictEqual(A.backFrom(all, "2026-12-22", ["r1"]), null, "seen");
assert.strictEqual(A.backFrom(all, "2026-12-21", []), null, "not while away");

// checks
const d = "2026-12-20";
const SMALL = /\s(The|To|Is|And|Or|Of|A|An|In|On|For|With|Are|Before|They|Them|Up)\s/;
const toast = (r) => { assert.strictEqual(r.ok, false); assert.ok(/^⚠️ Not Saved: [A-Z]/.test(r.error), r.error); assert.ok(!/[.?!]$/.test(r.error), "a headline"); return r.error; };
assert.strictEqual(toast(A.check("", "2026-12-24", "", d)), "⚠️ Not Saved: Pick Both Dates");
assert.strictEqual(toast(A.check("2026-12-24", "2026-12-21", "", d)), "⚠️ Not Saved: The Back Date Is Before The Leave Date");
assert.strictEqual(toast(A.check("2026-12-24", "2027-06-01", "", d)), "⚠️ Not Saved: A Trip Can Be Up To 120 Days");
toast(A.check("2025-01-01", "2025-01-05", "", d));
assert.deepStrictEqual(A.check("2026-12-10", "2026-12-12", " Mom's ", d), { ok: true, from: "2026-12-10", to: "2026-12-12", note: "Mom's" }, "a past trip is fine (it fixes the rhythm)");
assert.ok(A.check("2026-12-21", "2026-12-21", "", d).ok, "a one-day trip");

// listFor
const old = [{ id: "x", from: "2025-01-01", to: "2025-01-05" }, { id: "r1", from: "2026-12-15", to: "2026-12-22" }, { id: "k", from: "2026-11-01", to: "2026-11-02", zz: 1 }];
assert.deepStrictEqual(A.listFor(old, "r1", { id: "r1", from: "2026-12-16", to: "2026-12-22" }, true, d).map((x) => x.id), ["r1", "k"], "replaced by id, in its place (R8: an Edit Trip never reorders); over a year old dropped; others kept as they are");
assert.deepStrictEqual(A.listFor(old, "r1", null, false, d).map((x) => x.id), ["k"]);
assert.deepStrictEqual(A.listFor(old, "n", { id: "n", from: "2026-12-30", to: "2027-01-02" }, false, d).map((x) => x.id), ["r1", "k"], "not covered: not added");
assert.strictEqual(A.listFor(old, "k", null, false, d).find((x) => x.id === "r1").from, "2026-12-15");
assert.deepStrictEqual(A.listFor(old, "k", null, false, d)[1] || null, null);
console.log("test2041 ok");
