// Corkbark Maintenance Days in the model (rmodel.js build): feeds (they replace the Feeding Day round-up; After Payday
// wins and isn't moved; a refusal's short retry stays exact), care, gear and UVB bulbs move; Keep Exact Date opts an
// animal out; brumation, medication courses and quarantine never move; Late counts from the moved date; trips apply
// after the snap; Today, the widget and the next days' models agree.
const assert = require("assert");
const M = require("../apps/reptile/www/rmodel.js");
const animal = (uid, name, d) => ({ uid, summary: name, description: JSON.stringify({ id: uid, group: "snake", feedMode: "schedule", ...d }) });
const log = (uid, aid, type, date, x) => ({ uid, summary: "x", description: JSON.stringify({ id: uid, type, animalId: aid, date, sortKey: Date.parse(date), ...x }) });
const lists = {
  animals: [
    animal("rex", "Rex", { feedDays: 10, care: { substrate: 30 }, careSet: { substrate: "2026-12-01" }, gear: [{ name: "Water Bowl", every: 30, last: "2026-12-01" }], bulbs: [{ id: "b1", kind: "uvb", type: "t5", installed: "2026-01-01" }] }),
    animal("ex", "Exact", { feedDays: 10, keepExact: true, care: { substrate: 30 }, careSet: { substrate: "2026-12-01" } }),
    animal("ref", "Picky", { feedDays: 10 }),
    animal("pay", "Payday", { feedDays: 14, sched: "payday" }),
    animal("fr", "Frog", { group: "amphibian", feedDays: 2, care: { mist: 2 }, careSet: { mist: "2026-12-25" }, qSince: "2026-12-01", qDays: 30 }),
    animal("br", "Sleepy", { feedDays: 10 }),
  ],
  log: [log("f1", "rex", "feed", "2026-12-21"), log("f2", "ex", "feed", "2026-12-21"), log("f3", "ref", "feed", "2026-12-10"), log("r1", "ref", "refuse", "2026-12-24"),
    log("f4", "fr", "feed", "2026-12-25"), log("m1", "fr", "med", "2026-12-20", { days: 10, what: "Baytril" }), log("f5", "br", "feed", "2026-11-01"), log("b1", "br", "brum", "2026-12-01", { phase: "start" })],
};
const base = { feedDay: 0, payday: "2026-12-19", payEvery: 14 };
const sat = { ...base, maint: { days: [6], mode: "closest" } }; // Saturdays (Dec 26 2026 is one)
const b = (today, st) => M.build(lists, { today, settings: st });
const off = b("2026-12-26", base), on = b("2026-12-26", sat);
// feeds: raw due Dec 31 (Thu) → Sat Jan 2 (2 ahead vs 5 back); the Sunday Feeding Day is replaced, not added on top
assert.strictEqual(off.byId.rex.due, "2027-01-03", "without: the Feeding Day (Sunday) round-up, as before");
assert.strictEqual(on.byId.rex.due, "2027-01-02"); assert.ok(on.byId.rex.feedMoved);
assert.strictEqual(on.byId.rex.statusText, "Next Feed Jan 2, 2027");
assert.ok(on.maint && !off.maint);
// Keep Exact Date: no Maintenance Days and no Feeding Day either
assert.strictEqual(on.byId.ex.due, "2026-12-31"); assert.ok(!on.byId.ex.feedMoved);
// a refusal's retry (4 days < the 7-day gap) stays exact
assert.strictEqual(on.byId.ref.due, "2026-12-28");
// After Payday wins: the same with or without
assert.strictEqual(on.byId.pay.due, off.byId.pay.due);
// short schedules stay exact (frog fed every 2, misted every 2)
assert.strictEqual(on.byId.fr.due, "2026-12-27"); assert.strictEqual(on.byId.fr.careDue[0].due, "2026-12-27");
// care, gear, UVB bulb move: Dec 31 → Jan 2; the bulb's Replace By Jan 1 2027 (Fri) → Sat Jan 2
assert.strictEqual(off.byId.rex.careDue[0].due, "2026-12-31"); assert.strictEqual(on.byId.rex.careDue[0].due, "2027-01-02"); assert.ok(on.byId.rex.careDue[0].moved);
assert.strictEqual(on.byId.ex.careDue[0].due, "2026-12-31", "Keep Exact Date covers care too");
assert.strictEqual(on.byId.rex.gearList[0].due, "2027-01-02");
assert.strictEqual(off.byId.rex.bulbList[0].replaceBy, "2027-01-01"); assert.strictEqual(on.byId.rex.bulbList[0].replaceBy, "2027-01-02"); assert.ok(on.byId.rex.bulbList[0].moved);
// never moved: quarantine, the medication course, brumation (feeding paused)
assert.deepStrictEqual(on.byId.fr.quarantine, off.byId.fr.quarantine);
assert.deepStrictEqual(on.byId.fr.course, off.byId.fr.course);
assert.strictEqual(on.byId.br.status, "brum");
// Late counts from the moved date: on Dec 31 the raw date is due, the moved one isn't; Jan 2 due; Jan 3 one day late
const d31 = b("2026-12-31", sat);
assert.ok(!d31.todayRows.some((r) => r.a && r.a.id === "rex" && (r.kind === "feed" || r.kind === "care" || r.kind === "gear")), d31.todayRows.map((r) => r.text).join(" | "));
assert.ok(b("2026-12-31", base).todayRows.some((r) => r.a && r.a.id === "rex" && r.kind === "care"));
const j2 = b("2027-01-02", sat), j3 = b("2027-01-03", sat);
assert.strictEqual(j2.byId.rex.status, "due");
assert.ok(j2.todayRows.some((r) => r.a.id === "rex" && r.kind === "care" && r.text === "Substrate Change Due Today"));
assert.ok(j2.todayRows.some((r) => r.kind === "bulb" && r.a.id === "rex" && r.text === "T5 HO UVB: Replace Today"));
assert.strictEqual(j3.byId.rex.status, "late"); assert.strictEqual(j3.todayRows.find((r) => r.kind === "feed" && r.a.id === "rex").late, 1);
// the widget agrees with Today, today and on the days ahead
const w = M.widgetData(on, [d31, j2]);
assert.ok(w.days["2026-12-31"].rows.every((r) => !(r.name === "Rex" && r.state !== "ok")));
assert.ok(w.days["2027-01-02"].rows.some((r) => r.name === "Rex" && r.text === "Feed Due Today"));
assert.strictEqual(w.days["2027-01-02"].header, `${j2.dueCount} Due Today`);
assert.ok(on.upcoming.some((a) => a.id === "rex" && a.due === "2027-01-02"));
// trips: the snap first, then the away rules. Away Jan 1, Back Jan 4: the moved feed (Jan 2) falls on the trip
const trip = { ...sat, sitter: { from: "2027-01-01", to: "2027-01-04" } };
const tj2 = b("2027-01-02", trip);
assert.strictEqual(tj2.byId.rex.status, "ok"); assert.ok(/With The Sitter/.test(tj2.byId.rex.statusText));
const tj4 = b("2027-01-04", trip);
assert.strictEqual(tj4.byId.rex.status, "due"); assert.strictEqual(tj4.byId.rex.awayDue, "2027-01-02");
// without Maintenance Days the raw Dec 31 is before the trip: late before leaving stays late on the Back day
const raw4 = b("2027-01-04", { ...base, feedDay: -1, sitter: trip.sitter }).byId.rex;
assert.strictEqual(raw4.status, "late"); assert.ok(!raw4.awayDue);
// all 7 days on: nothing changes
assert.strictEqual(b("2026-12-26", { ...base, maint: { days: [1, 2, 3, 4, 5, 6, 7], mode: "later" } }).byId.rex.due, off.byId.rex.due);
// fed on the moved day: the next one is worked out from that day (Jan 2 + 10 = Jan 12 Tue → Sat Jan 9), not drifting
const l2 = { ...lists, log: lists.log.concat(log("f9", "rex", "feed", "2027-01-02")) };
assert.strictEqual(M.build(l2, { today: "2027-01-02", settings: sat }).byId.rex.due, "2027-01-09");
console.log("test2931 ok");
