// Room Equipment and the owner's Home Assistant sync (test2081): a piece is a todo.fish_supplies record (kind "gear"), so the
// sync carries it like any supply: made on the phone it goes to Home Assistant with every field, an edit on one side (a
// newer ✓ Replaced) wins on the other, and a delete marker removes it on both. An older app reads it as a supply named for
// the piece and keeps its fields when it edits it (fields it doesn't know are kept).
const assert = require("assert");
const S = require("../app/www/sync.js");
const J = JSON.stringify, P = JSON.parse;
const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
const gear = { id: "rg-1", kind: "gear", gk: "rodi", every: 6, everyU: "mo", gal: 200, last: "2026-06-20", added: "2026-06-01", warranty: "2027-06-01", done: [{ date: "2026-06-20", act: "Replaced", gal: 180 }], updated: 1000, v: 1 };
// made on the phone: goes to Home Assistant whole
let p = S.planSync({ phone: { ...empty(), supplies: [{ uid: "p1", summary: "RO/DI Cartridges", status: "needs_action", description: J(gear) }] }, ha: empty(), base: null });
const add = p.haOps.find((o) => o.list === "supplies");
assert.ok(add && add.op === "add", J(p.haOps));
assert.deepStrictEqual(P(add.description), gear, "every field goes across");
// both had it; the phone logged ✓ Replaced later: the phone's copy wins on Home Assistant
const base = S.baseOf({ ...empty(), supplies: [{ uid: "p1", summary: "RO/DI Cartridges", status: "needs_action", description: J(gear) }] });
const done = { ...gear, last: "2026-12-20", done: [{ date: "2026-12-20", act: "Replaced", gal: 205 }, ...gear.done], updated: 2000 };
p = S.planSync({ phone: { ...empty(), supplies: [{ uid: "p1", summary: "RO/DI Cartridges", status: "needs_action", description: J(done) }] }, ha: { ...empty(), supplies: [{ uid: "h1", summary: "RO/DI Cartridges", status: "needs_action", description: J(gear) }] }, base });
const up = p.haOps.find((o) => o.list === "supplies");
assert.ok(up && up.op === "update" && P(up.description).last === "2026-12-20", J(p.haOps));
// a deletion marker made on Home Assistant removes it on the phone
p = S.planSync({ phone: { ...empty(), supplies: [{ uid: "p1", summary: "RO/DI Cartridges", status: "needs_action", description: J(gear) }] }, ha: { ...empty(), deleted: [{ uid: "d1", summary: "rg-1", status: "needs_action", description: J({ id: "rg-1", list: "supplies", deleted: 3000, summary: "RO/DI Cartridges", v: 1 }) }] }, base });
assert.ok(p.phoneOps.some((o) => o.list === "supplies" && o.op === "remove"), J(p.phoneOps));
console.log("test2081 ok: Room Equipment through the sync");
