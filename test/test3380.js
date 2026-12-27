// test3380 (R8 blockers 1 and finding 5, 16): reptilelogic.js (the copy of reptile_update / reptile_log) takes a gear piece
// with no schedule (every 0 or blank, as both apps store it) and Lights On / Off (tgt.dayStart / dayEnd, whole hours 0-23,
// the Reptiles card writes them), and refuses the junk R8 found: text longer than its box, a stage / type / gear kind / bulb
// kind or type the apps don't have, a new gear name already in the list, a fifth bulb, unknown dusting / fecal / brumation
// values, a move or dose with nothing in it, a pair with no mate. A row saved before in an old shape still saves.
const assert = require("assert");
const L = require("../app/www/reptilelogic.js");
const J = JSON.stringify;
const NOW = Date.parse("2026-12-21T19:00:00Z");
const rex = { id: "rex", name: "Rex", species: "Ball Python", feedDays: 7, stage: "Sub Adult Ish", group: "bogus-old", notes: "x".repeat(3000), gear: [{ name: "Thermostat", kind: "heat", every: 180, last: "2026-06-01", note: "Herpstat" }, { name: "Odd", kind: "weird" }], tgt: { tDay: [80, 86], dayStart: 7, dayEnd: 19 } };
const lists = () => ({ "todo.reptiles": [{ uid: "u-rex", summary: "Rex", description: J(rex) }], "todo.reptile_freezer": [], "todo.reptile_log": [] });
const up = (changes) => L.update(lists(), { animal: "Rex", changes }, NOW);
const lg = (x) => L.log(lists(), x, NOW);
const okp = (p, m) => { assert.ok(p.result.ok, `${m}: ${J(p.result)}`); return JSON.parse((p.updates[0] || p.adds[0]).description); };
const refused = (p, re) => { assert.ok(!p.result.ok, `should refuse: ${J(p.result)}`); if (re) assert.ok(re.test(p.result.error), p.result.error); };
// blocker 1: no schedule
for (const every of [0, "0", "", null]) {
  const g = okp(up({ gear: [...rex.gear, { name: "Cork Hide", every, last: "2026-12-20" }] }), `every ${J(every)}`).gear;
  assert.strictEqual(g[2].name, "Cork Hide");
}
refused(up({ gear: [{ name: "Cork Hide", every: -1 }] }), /Cork Hide Every Can't Be Negative/);
refused(up({ gear: [{ name: "Cork Hide", every: 4000 }] }), /Cork Hide Every Must Be 0 \(No Schedule\) To 3,650/);
// finding 5: Lights On / Off
assert.deepStrictEqual(okp(up({ tgt: { dayStart: 8, dayEnd: 20 } }), "lights").tgt, { tDay: [80, 86], dayStart: 8, dayEnd: 20 });
assert.strictEqual(okp(up({ tgt: { dayStart: "6" } }), "lights text").tgt.dayStart, 6);
okp(up({ tgt: { tDay: [80, 88], dayStart: 7, dayEnd: 19 } }), "stored lights left alone");
refused(up({ tgt: { dayStart: 24 } }), /Lights On Must Be An Hour From 0 To 23/);
refused(up({ tgt: { dayEnd: 7.5 } }), /Lights Off Must Be An Hour/);
refused(up({ tgt: { foo: 1 } }), /Unknown Target foo: Use .*dayStart Or dayEnd/);
// finding 16: text, values, rows
refused(up({ name: "R".repeat(61) }), /Name Can Be Up To 60 Characters/);
refused(up({ species: "<b>x</b>".repeat(20) }), /Species Can Be Up To 80/);
refused(up({ notes: "y".repeat(2001) }), /Notes Can Be Up To 2,000/);
okp(up({ notes: rex.notes }), "stored notes as they were");
okp(up({ name: "Rex", morph: "Pastel" }), "short text");
refused(up({ stage: "<b>x</b>" }), /Life Stage Must Be baby, juv Or adult/);
assert.strictEqual(okp(up({ stage: "Juvenile" }), "stage").stage, "juv");
assert.strictEqual(okp(up({ stage: "adult" }), "stage key").stage, "adult");
refused(up({ group: "bogus" }), /Type Must Be snake/);
okp(up({ group: "lizard" }), "group");
refused(up({ gear: [...rex.gear, { name: "Mister", kind: "bogus" }] }), /Mister Kind Must Be uvb, heat Or other/);
okp(up({ gear: [{ ...rex.gear[0], name: "Thermostat 2" }, rex.gear[1]] }), "rename keeps the other row's old kind");
refused(up({ gear: [...rex.gear, { name: "thermostat" }] }), /thermostat Is Already In The Gear List/);
refused(up({ gear: [...rex.gear, { name: "G".repeat(61) }] }), /Up To 60 Characters/);
refused(up({ bulbs: [{ kind: "bogus", installed: "2026-12-01" }] }), /Bulb Kind Must Be uvb Or heat/);
refused(up({ bulbs: [{ kind: "uvb", type: "zzz", installed: "2026-12-01" }] }), /Bulb Type Must Be t5, t8, compact Or mvb/);
refused(up({ bulbs: Array.from({ length: 5 }, (_, i) => ({ id: `b${i}`, kind: "heat" })) }), /Bulbs: Up To 4 Per Animal/);
okp(up({ bulbs: Array.from({ length: 4 }, (_, i) => ({ id: `b${i}`, kind: "uvb", type: "t5", installed: "2026-12-01", months: 12 })) }), "4 bulbs");
// reptile_log
refused(lg({ type: "feed", animal: "Rex", extra: { dust: "bogus" } }), /Dusting Must Be plain, cal, d3 Or multi/);
okp(lg({ type: "feed", animal: "Rex", extra: { dust: "d3", dusted: true } }), "dust");
refused(lg({ type: "vet", animal: "Rex", extra: { fecal: "bogus" } }), /Fecal Must Be neg, pos Or pending/);
refused(lg({ type: "brum", animal: "Rex", what: "Started", extra: { phase: "bogus" } }), /Brumation Must Be start Or end/);
okp(lg({ type: "brum", animal: "Rex", what: "Started", extra: { phase: "start" } }), "brum");
refused(lg({ type: "move", animal: "Rex" }), /Moved: Give The New Enclosure/);
refused(lg({ type: "dose", animal: "Rex", what: "  " }), /Dose Given: Give The Medicine/);
okp(lg({ type: "move", animal: "Rex", what: "Rack 2" }), "move");
refused(lg({ type: "lock", animal: "Rex" }), /Lock: Give Who With/);
{ const l2 = lists(); l2["todo.reptiles"].push({ uid: "u-luna", summary: "Luna", description: J({ id: "luna", name: "Luna" }) }); okp(L.log(l2, { type: "pair", animal: "Rex", extra: { mateId: "luna" } }, NOW), "pair by id"); } // (R9: the mate must be in the list)
refused(lg({ type: "note", animal: "Rex", note: "n".repeat(50000) }), /Note Can Be Up To 2,000 Characters/);
console.log("test3380 ok");
