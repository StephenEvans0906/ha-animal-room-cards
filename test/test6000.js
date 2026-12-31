// Corkbark trust fixes, the pure part (corktrust, sim-corkbark.md #2 #8 #9 #11 #12 #3 #36): a refusal during In Blue keeps
// feeding paused (only a feed or a shed ends it); a refusal on an early offer never pulls the next feed earlier than the
// schedule; a Pre-lay Shed counts as the last shed; an Ovulation / Pre-lay Shed / Gravid sign pauses feeding until the clutch
// (then a week later); a never-fed hatchling waits for its first shed; a dusted feed marks the Calcium job done; a reading
// counts for about a day, has 2 °F / 3% of give, carries a tip and isn't repeated under Needs Doing; Coming Up lists care.
const assert = require("assert");
const M = require("../apps/reptile/www/rmodel.js");
const animal = (uid, d) => ({ uid, summary: uid, description: JSON.stringify({ id: uid, group: "snake", species: "Ball Python", feedDays: 11, acquired: "2026-12-01", added: "2026-12-01", ...d }) });
let k = 0;
const L = (id, type, date, x = {}) => ({ uid: "l" + ++k, summary: type, description: JSON.stringify({ animalId: id, type, date, sortKey: Date.parse(date) + k, ts: k, ...x }) });
const build = (animals, log, today) => { const m = M.build({ animals, log }, { today }); return Object.fromEntries(m.animals.map((a) => [a.id, a])); };
// #2 In Blue survives a refusal; a shed ends it, the feed comes the day after
let A = build([animal("p")], [L("p", "feed", "2027-01-11"), L("p", "blue", "2027-01-17"), L("p", "refuse", "2027-01-18")], "2027-01-20");
assert.strictEqual(A.p.status, "blue"); assert.strictEqual(A.p.statusText, "In Blue, Feeding Paused");
A = build([animal("p")], [L("p", "feed", "2027-01-11"), L("p", "blue", "2027-01-17"), L("p", "refuse", "2027-01-18"), L("p", "shed", "2027-01-22")], "2027-01-23");
assert.strictEqual(A.p.status, "due"); assert.strictEqual(A.p.due, "2027-01-23"); // the day after the shed
A = build([animal("p")], [L("p", "feed", "2027-01-11"), L("p", "blue", "2027-01-17"), L("p", "shed", "2027-01-22"), L("p", "refuse", "2027-01-24")], "2027-01-25");
assert.strictEqual(A.p.due, "2027-01-28", "a refusal after the shed retries in 4 days");
// a feed during blue ends it as before
A = build([animal("p")], [L("p", "blue", "2027-01-17"), L("p", "feed", "2027-01-18")], "2027-01-19");
assert.notStrictEqual(A.p.status, "blue");
// #8 an early refusal: the schedule wins (fed Jan 11 every 11 → Jan 22; refused Jan 16 + 4 = Jan 20)
A = build([animal("q")], [L("q", "feed", "2027-01-11"), L("q", "refuse", "2027-01-16")], "2027-01-17");
assert.strictEqual(A.q.due, "2027-01-22"); assert.strictEqual(A.q.retryFrom, "2027-01-16");
// a refusal on the due day still retries after the retry days
A = build([animal("q")], [L("q", "feed", "2027-01-11"), L("q", "refuse", "2027-01-22")], "2027-01-23");
assert.strictEqual(A.q.due, "2027-01-26");
// #9 a Pre-lay Shed is the last shed
A = build([animal("g", { sex: "Female" })], [L("g", "feed", "2027-01-01"), L("g", "preshed", "2027-01-15")], "2027-01-20");
assert.strictEqual(A.g.lastShed.d.type, "preshed"); assert.strictEqual(A.g.sheds.length, 1);
// #11 gravid: paused, the sign named; after the clutch, feeding a week later; not on Today
assert.strictEqual(A.g.status, "gravid"); assert.strictEqual(A.g.statusText, "Pre-lay Shed 5 Days Ago, Feeding Paused"); assert.strictEqual(A.g.gravid, true);
let m = M.build({ animals: [animal("g", { sex: "Female" })], log: [L("g", "feed", "2026-12-01"), L("g", "ovul", "2027-01-02")] }, { today: "2027-01-20" });
assert.ok(!m.todayRows.some((r) => r.kind === "feed"), "no feed nag while gravid");
A = build([animal("g", { sex: "Female" })], [L("g", "feed", "2027-01-01"), L("g", "preshed", "2027-01-15"), L("g", "clutch", "2027-02-12", { count: 6 })], "2027-02-13");
assert.strictEqual(A.g.due, "2027-02-19", "a week after laying");
// #11 a hatchling: waits for its first shed (no feed nag), then due the day after the shed; 21 days with none: due anyway
A = build([animal("h", { hatched: "2027-03-01", stage: "baby", feedDays: 7 })], [], "2027-03-09");
assert.strictEqual(A.h.status, "firstshed"); assert.strictEqual(A.h.statusText, "Hatched 8 Days Ago · First Feed After Its First Shed");
A = build([animal("h", { hatched: "2027-03-01", stage: "baby", feedDays: 7 })], [L("h", "shed", "2027-03-10")], "2027-03-10");
assert.strictEqual(A.h.due, "2027-03-11"); assert.strictEqual(A.h.status, "ok");
A = build([animal("h", { hatched: "2027-03-01", stage: "baby", feedDays: 7 })], [], "2027-03-23");
assert.strictEqual(A.h.status, "late");
// #3 a dusted feed is the Calcium job done; a plain one isn't
const gk = (log) => build([animal("c", { group: "lizard", species: "Leopard Gecko", care: { dust: 2 }, careSet: { dust: "2027-01-01" } })], log, "2027-01-10").c.careDue.find((x) => x.k === "dust");
assert.strictEqual(gk([L("c", "feed", "2027-01-09", { dust: "cal", dusted: true })]).last, "2027-01-09");
assert.strictEqual(gk([L("c", "feed", "2027-01-09", { dust: "plain", dusted: false })]).last, "");
assert.strictEqual(gk([L("c", "care", "2027-01-08", { care: "dust", what: "Dusted" })]).last, "2027-01-08");
// #12 readings: 79 °F on a 75–78 °F night is fine; 62% on 70–80% is low, with a tip and its date; two days old: gone; never under Needs Doing
const rd = (x, date) => L("r", "reading", date, x);
const R = (log, today = "2027-01-06") => M.build({ animals: [animal("r", { tgt: { tNight: [75, 78], rhDay: [70, 80] } })], log }, { today });
assert.deepStrictEqual(R([rd({ tempF: 79, night: true }, "2027-01-06")]).animals[0].alerts, []);
m = R([rd({ rh: 62 }, "2027-01-06")]);
const al = m.animals[0].alerts.find((x) => x.k === "rh");
assert.strictEqual(al.text, "Humidity Low: 62% (Day Target 70–80%)"); assert.strictEqual(al.date, "2027-01-06"); assert.ok(/bigger water bowl/.test(al.tip));
assert.ok(!m.todayRows.some((r) => r.kind === "alert"), "one Out Of Range row only (Today draws it)");
assert.strictEqual(R([rd({ rh: 68 }, "2027-01-06")]).animals[0].alerts.length, 0, "3% of give");
assert.strictEqual(R([rd({ rh: 62 }, "2027-01-04")]).animals[0].alerts.length, 0, "older than a day: gone");
// #36 Coming Up This Week: the next feed and a care item due tomorrow, one entry an animal
m = M.build({ animals: [animal("w", { care: { water: 3 }, careSet: { water: "2027-01-08" } })], log: [L("w", "feed", "2027-01-05")] }, { today: "2027-01-10" });
assert.deepStrictEqual(m.week.map((x) => x.items.map((i) => `${i.what} ${i.due}`)), [["Water Change 2027-01-11", "Feed 2027-01-16"]]);
// #16 tips: a ball python gets its own; a corn-free snake gets the group's; a frog none
assert.ok(/ball pythons/.test(M.tipsFor({ species: "Ball Python", group: "snake" }).refuse));
assert.strictEqual(M.tipsFor({ species: "Ball Python", group: "snake" }).species, true);
assert.strictEqual(M.tipsFor({ species: "Rough Green Snake", group: "snake" }).species, false);
assert.strictEqual(M.tipsFor({ species: "Pacman Frog", group: "amphibian" }), null);
console.log("test6000 ok");
