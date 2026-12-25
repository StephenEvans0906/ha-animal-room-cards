// Breeding (test1421): the log rules for it in app/www/fishlogic.js. Spawn and Fry Seen are logged like Berried: the
// animal's name capitalized, their own words in the summary ("Spawn", "Fry Seen"), no fx and no change to any count.
// FishLogic.rowHistory gives a row's number over time by the same replay as the count (Count sets, Added / Birth add,
// Loss / Sale take away, a Move's halves), and follows deletes, backdating and renames. fish_move with fry: true marks
// both halves (the Breeding view's Fry Moved); without it nothing is marked.
const assert = require("assert");
const FL = require("../app/www/fishlogic.js");
const L = { tanks: [], log: [], supplies: [], deleted: [] };
let now = Date.parse("2026-12-01T10:00:00"), u = 0;
const apply = (ops) => { for (const o of ops) { if (o.op === "add") L[o.list].push({ uid: `u${++u}`, summary: o.summary, status: "needs_action", description: o.description }); else if (o.op === "update") { const it = L[o.list].find((x) => x.uid === o.uid); it.description = o.description; if (o.rename) it.summary = o.rename; } else if (o.op === "remove") L[o.list] = L[o.list].filter((x) => x.uid !== o.uid); } };
const run = (svc, a) => { const { result, ops } = FL.SCRIPTS[svc](L, a, { now: (now += 1000) }); if (result.ok) apply(ops); return result; };
const ok = (r) => { assert.ok(r && r.ok, JSON.stringify(r)); return r; };
const tank = (n) => L.tanks.map((x) => JSON.parse(x.description)).find((t) => t.name === n);
const logs = () => L.log.map((x) => JSON.parse(x.description));
const entry = (id) => logs().find((d) => d.id === id);
const hist = (t, row) => FL.rowHistory(tank(t), logs(), row);
const ns = (t, row) => hist(t, row).points.map((p) => `${p.date}:${p.n}`);

ok(run("fish_tank_update", { add: true, tank: "Rack 1", changes: { group: "Shrimp", livestock: [] } }));
ok(run("fish_tank_update", { add: true, tank: "Grow Out", changes: { group: "Shrimp", livestock: [] } }));
ok(run("fish_tank_update", { add: true, tank: "Guppy Tank", changes: { group: "Fish", livestock: [] } }));
ok(run("fish_log", { tank: "Rack 1", type: "added", what: "cherry shrimp", count: 10, date: "2026-11-01" }));
assert.strictEqual(FL.LABEL.spawn, "Spawn"); assert.strictEqual(FL.LABEL.fry, "Fry Seen");

// Spawn, Fry Seen, Berried: names capitalized, their words in the summary, no count change, no fx
const before = JSON.stringify(tank("Rack 1").livestock);
let r = ok(run("fish_log", { tank: "Rack 1", type: "berried", what: "cherry shrimp", count: 2, date: "2026-11-10" }));
assert.strictEqual(r.summary, "2026-11-10 · Rack 1 · Berried · Cherry Shrimp · 2");
r = ok(run("fish_log", { tank: "Guppy Tank", type: "spawn", what: "zebra danios", count: 120, date: "2026-11-12" }));
assert.strictEqual(r.summary, "2026-11-12 · Guppy Tank · Spawn · Zebra Danios · 120");
let d = entry(r.id); assert.strictEqual(d.type, "spawn"); assert.strictEqual(d.what, "Zebra Danios"); assert.strictEqual(d.count, 120); assert.ok(!("fx" in d) && !("row" in d), "no fx or row: changes no count");
r = ok(run("fish_log", { tank: "Rack 1", type: "fry", what: "cherry shrimp", date: "2026-12-04" }));
assert.strictEqual(r.summary, "2026-12-04 · Rack 1 · Fry Seen · Cherry Shrimp", "no count: none in the summary");
d = entry(r.id); assert.ok(!("count" in d) && !("fx" in d));
r = ok(run("fish_log", { tank: "Rack 1", type: "spawn", date: "2026-12-04" })); // with no animal named
assert.strictEqual(r.summary, "2026-12-04 · Rack 1 · Spawn");
assert.strictEqual(JSON.stringify(tank("Rack 1").livestock), before, "no breeding sighting changed the livestock");
assert.ok(!tank("Guppy Tank").livestock.length, "a Spawn makes no row");

// counts over time: Count sets, Birth adds, a fry Move takes away here and adds there, Sale and Loss take away
ok(run("fish_log", { tank: "Rack 1", type: "count", what: "Cherry Shrimp", count: 25, date: "2026-11-20" }));
ok(run("fish_log", { tank: "Rack 1", type: "birth", what: "Cherry Shrimp", count: 30, date: "2026-12-05" }));
const mv = ok(run("fish_move", { from: "Rack 1", to: "Grow Out", what: "Cherry Shrimp", count: 20, date: "2026-12-10", fry: true }));
assert.strictEqual(mv.ids.length, 2);
for (const id of mv.ids) assert.strictEqual(entry(id).fry, true, "both halves marked as fry");
assert.deepStrictEqual(mv.ids.map((id) => entry(id).move), ["out", "in"]);
ok(run("fish_log", { tank: "Rack 1", type: "sale", what: "Cherry Shrimp", count: 5, price: 15, date: "2026-12-12", extra: { cat: "Shrimp" } }));
ok(run("fish_log", { tank: "Rack 1", type: "loss", what: "Cherry Shrimp", count: 2, date: "2026-12-14" }));
assert.deepStrictEqual(ns("Rack 1", "Cherry Shrimp"), ["2026-11-01:10", "2026-11-20:25", "2026-12-05:55", "2026-12-10:35", "2026-12-12:30", "2026-12-14:28"]);
assert.strictEqual(hist("Rack 1", "Cherry Shrimp").now, 28, "now: the row's number");
assert.strictEqual(tank("Rack 1").livestock[0].count, 28, "the same as the count");
assert.deepStrictEqual(ns("Grow Out", "Cherry Shrimp"), ["2026-12-10:20"], "the grow-out tank's row starts at the move");
const out = hist("Rack 1", "Cherry Shrimp").points.find((p) => p.move === "out");
assert.deepStrictEqual({ type: out.type, count: out.count, fry: out.fry }, { type: "loss", count: 20, fry: true });
assert.ok(!hist("Rack 1", "Cherry Shrimp").points.some((p) => ["berried", "fry", "spawn"].includes(p.type)), "sightings aren't count points");
// a Move without fry marks nothing
const mv2 = ok(run("fish_move", { from: "Rack 1", to: "Grow Out", what: "Cherry Shrimp", count: 3, date: "2026-12-15" }));
for (const id of mv2.ids) assert.ok(!("fry" in entry(id)), "an ordinary move isn't fry");
assert.deepStrictEqual(ns("Grow Out", "Cherry Shrimp"), ["2026-12-10:20", "2026-12-15:23"]);

// backdated: a Count logged later but dated earlier sits in its place
ok(run("fish_log", { tank: "Rack 1", type: "count", what: "Cherry Shrimp", count: 40, date: "2026-12-06" }));
assert.deepStrictEqual(ns("Rack 1", "Cherry Shrimp"), ["2026-11-01:10", "2026-11-20:25", "2026-12-05:55", "2026-12-06:40", "2026-12-10:20", "2026-12-12:15", "2026-12-14:13", "2026-12-15:10"]);
assert.strictEqual(tank("Rack 1").livestock[0].count, 10);
// deleted: the Birth taken out, the history follows
const birth = logs().find((x) => x.type === "birth"), bit = L.log.find((x) => JSON.parse(x.description).id === birth.id);
ok(run("fish_log_remove", { id: birth.id, uid: bit.uid }));
assert.ok(!ns("Rack 1", "Cherry Shrimp").includes("2026-12-05:55"), "the deleted Birth is gone from the history");
assert.strictEqual(hist("Rack 1", "Cherry Shrimp").now, tank("Rack 1").livestock[0].count);
// renamed in Edit Tank: the history comes along under the new name
const t1 = tank("Rack 1");
ok(run("fish_tank_update", { tank: t1.id, changes: { livestock: t1.livestock.map((x) => ({ ...x, name: "Bloody Mary", renamedFrom: x.name })) } }));
assert.strictEqual(tank("Rack 1").livestock[0].name, "Bloody Mary");
assert.ok(hist("Rack 1", "Bloody Mary").points.length >= 6, "renamed row keeps its history: " + ns("Rack 1", "Bloody Mary"));
assert.deepStrictEqual(hist("Rack 1", "Cherry Shrimp"), { points: [], now: null }, "no row by the old name");
// odd input
assert.deepStrictEqual(FL.rowHistory(null, null, "x"), { points: [], now: null });
assert.deepStrictEqual(FL.rowHistory(tank("Rack 1"), [], "Bloody Mary").points, [], "no entries: no points");
console.log("test1421 ok: Spawn and Fry Seen logged, counts over time with moves, fry moves marked");
