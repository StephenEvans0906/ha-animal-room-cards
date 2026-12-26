// Duet campaign 3, Corkbark model rules (D5 #1, #5, #7; D8 #4; D1 #5, #6, #11; D3 #7, #9, #10):
// 1. ids: names with no a–z letters added in the same second each get their own id (they used to merge records)
// 2. a new add carries `added`; a never-fed animal is due one schedule after the add day, not after an old Acquired;
//    a New Arrival Checklist's first feeding day is Today's first due; an older record (no `added`) counts from Acquired
// 3. Your Own Care Items keep their Every in careOwn: a record whose care lost the own key (the previous release's Edit
//    Animal) still schedules it
// 4. Hand Over Records carries careOwn, careSet and the Yearly Checkup
// 5. the guide has incubation ranges for the common bred egg layers, marked About
// 6. Away Dates: Back is the first day home; Leave = Back is a one-day trip; animals left off the sheet stay on Today;
//    gear and UVB bulbs pause on the trip and count from the Back day
const assert = require("assert");
const path = require("path");
const L = require("../app/www/reptilelogic.js");
const M = require("../apps/reptile/www/rmodel.js");
const I = require("../apps/reptile/www/rimport.js");
const NOW = Date.parse("2026-12-24T15:00:00Z");

// 1. ids
const lists = { "todo.reptiles": [], "todo.reptile_log": [], "todo.reptile_freezer": [] };
for (const n of ["Лиза", "Боб", "Кузя", "🐍"]) {
  const p = L.update(lists, { animal: n, add: true, changes: {} }, NOW, { tz: 0 });
  assert.ok(p.result.ok, p.result.error);
  lists["todo.reptiles"].push({ uid: n, summary: n, description: p.adds[0].description });
}
const ids = lists["todo.reptiles"].map((i) => JSON.parse(i.description).id);
assert.strictEqual(new Set(ids).size, 4, "four ids: " + ids.join());
assert.strictEqual(JSON.parse(lists["todo.reptiles"][0].description).added, "2026-12-24", "an add carries the add day");

// 2. first feed
const animal = (uid, d) => ({ uid, summary: uid, description: JSON.stringify({ id: uid, group: "snake", feedDays: 7, ...d }) });
let m = M.build({ animals: [animal("rex", { acquired: "2025-06-01", added: "2026-12-24" }), animal("old", { acquired: "2026-12-01" })], log: [] }, { today: "2026-12-24" });
assert.strictEqual(m.byId.rex.due, "2026-12-31", "from the add day"); assert.strictEqual(m.byId.rex.status, "new");
assert.ok(!m.todayRows.some((r) => r.a && r.a.id === "rex"), "not hundreds of days late on its first day");
assert.strictEqual(m.byId.old.due, "2026-12-08", "an older record counts from Acquired"); assert.strictEqual(m.byId.old.status, "late");
// a past feed logged puts it on its real schedule
m = M.build({ animals: [animal("rex", { acquired: "2025-06-01", added: "2026-12-24" })], log: [{ uid: "f", summary: "x", description: JSON.stringify({ id: "f", type: "feed", animalId: "rex", date: "2026-12-10", sortKey: 1 }) }] }, { today: "2026-12-24" });
assert.strictEqual(m.byId.rex.status, "late");
// the checklist's first feeding: Day 7 for a snake, Day 2 for others
const steps = (g) => M.arrivalSteps({ group: g, feedMode: "schedule" }, null, {});
m = M.build({ animals: [
  animal("bp", { acquired: "2026-12-24", added: "2026-12-24", feedDays: 21, arrival: { on: "2026-12-24", state: "offer", steps: steps("snake"), done: {} } }),
  animal("lg", { group: "lizard", acquired: "2026-12-24", added: "2026-12-24", feedDays: 4, arrival: { on: "2026-12-24", state: "open", steps: steps("lizard"), done: {} } }),
  animal("dm", { acquired: "2026-12-24", added: "2026-12-24", feedDays: 21, arrival: { on: "2026-12-24", state: "dismissed", steps: steps("snake"), done: {} } }),
], log: [] }, { today: "2026-12-26" });
assert.strictEqual(m.byId.bp.due, "2026-12-31"); assert.strictEqual(m.byId.lg.due, "2026-12-26"); assert.strictEqual(m.byId.lg.status, "due");
assert.strictEqual(m.byId.dm.due, "2027-01-14", "a dismissed checklist: the usual schedule");

// 3. own care Every kept in careOwn
assert.deepStrictEqual(M.cleanOwn([{ k: "own_outdoor_time", name: "Outdoor Time", every: 3 }]), [{ k: "own_outdoor_time", name: "Outdoor Time", every: 3 }]);
m = M.build({ animals: [animal("k", { care: { mist: 1 }, careOwn: [{ k: "own_outdoor_time", name: "Outdoor Time", every: 3 }], careSet: { own_outdoor_time: "2026-12-20" } })], log: [] }, { today: "2026-12-24" });
const ot = m.byId.k.careDue.find((c) => c.k === "own_outdoor_time");
assert.ok(ot && ot.every === 3 && ot.due === "2026-12-23", JSON.stringify(m.byId.k.careDue));

// 4. hand-over
const it = (uid, d) => ({ uid, summary: d.name || uid, description: JSON.stringify(d) });
const file = I.makeHandover(it("k", { id: "k", name: "Kyle", species: "Leopard Gecko", care: { mist: 1, own_outdoor_time: 3 }, careOwn: [{ k: "own_outdoor_time", name: "Outdoor Time", every: 3 }], careSet: { own_outdoor_time: "2026-12-20" }, checkup: 12 }), [], { appName: "Corkbark", made: "2026-12-20T10:00:00.000Z" });
const h = I.readHandover(file);
assert.deepStrictEqual(h.animal.careOwn, [{ k: "own_outdoor_time", name: "Outdoor Time", every: 3 }]);
assert.strictEqual(h.animal.checkup, 12); assert.strictEqual(h.animal.care.own_outdoor_time, 3);

// 5. incubation data
global.window = undefined;
require(path.join(__dirname, "../apps/reptile/www/rguide-data.js"));
const G = require(path.join(__dirname, "../apps/reptile/www/rguide.js"));
const B = require("../apps/reptile/www/rbreed.js");
const g = G.byId ? G : global.ReptileGuide || (typeof self !== "undefined" && self.ReptileGuide);
for (const id of ["ball-python", "leopard-gecko", "corn-snake", "crested-gecko", "bearded-dragon"]) {
  const e = g.byId(id); assert.ok(e && e.inc && e.unc.includes("inc"), id);
  const inc = B.incOf ? B.incOf(e) : null; if (inc) assert.ok(inc.about, id + " says About");
}

// 6. away
const sitter = (from, to, skip) => ({ sitter: { from, to, skip: skip || [] } });
let aw = M.awayOf(sitter("2026-12-10", "2026-12-17"), "2026-12-16");
assert.ok(aw.now && aw.home === "2026-12-17" && aw.last === "2026-12-16");
assert.ok(M.awayOf(sitter("2026-12-10", "2026-12-17"), "2026-12-17").back, "the Back day is home");
aw = M.awayOf(sitter("2026-12-10", "2026-12-10"), "2026-12-10"); assert.ok(aw.now, "a one-day trip");
assert.ok(M.awayOf(sitter("2026-12-10", "2026-12-10"), "2026-12-11").back);
const zoo = { animals: [
  animal("rex", { acquired: "2026-11-01", gear: [{ name: "Water Bowl", every: 30, last: "2026-11-15" }], bulbs: [{ id: "b1", kind: "uvb", type: "t5", installed: "2025-12-12" }] }),
  animal("bo", { acquired: "2026-11-01" }),
], log: [] };
const on = M.build(zoo, { today: "2026-12-14", settings: sitter("2026-12-10", "2026-12-20", ["bo"]) });
assert.ok(!on.todayRows.some((r) => r.a && r.a.id === "rex" && ["gear", "bulb", "feed"].includes(r.kind)), on.todayRows.map((r) => r.text).join(" | "));
assert.ok(on.byId.rex.away && !on.byId.bo.away, "Bo, left off the sheet, isn't with the sitter");
assert.ok(on.todayRows.some((r) => r.a && r.a.id === "bo" && r.kind === "feed"), "Bo stays on Today");
const back = M.build(zoo, { today: "2026-12-22", settings: sitter("2026-12-10", "2026-12-20", ["bo"]) });
const gr = back.todayRows.find((r) => r.kind === "gear"), br = back.todayRows.find((r) => r.kind === "bulb");
assert.strictEqual(gr.late, 2, "gear counts from the Back day"); assert.strictEqual(gr.text, "Water Bowl: Replace (2 Days Late)");
assert.strictEqual(br.late, 2); assert.ok(/Replace By Dec 20, 2 Days Ago/.test(br.text), br.text);
assert.ok(back.away.shifted.some((x) => x.what === "Water Bowl") && back.away.shifted.some((x) => /Bulb/.test(x.what)));
console.log("test2650 ok");
