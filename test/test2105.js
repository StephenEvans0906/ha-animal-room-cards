// Corkbark Away Dates, the pure part (rmodel.js awayOf and build): the Pet Sitter Sheet's saved dates. On the trip
// (Leave up to the Back day) scheduled feeds and care that are due rest with the sitter: no Today rows, nothing due or
// late, the animal reads "With The Sitter". From the Back day what came due on the trip counts from that day (due on
// it, late only after it) and is listed for Welcome Back; what was late before leaving stays late. I'm Not Away
// (settings.away.off = "from|to") turns it off for those dates only; Welcome Back put away is settings.away.seen.
const assert = require("assert");
const M = require("../apps/reptile/www/rmodel.js");
const animal = (uid, name, d) => ({ uid, summary: name, description: JSON.stringify({ id: uid, group: "snake", ...d }) });
const feed = (uid, aid, date) => ({ uid, summary: "x", description: JSON.stringify({ id: uid, type: "feed", animalId: aid, date, sortKey: Date.parse(date) }) });
// Rex: fed Dec 1 every 7 → due Dec 8 (before the trip, late). Bo: fed Dec 5 every 7 → due Dec 12 (on the trip).
// Frog: misting every 2, set Dec 9 → due Dec 11 (on the trip).
const lists = { animals: [animal("rex", "Rex", { feedDays: 7 }), animal("bo", "Bo", { feedDays: 7 }), animal("fr", "Frog", { group: "amphibian", feedMode: "none", care: { mist: 2 }, careSet: { mist: "2026-12-09" } })],
  log: [feed("f1", "rex", "2026-12-01"), feed("f2", "bo", "2026-12-05")] };
const sitter = { from: "2026-12-10", to: "2026-12-17" };
const b = (today, away) => M.build(lists, { today, settings: { sitter, away } });
// 1. awayOf: dates needed, Back after Leave, at most 90 days
assert.strictEqual(M.awayOf({}, "2026-12-12"), null);
// a one-day trip (Leave = Back) counts: away that day, home the next (D3 #10)
assert.ok(M.awayOf({ sitter: { from: "2026-12-10", to: "2026-12-10" } }, "2026-12-10").now);
assert.ok(M.awayOf({ sitter: { from: "2026-12-10", to: "2026-12-10" } }, "2026-12-11").back);
assert.strictEqual(M.awayOf({ sitter: { from: "2026-12-10", to: "2026-12-09" } }, "2026-12-10"), null);
assert.strictEqual(M.awayOf({ sitter: { from: "2026-12-10", to: "bad" } }, "2026-12-10"), null);
assert.strictEqual(M.awayOf({ sitter: { from: "2026-01-01", to: "2026-12-10" } }, "2026-06-10"), null);
const aw = M.awayOf({ sitter }, "2026-12-12");
assert.ok(aw.inTrip && aw.now && !aw.back && aw.key === "2026-12-10|2026-12-17");
// 2. before the trip: nothing changes
let m = b("2026-12-09");
assert.ok(!m.away.inTrip && !m.away.back); assert.strictEqual(m.byId.rex.status, "late");
// 3. on the trip: no feed or care rows, nothing counted due, "With The Sitter"
m = b("2026-12-13");
assert.ok(m.away.now);
assert.ok(!m.todayRows.some((r) => r.kind === "feed" || r.kind === "care"), m.todayRows.map((r) => r.text).join(" | "));
assert.strictEqual(m.dueCount, 0);
assert.strictEqual(m.byId.bo.statusText, "With The Sitter (Back Dec 17)"); assert.strictEqual(m.byId.bo.status, "ok");
assert.strictEqual(m.byId.bo.due, "2026-12-12", "the due date itself is kept (the sitter sheet reads it)");
assert.ok(m.byId.fr.careDue[0].away && !m.byId.fr.careDue[0].isDue);
assert.ok(!m.upcoming.some((a) => a.id === "bo"), "not under Coming Up either");
assert.ok(M.widgetData(m).header === "Nothing Due Today");
// 4. I'm Not Away for these dates: everything as usual
m = b("2026-12-13", { off: "2026-12-10|2026-12-17" });
assert.ok(m.away.off && !m.away.now); assert.strictEqual(m.byId.bo.status, "late");
assert.ok(m.todayRows.some((r) => r.kind === "care"));
// an old "off" for other dates doesn't count
assert.ok(b("2026-12-13", { off: "2026-11-01|2026-11-05" }).away.now);
// 5. the Back day: on-trip dues are due today, not late; Rex (late before leaving) stays late
m = b("2026-12-17");
assert.ok(m.away.back && m.away.sinceBack === 0);
assert.strictEqual(m.byId.bo.status, "due"); assert.strictEqual(m.byId.bo.statusText, "Feed Due Today");
assert.strictEqual(m.byId.fr.careDue[0].late, 0); assert.strictEqual(m.byId.fr.careDue[0].due, "2026-12-17");
assert.strictEqual(m.todayRows.find((r) => r.a && r.a.id === "fr").text, "Misting Due Today");
assert.strictEqual(m.byId.rex.status, "late");
assert.deepStrictEqual(m.away.shifted.map((x) => `${x.a.name}: ${x.what}`).sort(), ["Bo: Feeding", "Frog: Misting"]);
// 6. two days after: late by 2 days from the Back day, not from Dec 12
m = b("2026-12-19");
const bo = m.todayRows.find((r) => r.kind === "feed" && r.a.id === "bo");
assert.strictEqual(bo.late, 2); assert.strictEqual(m.byId.bo.statusText, "Feed Overdue Since Dec 17");
assert.strictEqual(m.todayRows.find((r) => r.a && r.a.id === "fr").text, "Misting: 2 Days Late");
// 7. a feed logged after coming back: the schedule goes on from it as always
lists.log.push(feed("f3", "bo", "2026-12-17"));
m = b("2026-12-19"); assert.strictEqual(m.byId.bo.status, "ok"); assert.strictEqual(m.byId.bo.due, "2026-12-24");
// 8. seen: Welcome Back put away for these dates
assert.ok(b("2026-12-18", { seen: "2026-12-10|2026-12-17" }).away.seen);
// 9. old settings without sitter or away: no away at all
assert.strictEqual(M.build(lists, { today: "2026-12-13", settings: {} }).away, null);
console.log("test2105 ok");
