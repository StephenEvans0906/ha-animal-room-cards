// Fixes from the test campaign (phone logic): tank ids and lookup, unique names, Count of 0, counts stored as
// text, filter cleans, what a log entry changed on its tank (`fx`), fish_log_remove, fish_move, the save
// journal, damaged list files, and what Restore accepts.
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const L = require("../app/www/fishlogic.js");
const FS = require("../app/www/store.js");
const LH = require("../app/www/localhass.js");
const J = JSON.stringify, P = JSON.parse;
const NOW = 1797350400123; // 2026-12-15 in Phoenix
let n = 0;
const item = (d, summary) => ({ uid: `u${++n}`, summary: summary != null ? summary : d.name, status: "needs_action", description: J(d) });
const mk = (tanks, log = []) => ({ tanks: tanks.map((t) => item(t)), log: log.map((e) => item(e, e.summary || "entry")), supplies: [], deleted: [] });
const tankOf = (lists, id) => P(lists.tanks.find((x) => P(x.description).id === id).description);
// apply ops the way the Store does, without storage
const apply = (lists, ops) => {
  const out = { tanks: lists.tanks.slice(), log: lists.log.slice(), supplies: lists.supplies.slice(), deleted: lists.deleted.slice() };
  for (const o of ops) {
    if (o.op === "add") out[o.list].push({ uid: `u${++n}`, summary: o.summary, status: "needs_action", description: o.description });
    else { const i = out[o.list].findIndex((x) => x.uid === o.uid); assert.ok(i >= 0, "op points at a real item"); if (o.op === "remove") out[o.list].splice(i, 1); else out[o.list][i] = { ...out[o.list][i], description: o.description, ...(o.rename != null ? { summary: o.rename } : {}) }; }
  }
  return out;
};
const run = (lists, fn, args, now = NOW) => { const r = fn(lists, args, { now }); return { ...r, lists: r.result.ok ? apply(lists, r.ops) : lists }; };
const entry = (r) => P(r.ops.filter((o) => o.op === "add" && o.list === "log").pop().description);

(async () => {
  // ---- L1: a tank always gets an id, and never one another tank has ----
  {
    let ls = mk([{ id: "guppy-tub", name: "Old Tub" }]);
    const a = run(ls, L.fishTankUpdate, { tank: "水槽", add: true });
    assert.ok(a.result.ok);
    const id1 = P(a.ops[0].description).id;
    assert.strictEqual(id1, `tank-${NOW.toString(36)}`, "a name with no a-z0-9 gets tank-<time>");
    const b = run(a.lists, L.fishTankUpdate, { tank: "🐟🐟", add: true });
    assert.strictEqual(P(b.ops[0].description).id, `${id1}-2`, "same moment, second such tank");
    const c = run(b.lists, L.fishTankUpdate, { tank: "魚", add: true });
    assert.strictEqual(P(c.ops[0].description).id, `${id1}-3`);
    assert.strictEqual(P(run(ls, L.fishTankUpdate, { tank: "Guppy Tub", add: true }).ops[0].description).id, "guppy-tub-2", "an id in use gets -2");
    ls = mk([{ id: "guppy-tub", name: "Old Tub" }, { id: "guppy-tub-2", name: "Other" }, { id: "Guppy-Tub-3", name: "Third" }]);
    assert.strictEqual(P(run(ls, L.fishTankUpdate, { tank: "Guppy Tub", add: true }).ops[0].description).id, "guppy-tub-4", "ids differing only by case count as taken");
    // logs for the new tank go to it, not to General
    const lg = run(a.lists, L.fishLog, { tank: id1, type: "note" });
    assert.strictEqual(entry(lg).tankId, id1); assert.strictEqual(lg.result.tank, "水槽");
  }

  // ---- L2: which tank `tank` means ----
  {
    // a tank renamed away from "Reef", then a new tank takes the name: the old tank's id still means the old tank
    const ls = mk([{ id: "reef", name: "Old Reef" }, { id: "reef-2", name: "Reef" }, { id: "Big_Tank", name: "Imported" }, { id: "x1", name: "Big_Tank Annex" }]);
    assert.strictEqual(entry(run(ls, L.fishLog, { tank: "reef", type: "note" })).tankId, "reef", "the id wins over another tank's name");
    assert.strictEqual(entry(run(ls, L.fishLog, { tank: "Reef", type: "note" })).tankId, "reef", "id match ignoring case still beats a name");
    assert.strictEqual(entry(run(ls, L.fishLog, { tank: "reef-2", type: "note" })).tankId, "reef-2");
    assert.strictEqual(entry(run(ls, L.fishLog, { tank: "Big_Tank", type: "note" })).tankId, "Big_Tank", "ids with capitals and underscores are found");
    assert.strictEqual(entry(run(ls, L.fishLog, { tank: "big_tank", type: "note" })).tankId, "Big_Tank");
    assert.strictEqual(entry(run(ls, L.fishLog, { tank: " old reef ", type: "note" })).tankId, "reef", "exact name, any case");
    assert.strictEqual(entry(run(ls, L.fishLog, { tank: "annex", type: "note" })).tankId, "x1", "then name contains");
    assert.strictEqual(run(ls, L.fishLog, { tank: "ree", type: "note" }).result.error, "More than one tank matches ree: Old Reef, Reef");
    const up = run(ls, L.fishTankUpdate, { tank: "reef", changes: { notes: "n" } });
    assert.ok(up.result.ok, J(up.result)); assert.strictEqual(P(up.ops[0].description).id, "reef", "editing by id is never ambiguous with a same-named tank");
    assert.strictEqual(P(run(ls, L.fishTankUpdate, { tank: "Reef", changes: { notes: "n" } }).ops[0].description).id, "reef");
    assert.strictEqual(P(run(ls, L.fishTankUpdate, { tank: "old reef", changes: { notes: "n" } }).ops[0].description).id, "reef");
    assert.strictEqual(P(run(ls, L.fishTankUpdate, { tank: "big_tank", changes: { notes: "n" } }).ops[0].description).id, "Big_Tank");
    assert.strictEqual(run(ls, L.fishTankUpdate, { tank: "ree", changes: {} }).result.error, "More than one tank matches ree: Old Reef, Reef");
    // two ids that differ only by case: the exact one wins, a third spelling is ambiguous
    const two = mk([{ id: "ab", name: "One" }, { id: "AB", name: "Two" }]);
    assert.strictEqual(entry(run(two, L.fishLog, { tank: "AB", type: "note" })).tankId, "AB");
    assert.strictEqual(entry(run(two, L.fishLog, { tank: "ab", type: "note" })).tankId, "ab");
    assert.strictEqual(run(two, L.fishLog, { tank: "Ab", type: "note" }).result.error, "More than one tank matches Ab: One, Two");
    // a tank whose id is "" (made by an older build) is never picked by id
    assert.strictEqual(run(mk([{ id: "", name: "水槽" }]), L.fishLog, { tank: "nope", type: "note" }).result.error, "No tank matches nope");
  }

  // ---- L3: names are unique, and never blank ----
  {
    const ls = mk([{ id: "reef", name: "Reef" }, { id: "tub", name: "Tub" }]);
    for (const nm of ["reef", " REEF ", "Reef"]) assert.deepStrictEqual(L.fishTankUpdate(ls, { tank: nm, add: true }).result, { ok: false, error: `${nm.trim()} already exists` });
    assert.deepStrictEqual(L.fishTankUpdate(ls, { tank: "tub", changes: { name: "reef" } }).result, { ok: false, error: "reef already exists" });
    assert.deepStrictEqual(L.fishTankUpdate(ls, { tank: "tub", changes: { name: " REEF " } }).result, { ok: false, error: "REEF already exists" });
    const self = L.fishTankUpdate(ls, { tank: "tub", changes: { name: "TUB" } });
    assert.ok(self.result.ok, "a tank may change the case of its own name"); assert.strictEqual(self.ops[0].rename, "TUB");
    for (const nm of ["", "   ", "\u200B", " \u200B\uFEFF\u200D "]) {
      assert.deepStrictEqual(L.fishTankUpdate(ls, { tank: nm, add: true }).result, { ok: false, error: "Give the tank a name" }, J(nm));
      if (nm) assert.deepStrictEqual(L.fishTankUpdate(ls, { tank: "tub", changes: { name: nm } }).result, { ok: false, error: "Give the tank a name" }, J(nm));
    }
    assert.strictEqual(L.fishTankUpdate(ls, { tank: "tub", changes: { notes: "x" } }).ops[0].rename, "Tub", "no name in the change keeps the name");
  }

  // ---- L4: a Count of 0 is a count ----
  {
    const ls = mk([{ id: "t", name: "T", livestock: [{ name: "Guppy", count: 12 }, { name: "Snail", count: 3 }] }]);
    const r = run(ls, L.fishLog, { tank: "t", type: "count", what: "Guppy", count: 0 });
    assert.strictEqual(r.result.summary, "2026-12-15 · T · Count · Guppy · 0");
    assert.strictEqual(tankOf(r.lists, "t").livestock[0].count, 0);
    assert.strictEqual(entry(r).count, 0); assert.deepStrictEqual(entry(r).fx, { row: "Guppy", to: 0, from: 12, tank: "t" });
    assert.strictEqual(run(ls, L.fishLog, { tank: "t", type: "count", what: "Guppy", count: "0" }).result.summary, "2026-12-15 · T · Count · Guppy · 0");
    for (const type of ["loss", "sale", "added", "birth"]) for (const count of [0, undefined, ""]) {
      const z = run(ls, L.fishLog, { tank: "t", type, what: "Guppy", count });
      // (R7, test3354: a Sale of 0 is refused, as in the forms)
      if (type === "sale" && count === 0) { assert.strictEqual(z.result.error, "Count Must Be 1 To 100,000"); continue; }
      assert.ok(z.result.ok); assert.strictEqual(z.ops.length, 1, `${type} ${count} changes no tank`);
      assert.ok(!z.result.summary.endsWith(" · 0")); assert.deepStrictEqual(entry(z).fx, { tank: "t" }, "changed nothing");
    }
    assert.strictEqual(run(ls, L.fishLog, { tank: "t", type: "count", what: "Guppy" }).ops.length, 1, "Count with no number changes nothing");
  }

  // ---- L5: counts stored as text are numbers ----
  {
    const ls = mk([{ id: "t", name: "T", livestock: [{ name: "Guppy", count: "12" }, { name: "Snail", count: "lots" }, { name: "Shrimp", count: "" }, { name: "Pleco", count: " 4 " }] }]);
    const a = run(ls, L.fishLog, { tank: "t", type: "added", what: "Guppy", count: 3 });
    assert.strictEqual(tankOf(a.lists, "t").livestock[0].count, 15); assert.deepStrictEqual(entry(a).fx, { row: "Guppy", to: 15, from: 12, tank: "t" });
    assert.strictEqual(tankOf(run(ls, L.fishLog, { tank: "t", type: "loss", what: "Guppy", count: 2 }).lists, "t").livestock[0].count, 10);
    assert.strictEqual(tankOf(run(ls, L.fishLog, { tank: "t", type: "birth", what: "Pleco", count: 2 }).lists, "t").livestock[3].count, 6);
    const b = run(ls, L.fishLog, { tank: "t", type: "loss", what: "Snail", count: 2 });
    assert.strictEqual(tankOf(b.lists, "t").livestock.find((x) => x.name === "Snail").count, tankOf(ls, "t").livestock.find((x) => x.name === "Snail").count, "text that isn't a number is uncounted: a loss changes nothing"); assert.deepStrictEqual(entry(b).fx, { tank: "t" });
    const c = run(ls, L.fishLog, { tank: "t", type: "added", what: "Snail", count: 2 });
    // a count written as text ("lots") stays until a Count gives the row a number (Duet R3)
    assert.strictEqual(tankOf(c.lists, "t").livestock[1].count, tankOf(ls, "t").livestock[1].count); assert.strictEqual(entry(c).fx.row, "Snail");
    assert.strictEqual(tankOf(run(ls, L.fishLog, { tank: "t", type: "added", what: "Shrimp", count: 5 }).lists, "t").livestock[2].count, 5);
    assert.strictEqual(L.countOf("7"), 7); assert.strictEqual(L.countOf(null), null); assert.strictEqual(L.countOf("x"), null); assert.strictEqual(L.countOf(Infinity), null); assert.strictEqual(L.countOf(true), null);
  }

  // ---- L6: filter cleans ----
  {
    const gear = [{ name: "Sponge", kind: "sponge", last: "2026-12-01" }, { name: "Sponge 2", kind: "sponge" }, { name: "HOB Sponge Prefilter", kind: "hob", last: "2026-12-10" }, { name: "Heater", kind: "heater" }];
    const ls = mk([{ id: "t", name: "T", equipmentList: gear }]);
    const lasts = (r) => tankOf(r.lists, "t").equipmentList.map((g) => g.last || "");
    const a = run(ls, L.fishLog, { tank: "t", type: "filter", what: " sponge " });
    assert.deepStrictEqual(lasts(a), ["2026-12-15", "", "2026-12-10", ""], "the gear named exactly is the only one marked");
    assert.deepStrictEqual(entry(a).fx, { gear: { Sponge: "2026-12-01" }, on: "2026-12-15", tank: "t" });
    assert.deepStrictEqual(lasts(run(ls, L.fishLog, { tank: "t", type: "filter", what: "Sponge 2" })), ["2026-12-01", "2026-12-15", "2026-12-10", ""]);
    assert.deepStrictEqual(lasts(run(ls, L.fishLog, { tank: "t", type: "filter", what: "prefilter" })), ["2026-12-01", "", "2026-12-15", ""], "no exact name: the loose match as before");
    const all = run(ls, L.fishLog, { tank: "t", type: "filter" });
    assert.deepStrictEqual(lasts(all), ["2026-12-15", "2026-12-15", "2026-12-15", ""], "no name: every filter");
    assert.deepStrictEqual(entry(all).fx, { gear: { Sponge: "2026-12-01", "Sponge 2": "", "HOB Sponge Prefilter": "2026-12-10" }, on: "2026-12-15", tank: "t" });
    // a clean logged late never moves "last cleaned" back
    const back = run(ls, L.fishLog, { tank: "t", type: "filter", date: "2026-12-05" });
    assert.deepStrictEqual(lasts(back), ["2026-12-05", "2026-12-05", "2026-12-10", ""]);
    assert.deepStrictEqual(entry(back).fx, { gear: { Sponge: "2026-12-01", "Sponge 2": "", "HOB Sponge Prefilter": "" }, on: "2026-12-05", tank: "t" }, "the later-cleaned gear is recorded with no previous date");
    const none = run(ls, L.fishLog, { tank: "t", type: "filter", what: "HOB Sponge Prefilter", date: "2026-12-05" });
    assert.strictEqual(none.ops.length, 1, "older than last: the entry is logged, the tank untouched"); assert.deepStrictEqual(entry(none).fx, { gear: { "HOB Sponge Prefilter": "" }, on: "2026-12-05", tank: "t" }, "recorded, so it counts if the newer clean goes");
    assert.deepStrictEqual(lasts(run(none.lists, L.fishLogRemove, { id: entry(none).id })), lasts({ lists: ls }), "deleting it changes nothing");
    const sameDay = run(ls, L.fishLog, { tank: "t", type: "filter", what: "HOB Sponge Prefilter", date: "2026-12-10" });
    assert.strictEqual(sameDay.ops.length, 1); assert.deepStrictEqual(entry(sameDay).fx, { gear: { "HOB Sponge Prefilter": "2026-12-10" }, on: "2026-12-10", tank: "t" }, "a second clean the same day still counts for that gear");
    // a `last` that isn't a date doesn't block a clean
    const odd = mk([{ id: "t", name: "T", equipmentList: [{ name: "Canister", kind: "canister", last: "soon" }] }]);
    assert.strictEqual(tankOf(run(odd, L.fishLog, { tank: "t", type: "filter", date: "2026-01-01" }).lists, "t").equipmentList[0].last, "2026-01-01");
  }

  // ---- L7: fx on entries ----
  {
    const ls = mk([{ id: "t", name: "T", livestock: [{ name: "Guppy", count: 10 }, { name: "Otto" }, { name: "Snail", count: null }] }]);
    const fxOf = (a) => { const fx = entry(run(ls, L.fishLog, { tank: "t", ...a })).fx; if (fx) assert.strictEqual(fx.tank, "t", "fx names the tank"); if (fx) delete fx.tank; return fx; };
    assert.deepStrictEqual(fxOf({ type: "loss", what: "Guppy", count: 3 }), { row: "Guppy", to: 7, from: 10 });
    assert.deepStrictEqual(fxOf({ type: "sale", what: "guppy", count: 10 }), { row: "Guppy", to: 0, from: 10 }, "all of them: to 0");
    assert.strictEqual(run(ls, L.fishLog, { tank: "t", type: "sale", what: "guppy", count: 30 }).result.ok, false, "more than there were on that date is refused (no longer cut off at 0)");
    assert.deepStrictEqual(fxOf({ type: "birth", what: "Guppy", count: 5 }), { row: "Guppy", to: 15, from: 10 });
    assert.deepStrictEqual(fxOf({ type: "count", what: "Otto", count: 4 }), { row: "Otto", to: 4 }, "no `from` when the row had no count");
    assert.deepStrictEqual(fxOf({ type: "added", what: "Snail", count: 2 }), { row: "Snail", to: 2 });
    assert.deepStrictEqual(fxOf({ type: "added", what: "Pleco", count: 1 }), { row: "Pleco", to: 1, made: true });
    assert.deepStrictEqual(fxOf({ type: "count", what: "Betta", count: 0 }), { row: "Betta", to: 0, made: true });
    assert.deepStrictEqual(fxOf({ type: "added", what: "Guppy", count: 1, as_new: true }), { row: "Guppy", to: 1, made: true });
    for (const a of [{ type: "count", what: "Guppy", count: 10 }, { type: "loss", what: "Otto", count: 1 }, { type: "loss", what: "Guppy" }, { type: "loss", what: "Guppy", count: 0 }]) assert.deepStrictEqual(fxOf(a), {}, `an entry that could have changed the tank but didn't still names it: ${J(a)}`);
    for (const a of [{ type: "wc", pct: 30 }, { type: "note", note: "hi" }]) assert.strictEqual(fxOf(a), undefined, `no fx on kinds that never change a tank: ${J(a)}`);
    assert.strictEqual(fxOf({ type: "note", extra: { fx: { row: "Guppy", to: 0, from: 99 } } }), undefined, "fx can't be passed in");
    assert.deepStrictEqual(fxOf({ type: "loss", what: "Otto", count: 1, extra: { fx: { row: "Guppy", to: 0, from: 99 } } }), {}, "fx can't be passed in");
    assert.deepStrictEqual(fxOf({ type: "loss", what: "Guppy", count: 1, extra: { fx: "x" } }), { row: "Guppy", to: 9, from: 10 });
    assert.deepStrictEqual(entry(run(mk([]), L.fishLog, { type: "loss", what: "Guppy", count: 1 })).fx, {}, "General entries: fx {} (changed nothing)");
  }

  // ---- L8: fish_log_remove ----
  {
    const base = () => mk([{ id: "t", name: "T", livestock: [{ name: "Guppy", count: 10 }, { name: "Otto" }], equipmentList: [{ name: "Sponge", kind: "sponge", last: "2026-12-01" }, { name: "HOB", kind: "hob" }] }]);
    const start = tankOf(base(), "t");
    const strip = (t) => { const { updated, v, fat, ...rest } = t; return Array.isArray(rest.livestock) ? { ...rest, livestock: rest.livestock.map(({ base, ...x }) => x) } : rest; }; // rows keep their log baseline (`base`)
    // every kind of entry, removed straight away, leaves the tank as it was
    for (const a of [{ type: "loss", what: "Guppy", count: 3 }, { type: "sale", what: "Guppy", count: 10, price: 5 }, { type: "added", what: "Guppy", count: 2 }, { type: "birth", what: "Guppy", count: 2 }, { type: "count", what: "Guppy", count: 0 }, { type: "count", what: "Otto", count: 6 }, { type: "added", what: "Otto", count: 6 }, { type: "added", what: "Pleco", count: 1 }, { type: "count", what: "Betta", count: 2 }, { type: "filter" }, { type: "filter", what: "HOB" }]) {
      const r = run(base(), L.fishLog, { tank: "t", ...a }, NOW);
      assert.strictEqual(r.ops.length, 2, J(a));
      const d = run(r.lists, L.fishLogRemove, { id: r.result.id }, NOW + 50);
      assert.deepStrictEqual(d.result, { ok: true, summary: r.result.summary, reverted: true, tank: "T" }, J(a));
      const t = tankOf(d.lists, "t");
      const want = { ...start, livestock: start.livestock.map((x) => (a.what === "Otto" ? (x.name === "Otto" ? { ...x, count: null } : x) : x)) }; // an uncounted row comes back as count: null
      assert.deepStrictEqual(strip(t), want, `tank back as it was after removing ${J(a)}`);
      assert.strictEqual(t.updated, NOW + 50); assert.strictEqual(t.v, 1);
      assert.strictEqual(d.lists.log.length, 0);
      assert.deepStrictEqual(P(d.lists.deleted[0].description), { id: r.result.id, list: "log", deleted: NOW + 50, summary: r.result.summary, v: 1 }, "the same deletion record the card writes");
      assert.strictEqual(d.lists.deleted[0].summary, r.result.id);
      assert.deepStrictEqual(d.ops.map((o) => `${o.op} ${o.list}`), ["remove log", "add deleted", "update tanks"], "one save");
    }
    // entries that changed nothing: removed, nothing reverted, tank not touched
    for (const a of [{ type: "wc", pct: 30 }, { type: "loss", what: "Otto", count: 1 }, { type: "note", note: "x" }]) {
      const r = run(base(), L.fishLog, { tank: "t", ...a });
      const d = run(r.lists, L.fishLogRemove, { id: r.result.id });
      assert.deepStrictEqual(d.result, { ok: true, summary: r.result.summary, reverted: false, tank: "T" });
      assert.strictEqual(d.ops.length, 2);
    }
    const g = run(base(), L.fishLog, { type: "expense", what: "Food", price: 4 });
    assert.strictEqual(run(g.lists, L.fishLogRemove, { id: g.result.id }).result.tank, "General");
    assert.deepStrictEqual(L.fishLogRemove(base(), { id: "nope" }).result, { ok: false, error: "That entry is already gone" });
    assert.deepStrictEqual(L.fishLogRemove(base(), {}).result, { ok: false, error: "That entry is already gone" });
    assert.ok(run(g.lists, L.fishLogRemove, { uid: g.lists.log[0].uid }).result.ok, "the item's uid works too");

    // the tank changed in between: only this entry's share is taken back
    {
      const r1 = run(base(), L.fishLog, { tank: "t", type: "loss", what: "Guppy", count: 3 }, NOW); // 10 -> 7
      const r2 = run(r1.lists, L.fishLog, { tank: "t", type: "added", what: "Guppy", count: 5 }, NOW + 1); // 7 -> 12
      const d1 = run(r2.lists, L.fishLogRemove, { id: r1.result.id });
      assert.strictEqual(tankOf(d1.lists, "t").livestock[0].count, 15, "12 + the 3 that weren't lost");
      const d2 = run(d1.lists, L.fishLogRemove, { id: r2.result.id });
      assert.strictEqual(tankOf(d2.lists, "t").livestock[0].count, 10);
      // a Count entry removed after other changes: the number is recounted from the log (new rule: 10, then the Loss of 4 = 6)
      const c1 = run(base(), L.fishLog, { tank: "t", type: "count", what: "Guppy", count: 20 }, NOW); // 10 -> 20
      const c2 = run(c1.lists, L.fishLog, { tank: "t", type: "loss", what: "Guppy", count: 4 }, NOW + 1); // 16
      const cd = run(c2.lists, L.fishLogRemove, { id: c1.result.id });
      assert.strictEqual(tankOf(cd.lists, "t").livestock[0].count, 6);
      // an entry followed by a later Count of the same animals: the later count stands
      const s1 = run(base(), L.fishLog, { tank: "t", type: "added", what: "Guppy", count: 8 }, NOW); // 18
      const s2 = run(s1.lists, L.fishLog, { tank: "t", type: "count", what: "Guppy", count: 2 }, NOW + 1);
      const sd = run(s2.lists, L.fishLogRemove, { id: s1.result.id });
      assert.strictEqual(tankOf(sd.lists, "t").livestock[0].count, 2);
      // a row this entry made, since changed: stays, minus this entry's animals
      const m1 = run(base(), L.fishLog, { tank: "t", type: "added", what: "Pleco", count: 2 }, NOW);
      const m2 = run(m1.lists, L.fishLog, { tank: "t", type: "added", what: "Pleco", count: 1 }, NOW + 1);
      const md = run(m2.lists, L.fishLogRemove, { id: m1.result.id });
      assert.deepStrictEqual((({ base, ...x }) => x)(tankOf(md.lists, "t").livestock[2]), { name: "Pleco", count: 1 });
      // the row was renamed or removed since: the entry goes, the tank is left alone
      const x1 = run(base(), L.fishLog, { tank: "t", type: "loss", what: "Guppy", count: 3 });
      const renamed = run(x1.lists, L.fishTankUpdate, { tank: "t", changes: { livestock: [{ name: "Fancy Guppy", count: 7 }] } });
      const xd = run(renamed.lists, L.fishLogRemove, { id: x1.result.id });
      assert.strictEqual(xd.result.reverted, false); assert.strictEqual(tankOf(xd.lists, "t").livestock[0].count, 7);
      // a filter clean: only undone where it is still the last clean
      const f1 = run(base(), L.fishLog, { tank: "t", type: "filter", date: "2026-12-10" }, NOW);
      const f2 = run(f1.lists, L.fishLog, { tank: "t", type: "filter", what: "Sponge", date: "2026-12-14" }, NOW + 1);
      const fd = run(f2.lists, L.fishLogRemove, { id: f1.result.id });
      assert.deepStrictEqual(tankOf(fd.lists, "t").equipmentList, [{ name: "Sponge", kind: "sponge", last: "2026-12-14" }, { name: "HOB", kind: "hob" }], "the later clean stays; the gear with no earlier date has none again");
      const fd2 = run(fd.lists, L.fishLogRemove, { id: f2.result.id });
      assert.strictEqual(tankOf(fd2.lists, "t").equipmentList[0].last, "2026-12-01", "back to the date before both cleans (the deleted 12-10 clean is not brought back)");
    }
    // ---- round 2 findings ----
    {
      const two = () => mk([{ id: "a", name: "Alpha", livestock: [{ name: "Guppy", count: 10 }, { name: "Nerite", count: 0 }, { name: "Snail", count: null }], equipmentList: [{ name: "FX6", kind: "canister", last: "2026-10-01" }] }, { id: "b", name: "Beta", livestock: [{ name: "Guppy", count: 20 }] }]);
      const cnt = (ls, t, i = 0) => tankOf(ls, t).livestock[i].count;
      // N1: Edit Entry moved the entry to another tank; deleting it puts back the tank it was logged on
      const e1 = run(two(), L.fishLog, { tank: "a", type: "loss", what: "Guppy", count: 2 }, NOW); // A 8
      const moved = { ...e1.lists, log: e1.lists.log.map((x) => ({ ...x, description: J({ ...P(x.description), tankId: "b" }) })) };
      const d1 = run(moved, L.fishLogRemove, { id: e1.result.id });
      assert.strictEqual(cnt(d1.lists, "a"), 10); assert.strictEqual(cnt(d1.lists, "b"), 20); assert.strictEqual(d1.result.tank, "Alpha");
      // N2: an entry that changed nothing changes nothing when removed
      const z = run(two(), L.fishLog, { tank: "a", type: "loss", what: "Nerite", count: 2 }, NOW); // already 0
      assert.strictEqual(z.result.ok, false, "a Loss for animals the row didn't have is refused now (no entry, no change)"); assert.strictEqual(cnt(z.lists, "a", 1), 0); assert.strictEqual(z.lists.log.length, 0);
      const u = run(two(), L.fishLog, { tank: "a", type: "loss", what: "Snail", count: 1 }, NOW); // not counted
      const counted = run(u.lists, L.fishTankUpdate, { tank: "a", changes: { livestock: [{ name: "Guppy", count: 10 }, { name: "Nerite", count: 0 }, { name: "Snail", count: 5 }] } });
      const counted2 = run(counted.lists, L.fishLog, { tank: "a", type: "count", what: "Snail", count: 5, extra: { hand: true } }, NOW + 1000); // Edit Tank also logs the Count (a number typed by hand lives in the log)
      assert.strictEqual(cnt(run(counted2.lists, L.fishLogRemove, { id: u.result.id }).lists, "a", 2), 5);
      const sx = run(two(), L.fishLog, { tank: "a", type: "sale", what: "Mystery Snail", count: 2, as_new: true }, NOW);
      assert.deepStrictEqual(P(sx.lists.log[0].description).fx, { tank: "a" });
      // N3: deleting an older Count or Loss after a newer Count leaves the newer count
      const k1 = run(two(), L.fishLog, { tank: "a", type: "count", what: "Guppy", count: 7 }, NOW);
      const k2 = run(k1.lists, L.fishLog, { tank: "a", type: "count", what: "Guppy", count: 12 }, NOW + 1000);
      assert.strictEqual(cnt(run(k2.lists, L.fishLogRemove, { id: k1.result.id }).lists, "a"), 12);
      const q1 = run(two(), L.fishLog, { tank: "a", type: "loss", what: "Guppy", count: 3 }, NOW);
      const q2 = run(q1.lists, L.fishLog, { tank: "a", type: "count", what: "Guppy", count: 9 }, NOW + 1000);
      assert.strictEqual(cnt(run(q2.lists, L.fishLogRemove, { id: q1.result.id }).lists, "a"), 9);
      // a Count logged later but dated before the entry: the entry is applied on top (9 - 3 = 6); deleting the entry gives the Count's 9
      const b2 = run(q1.lists, L.fishLog, { tank: "a", type: "count", what: "Guppy", count: 9, date: "2026-12-01" }, NOW + 1000);
      assert.strictEqual(cnt(b2.lists, "a"), 6);
      const b2d = run(b2.lists, L.fishLogRemove, { id: q1.result.id });
      assert.strictEqual(cnt(b2d.lists, "a"), 9); assert.strictEqual(b2d.result.kept, undefined);
      // round 3: a General sale later given a tank in Edit Entry changes nothing when deleted
      const gs = run(two(), L.fishLog, { type: "sale", what: "Guppy", count: 5, price: 10 }, NOW);
      assert.deepStrictEqual(P(gs.lists.log[0].description).fx, {}, "no tank: fx {}");
      const gl = gs.lists.log.map((it) => ({ ...it, description: JSON.stringify({ ...P(it.description), tankId: "a" }) }));
      const gd = run({ ...gs.lists, log: gl }, L.fishLogRemove, { id: gs.result.id });
      assert.strictEqual(cnt(gd.lists, "a"), 10); assert.strictEqual(gd.result.reverted, false);
      // an entry dated before a Count (a later date) is already in that Count: the number stays, and it says so (review, Dec 17)
      const c0 = run(two(), L.fishLog, { tank: "a", type: "count", what: "Guppy", count: 12 }, NOW);
      const cdate = P(c0.lists.log.at(-1).description).date;
      for (const [type, count] of [["loss", 1], ["added", 5], ["count", 8], ["sale", 2]]) {
        const bk = run(c0.lists, L.fishLog, { tank: "a", type, what: "Guppy", count, date: "2026-12-01" }, NOW + 1000);
        assert.strictEqual(cnt(bk.lists, "a"), 12, `backdated ${type} leaves the Count`);
        if (type !== "count") assert.strictEqual(bk.result.note, `Count Left As Is (Counted ${cdate})`);
        assert.deepStrictEqual(P(bk.lists.log.at(-1).description).fx, { tank: "a" }, "changed nothing");
        const un = run(bk.lists, L.fishLogRemove, { id: bk.result.id });
        assert.strictEqual(cnt(un.lists, "a"), 12, `backdated ${type} deleted: still 12`);
      }
      // the same two entries in either typing order give the same number (review 2): Loss 2 dated Dec 16, Count 15 dated Dec 12
      {
        const base = run(two(), L.fishLog, { tank: "a", type: "count", what: "Guppy", count: 10, date: "2026-12-01" }, NOW);
        const a1 = run(base.lists, L.fishLog, { tank: "a", type: "loss", what: "Guppy", count: 2, date: "2026-12-16" }, NOW + 1000);
        const a2 = run(a1.lists, L.fishLog, { tank: "a", type: "count", what: "Guppy", count: 15, date: "2026-12-12" }, NOW + 2000);
        const b1 = run(base.lists, L.fishLog, { tank: "a", type: "count", what: "Guppy", count: 15, date: "2026-12-12" }, NOW + 1000);
        const b2 = run(b1.lists, L.fishLog, { tank: "a", type: "loss", what: "Guppy", count: 2, date: "2026-12-16" }, NOW + 2000);
        assert.strictEqual(cnt(a2.lists, "a"), 13, "Count typed second: the later loss is applied on top");
        assert.strictEqual(cnt(b2.lists, "a"), 13, "typed in date order: same result");
        assert.strictEqual(a2.result.note, "Count Of 15 On 2026-12-12, Plus 1 Later Entry: 13");
      }
      // dated the same day as the Count, or after it: counts as usual
      const sd = run(c0.lists, L.fishLog, { tank: "a", type: "loss", what: "Guppy", count: 1, date: cdate }, NOW + 1000);
      assert.strictEqual(cnt(sd.lists, "a"), 11); assert.strictEqual(sd.result.note, undefined);
      // round 3: a late-logged older clean still counts when the newer clean is deleted
      const fl1 = run(two(), L.fishLog, { tank: "a", type: "filter", what: "FX6", date: "2026-12-15" }, NOW);
      const fl2 = run(fl1.lists, L.fishLog, { tank: "a", type: "filter", what: "FX6", date: "2026-12-10" }, NOW + 1000);
      assert.strictEqual(tankOf(fl2.lists, "a").equipmentList[0].last, "2026-12-15");
      assert.strictEqual(tankOf(run(fl2.lists, L.fishLogRemove, { id: fl1.result.id }).lists, "a").equipmentList[0].last, "2026-12-10");
      // still the plain case: two losses by mistake, delete one
      const p1 = run(two(), L.fishLog, { tank: "a", type: "loss", what: "Guppy", count: 2 }, NOW);
      const p2 = run(p1.lists, L.fishLog, { tank: "a", type: "loss", what: "Guppy", count: 2 }, NOW + 1000);
      assert.strictEqual(cnt(run(p2.lists, L.fishLogRemove, { id: p1.result.id }).lists, "a"), 8);
      // a new kind added then partly lost: deleting the Added, then the Loss, leaves no phantom animals
      const n1 = run(two(), L.fishLog, { tank: "a", type: "added", what: "Otocinclus", count: 5 }, NOW);
      const n2 = run(n1.lists, L.fishLog, { tank: "a", type: "loss", what: "Otocinclus", count: 2 }, NOW + 1000);
      const nd = run(n2.lists, L.fishLogRemove, { id: n1.result.id });
      assert.strictEqual(tankOf(nd.lists, "a").livestock.find((x) => x.name === "Otocinclus").count, 0, "the Loss is still in its log: counted from 0, never below 0, no phantom animals");
      const nd2 = run(nd.lists, L.fishLogRemove, { id: n2.result.id });
      assert.ok(!tankOf(nd2.lists, "a").livestock.some((x) => x.name === "Otocinclus"), "the row its entries made goes when none of them is left");
      // N5: one of two same-day filter cleans deleted: still cleaned today
      const f1 = run(two(), L.fishLog, { tank: "a", type: "filter", what: "FX6" }, NOW);
      const f2 = run(f1.lists, L.fishLog, { tank: "a", type: "filter", what: "FX6" }, NOW + 1000);
      assert.strictEqual(tankOf(run(f2.lists, L.fishLogRemove, { id: f1.result.id }).lists, "a").equipmentList[0].last, "2026-12-15");
      assert.strictEqual(tankOf(run(f2.lists, L.fishLogRemove, { id: f2.result.id }).lists, "a").equipmentList[0].last, "2026-12-15");
      // a clean whose date was edited later still finds its own date
      const fe = { ...f1.lists, log: f1.lists.log.map((x) => ({ ...x, description: J({ ...P(x.description), date: "2026-12-14" }) })) };
      assert.strictEqual(tankOf(run(fe, L.fishLogRemove, { id: f1.result.id }).lists, "a").equipmentList[0].last, "2026-10-01");
    }
    // entries from before fx was recorded
    {
      const old = (e) => { const ls = base(); ls.log.push(item({ id: "old1", tankId: "t", date: "2026-12-01", ...e }, "old entry")); return run(ls, L.fishLogRemove, { id: "old1" }); };
      assert.strictEqual(tankOf(old({ type: "loss", what: "Guppy", count: 2 }).lists, "t").livestock[0].count, 12);
      assert.strictEqual(tankOf(old({ type: "sale", what: " guppy ", count: 2 }).lists, "t").livestock[0].count, 12);
      // a spoken part of a name took from the row voice picked (the first containing it), so deleting it gives them back
      assert.strictEqual(tankOf(old({ type: "loss", what: "Gup", count: 2 }).lists, "t").livestock[0].count, 12);
      assert.strictEqual(tankOf(old({ type: "added", what: "Guppy", count: 4 }).lists, "t").livestock[0].count, 6);
      assert.strictEqual(tankOf(old({ type: "birth", what: "Guppy", count: 40 }).lists, "t").livestock[0].count, 0);
      for (const e of [{ type: "count", what: "Guppy", count: 2 }, { type: "loss", count: 2 }, { type: "loss", what: "Otto", count: 2 }, { type: "loss", what: "Guppy" }, { type: "filter" }]) {
        const d = old(e); assert.strictEqual(d.result.ok, true); assert.strictEqual(d.result.reverted, false, J(e));
        // the tank may now be saved once to give a livestock row its log baseline; the counts themselves don't change
        assert.ok(d.ops.length === 2 || (d.ops.length === 3 && d.ops[2].op === "update" && d.ops[2].list === "tanks"), J(e));
        assert.deepStrictEqual(tankOf(d.lists, "t").livestock.map(({ base, ...x }) => x), [{ name: "Guppy", count: 10 }, { name: "Otto" }], J(e));
      }
    }
  }

  // ---- L9: fish_move ----
  {
    const base = () => mk([
      { id: "a", name: "Alpha", livestock: [{ name: "Neon Tetra", count: 7 }, { name: "Otto" }] },
      { id: "b", name: "Beta", livestock: [{ name: "Green Neon Tetra", count: 4 }] },
      { id: "c", name: "Gamma", livestock: [{ name: "Neon Tetra", count: 2 }] },
    ]);
    const nb = (ls) => ls.map(({ base, ...x }) => x); // rows keep their log baseline (`base`), entries their `row`
    const noRow = ({ row, rid, ...x }) => x;
    const m = run(base(), L.fishMove, { from: "a", to: "b", what: "Neon Tetra", count: 3 });
    assert.deepStrictEqual(m.result, { ok: true, ids: [`app-${NOW}`, `app-${NOW + 1}`], summary: "Moved 3 Neon Tetra to Beta" });
    assert.deepStrictEqual(m.ops.map((o) => `${o.op} ${o.list}`), ["update tanks", "add log", "update tanks", "add log"], "one save for both tanks and both entries");
    assert.deepStrictEqual(nb(tankOf(m.lists, "a").livestock)[0], { name: "Neon Tetra", count: 4 });
    assert.deepStrictEqual(nb(tankOf(m.lists, "b").livestock), [{ name: "Green Neon Tetra", count: 4 }, { name: "Neon Tetra", count: 3 }], "a new row, never added to a different animal");
    const [e1raw, e2raw] = m.lists.log.map((x) => P(x.description)), e1 = noRow(e1raw), e2 = noRow(e2raw);
    assert.deepStrictEqual(e1, { id: `app-${NOW}`, tankId: "a", type: "loss", date: "2026-12-15", sortKey: e1.sortKey, ts: NOW, source: "app", updated: NOW, v: 1, what: "Neon Tetra", count: 3, note: "Moved to Beta", move: "out", moveTank: "b", fx: { row: "Neon Tetra", to: 4, from: 7, tank: "a" } });
    assert.deepStrictEqual(e2, { id: `app-${NOW + 1}`, tankId: "b", type: "added", date: "2026-12-15", sortKey: e1.sortKey + 1, ts: NOW + 1, source: "app", updated: NOW + 1, v: 1, what: "Neon Tetra", count: 3, note: "Moved from Alpha", move: "in", moveTank: "a", fx: { row: "Neon Tetra", to: 3, made: true, tank: "b" } });
    assert.strictEqual(m.lists.log[0].summary, "2026-12-15 · Alpha · Moved Out · Neon Tetra · 3"); assert.strictEqual(m.lists.log[1].summary, "2026-12-15 · Beta · Moved In · Neon Tetra · 3");
    // the same entries fish_log writes
    const viaLog = run(base(), L.fishLog, { tank: "a", type: "loss", what: "Neon Tetra", count: 3, note: "Moved to Beta", extra: { move: "out", moveTank: "b" } });
    assert.deepStrictEqual(e1raw, entry(viaLog));
    // an exact row at the destination gets the count
    const m2 = run(base(), L.fishMove, { from: "Alpha", to: "Gamma", what: "Neon Tetra", count: 7, note: "rehome" });
    assert.strictEqual(tankOf(m2.lists, "a").livestock[0].count, 0); assert.strictEqual(tankOf(m2.lists, "c").livestock[0].count, 9);
    assert.strictEqual(P(m2.lists.log[0].description).note, "Moved to Gamma · rehome"); assert.deepStrictEqual(P(m2.lists.log[1].description).fx, { row: "Neon Tetra", to: 9, from: 2, tank: P(m2.lists.log[1].description).tankId });
    // undoing both entries puts both tanks back
    let u = run(m.lists, L.fishLogRemove, { id: m.result.ids[0] }); u = run(u.lists, L.fishLogRemove, { id: m.result.ids[1] });
    assert.deepStrictEqual(nb(tankOf(u.lists, "a").livestock), tankOf(base(), "a").livestock); assert.deepStrictEqual(nb(tankOf(u.lists, "b").livestock), tankOf(base(), "b").livestock);
    // an uncounted source row: allowed, the source stays uncounted
    const m3 = run(base(), L.fishMove, { from: "a", to: "b", what: "Otto", count: 2 });
    assert.ok(m3.result.ok); assert.deepStrictEqual(Object.keys(P(m3.lists.log[0].description).fx), ["tank"], "the loss changed no count");
    assert.ok(!(tankOf(m3.lists, "a").livestock[1].count > 0), "still uncounted");
    assert.deepStrictEqual(nb(tankOf(m3.lists, "b").livestock)[1], { name: "Otto", count: 2 });
    // refusals change nothing
    for (const [a, error] of [
      [{ from: "a", to: "b", what: "Neon Tetra", count: 8 }, "Only 7 Neon Tetra On 2026-12-15"],
      [{ from: "a", to: "b", what: "Neon Tetra", count: 500 }, "Only 7 Neon Tetra On 2026-12-15"],
      [{ from: "a", to: "b", what: "Neon", count: 1 }, "No Neon in Alpha"],
      [{ from: "b", to: "a", what: "Neon Tetra", count: 1 }, "No Neon Tetra in Beta"],
      [{ from: "a", to: "b", what: "", count: 1 }, "No livestock in Alpha"],
      [{ from: "a", to: "a", what: "Neon Tetra", count: 1 }, "Choose a different tank to move to"],
      [{ from: "a", to: "zzz", what: "Neon Tetra", count: 1 }, "No tank matches zzz"],
      [{ from: "", to: "b", what: "Neon Tetra", count: 1 }, "Choose a tank"],
      [{ from: "a", to: "b", what: "Neon Tetra", count: 0 }, "Count Must Be A Whole Number From 1 To 100,000"],
      [{ from: "a", to: "b", what: "Neon Tetra", count: 1.5 }, "Count Must Be A Whole Number From 1 To 100,000"],
      [{ from: "a", to: "b", what: "Neon Tetra" }, "Count Must Be A Whole Number From 1 To 100,000"],
      [{ from: "a", to: "b", what: "Neon Tetra", count: -2 }, "Count Must Be A Whole Number From 1 To 100,000"],
      [{ from: "a", to: "b", what: "Neon Tetra", count: 99999999 }, "Count Must Be A Whole Number From 1 To 100,000"],
    ]) assert.deepStrictEqual(L.fishMove(base(), a, { now: NOW }), { result: { ok: false, error }, ops: [] }, J(a));
    assert.ok(L.fishMove(base(), { from: "a", to: "b", what: "neon tetra ", count: "2" }, { now: NOW }).result.ok, "the row name ignoring case; count typed as text");

    // through the Store: a failed save leaves both tanks and the log as they were (no half move)
    const files = {}; let fail = false, writes = 0;
    const be = { ...FS.memoryBackend(files), async write(k, t) { writes++; if (fail && k === "log.json") { fail = false; throw new Error("disk full"); } files[k] = t; } };
    const st = await new FS.Store(be).load();
    st.lists.tanks = base().tanks; await st.saveList("tanks");
    const before = J(st.lists);
    fail = true;
    const bad = await L.runScript(st, "fish_move", { from: "a", to: "b", what: "Neon Tetra", count: 3 }, { now: NOW });
    assert.deepStrictEqual(bad, { ok: false, error: "Couldn't save on this phone: disk full" });
    assert.strictEqual(J(st.lists), before);
    fail = false;
    assert.strictEqual(J((await new FS.Store(be).load()).lists), before, "and nothing half-saved on disk");
    const ok = await L.runScript(st, "fish_move", { from: "a", to: "b", what: "Neon Tetra", count: 3 }, { now: NOW });
    assert.ok(ok.ok); assert.strictEqual(st.lists.log.length, 2);
    // and through the card's script call
    const lh = LH.createLocalHass(st, L);
    const call = (service, service_data) => lh.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data, return_response: true }).then((r) => r.response);
    const rm = await call("fish_log_remove", { id: ok.ids[0] });
    assert.strictEqual(rm.ok, true); assert.strictEqual(rm.reverted, true); assert.strictEqual(rm.tank, "Alpha");
    assert.strictEqual(st.records("tanks")[0].data.livestock[0].count, 7); assert.strictEqual(st.lists.log.length, 1); assert.strictEqual(st.records("deleted")[0].data.id, ok.ids[0]);
    assert.strictEqual((await call("fish_move", { from: "a", to: "c", what: "Neon Tetra", count: 1 })).summary, "Moved 1 Neon Tetra to Gamma");
  }

  // ---- L10: the save journal ----
  {
    const tank = (c) => item({ id: "a", name: "Alpha", livestock: [{ name: "Guppy", count: c }], updated: 5, v: 1 });
    const setup = async () => {
      const files = {}, ctl = { fail: () => false, writes: [] };
      const be = { ...FS.memoryBackend(files), async write(k, t) { ctl.writes.push(k); if (ctl.fail(k, ctl.writes.length)) throw new Error("disk hiccup"); files[k] = t; } };
      const st = await new FS.Store(be).load();
      await st.applyOps([{ op: "add", list: "tanks", summary: "Alpha", description: tank(10).description }]);
      ctl.writes.length = 0;
      return { files, ctl, be, st };
    };
    // (a) the save fails AND putting it back fails: told "not saved"; the files are put back before the next
    // save, so trying again saves it once (found in round 2: it used to be finished AND saved again)
    {
      const { files, ctl, be, st } = await setup();
      let failing = true;
      ctl.fail = (k) => failing && k.startsWith("log.json"); // tanks saved, log not; roll-back fails on log too
      const r1 = await L.runScript(st, "fish_log", { tank: "a", type: "loss", what: "Guppy", count: 1 }, { now: NOW });
      assert.strictEqual(r1.ok, false);
      assert.strictEqual(st.lists.log.length, 0, "in memory the change is not there");
      assert.strictEqual(st.records("tanks")[0].data.livestock[0].count, 10);
      assert.ok(P(files["journal.json"]).back, "the journal is kept, holding the lists as they were");
      failing = false;
      const r2 = await L.runScript(st, "fish_log", { tank: "a", type: "loss", what: "Guppy", count: 1 }, { now: NOW + 1000 });
      assert.strictEqual(r2.ok, true);
      assert.ok(!st.recovered && !st.undone, "nothing on screen changed, so nothing to say");
      assert.strictEqual(st.lists.log.length, 1, "the retry is saved once");
      assert.strictEqual(st.records("tanks")[0].data.livestock[0].count, 9, "and counted once");
      assert.strictEqual(files["journal.json"], "");
      const again = await new FS.Store(be).load();
      assert.strictEqual(again.lists.log.length, 1); assert.strictEqual(again.records("tanks")[0].data.livestock[0].count, 9); assert.ok(!again.recovered && !again.undone);
    }
    // (a) still failing: the next save is refused and nothing changes; a restart leaves the phone as it was
    {
      const { files, ctl, be, st } = await setup();
      ctl.fail = (k) => k.startsWith("log.json");
      assert.strictEqual((await L.runScript(st, "fish_log", { tank: "a", type: "loss", what: "Guppy", count: 1 }, { now: NOW })).ok, false);
      const r2 = await L.runScript(st, "fish_log", { tank: "a", type: "wc", pct: 30 }, { now: NOW + 1000 });
      assert.deepStrictEqual(r2, { ok: false, error: "Couldn't save on this phone: disk hiccup" });
      await assert.rejects(st.applyOps([{ op: "add", list: "supplies", summary: "Prime", description: "{}" }]), /disk hiccup/);
      assert.ok(P(files["journal.json"]).back, "journal still there");
      ctl.fail = () => false;
      const again = await new FS.Store(be).load();
      assert.strictEqual(again.lists.log.length, 0); assert.strictEqual(again.records("tanks")[0].data.livestock[0].count, 10, "the change it said wasn't saved is not there");
    }
    // (a) through the card: the edit after a failed save goes through (the card already shows the lists as they were)
    {
      const { ctl, st } = await setup();
      let failing = true; ctl.fail = (k) => failing && k.startsWith("log.json");
      await L.runScript(st, "fish_log", { tank: "a", type: "loss", what: "Guppy", count: 1 }, { now: NOW });
      failing = false;
      const lh = LH.createLocalHass(st, L);
      const uid = st.lists.tanks[0].uid;
      await lh.hass.callService("todo", "update_item", { entity_id: "todo.fish_tanks", item: uid, description: tank(3).description });
      assert.strictEqual(st.records("tanks")[0].data.livestock[0].count, 3); assert.strictEqual(st.lists.log.length, 0);
    }
    // put back fine but the journal wouldn't clear: it is cleared before the next save, nothing is replayed
    {
      const { files, ctl, be, st } = await setup();
      let k2 = 0; ctl.fail = (k) => (k === "log.json" && ++k2 === 1) || (k === "journal.json" && k2 === 1 && ctl.writes.filter((x) => x === "journal.json").length === 2);
      assert.strictEqual((await L.runScript(st, "fish_log", { tank: "a", type: "loss", what: "Guppy", count: 1 }, { now: NOW })).ok, false);
      ctl.fail = () => false;
      assert.ok((await L.runScript(st, "fish_log", { tank: "a", type: "wc", pct: 30 }, { now: NOW + 1000 })).ok);
      assert.ok(!st.recovered); assert.strictEqual(st.lists.log.length, 1); assert.strictEqual(st.records("tanks")[0].data.livestock[0].count, 10);
      assert.strictEqual((await new FS.Store(be).load()).lists.log.length, 1); assert.strictEqual(files["journal.json"], "");
    }
    // (b) on start: a cut-off save is undone when the files hold its "before" or its "after"
    {
      const { files, ctl, be, st } = await setup();
      let dead = false; ctl.fail = (k, i) => dead || (dead = i > 3); // the app dies after journal + both tanks copies
      await assert.rejects(st.applyOps([{ op: "update", list: "tanks", uid: st.lists.tanks[0].uid, description: tank(9).description }, { op: "add", list: "log", summary: "loss", description: J({ id: "e1", date: "2026-12-15" }) }]));
      const j = P(files["journal.json"]);
      assert.deepStrictEqual(Object.keys(j.before).sort(), ["log", "tanks"]); assert.strictEqual(typeof j.before.tanks, "string"); assert.ok(j.before.tanks.length < 20, "a short fingerprint");
      assert.strictEqual(j.after.tanks, FS.listPrint(P(files["tanks.json"])), "tanks was fully written"); assert.strictEqual(j.before.log, FS.listPrint([])); // (the per-record list fingerprint: Duet E11 #4; line 499 checks an older build's whole-text one still works)
      assert.strictEqual(P(j.back.tanks[0].description).livestock[0].count, 10, "the journal holds the lists as they were");
      ctl.fail = () => false;
      const again = await new FS.Store(be).load();
      assert.deepStrictEqual(again.undone, ["tanks", "log"]); assert.strictEqual(again.problems.length, 0);
      assert.strictEqual(again.records("tanks")[0].data.livestock[0].count, 10, "the count goes back with its missing log entry"); assert.strictEqual(again.lists.log.length, 0); assert.strictEqual(files["journal.json"], "");
      // a journal whose change was fully saved (only clearing it failed): cleared quietly, the change kept
      await again.applyOps([{ op: "update", list: "tanks", uid: again.lists.tanks[0].uid, description: tank(9).description }, { op: "add", list: "log", summary: "loss", description: J({ id: "e1", date: "2026-12-15" }) }]);
      files["journal.json"] = J({ ...j, after: { tanks: FS.hashText(files["tanks.json"]), log: FS.hashText(files["log.json"]) } });
      const third = await new FS.Store(be).load();
      assert.ok(!third.undone); assert.strictEqual(third.problems.length, 0); assert.strictEqual(third.lists.log.length, 1); assert.strictEqual(files["journal.json"], "");
      // a journal left behind while newer changes were saved: dropped, with a note, newer data kept
      await third.applyOps([{ op: "add", list: "log", summary: "newer", description: J({ id: "e2", date: "2026-12-16" }) }]);
      files["journal.json"] = J(j);
      const fourth = await new FS.Store(be).load();
      assert.ok(!fourth.undone); assert.strictEqual(fourth.lists.log.length, 2, "newer entry not lost");
      assert.strictEqual(fourth.problems.length, 1); assert.ok(/unfinished change to tanks, log .* left out/.test(fourth.problems[0]), fourth.problems[0]);
      assert.strictEqual(files["journal.json"], "");
      assert.strictEqual((await new FS.Store(be).load()).problems.length, 0, "said once");
    }
    // a single-list save cut off is undone too (it used to come back from the spare copy)
    {
      const { files, ctl, be, st } = await setup();
      let dead = false; ctl.fail = (k, i) => dead || (dead = i > 2); // journal, tanks.json.new, then dies
      await assert.rejects(st.applyOps([{ op: "update", list: "tanks", uid: st.lists.tanks[0].uid, description: tank(4).description }]));
      files["tanks.json"] = '[{"torn'; // the main copy torn as it was written
      ctl.fail = () => false;
      const again = await new FS.Store(be).load();
      assert.strictEqual(again.records("tanks")[0].data.livestock[0].count, 10, "the save never finished, so it is undone");
      assert.deepStrictEqual(again.undone, ["tanks"]); assert.strictEqual(P(files["tanks.json"])[0].uid, again.lists.tanks[0].uid);
    }
    // journals written by older builds (no fingerprints)
    {
      const { files, be, st } = await setup();
      const T = Date.now();
      const next = { tanks: [{ ...st.lists.tanks[0], description: J({ id: "a", name: "Alpha", livestock: [{ name: "Guppy", count: 9 }], updated: T - 10, v: 1 }) }], log: [item({ id: "e1", date: "2026-12-15", ts: T - 10, updated: T - 10 }, "loss")] };
      // nothing saved since it was written: replayed
      files["journal.json"] = J({ at: T, lists: next });
      const a = await new FS.Store(be).load();
      assert.deepStrictEqual(a.recovered, ["tanks", "log"]); assert.strictEqual(a.lists.log.length, 1); assert.strictEqual(a.records("tanks")[0].data.livestock[0].count, 9);
      // a record changed after the journal was written: the journal is stale, dropped with a note
      await a.applyOps([{ op: "add", list: "log", summary: "wc", description: J({ id: "e2", date: "2026-12-16", ts: T + 5000, updated: T + 5000 }) }]);
      files["journal.json"] = J({ at: T, lists: next });
      const b = await new FS.Store(be).load();
      assert.ok(!b.recovered); assert.strictEqual(b.lists.log.length, 2); assert.strictEqual(b.problems.length, 1);
      // no time on it at all: dropped
      files["journal.json"] = J({ lists: { tanks: [], log: [] } });
      const c = await new FS.Store(be).load();
      assert.ok(!c.recovered); assert.strictEqual(c.lists.tanks.length, 1); assert.strictEqual(c.problems.length, 1);
    }
  }

  // ---- L11: damaged list files ----
  {
    const good = item({ id: "a", name: "Alpha" });
    const files = { "tanks.json": J([null, good, 7, "x", { uid: "u", summary: "no description" }, { uid: "u2", summary: "bad", description: 5 }, [1]]), "log.json": '[{"brok', "log.json.new": "also broken", "supplies.json": "{}" };
    const st = await new FS.Store(FS.memoryBackend(files)).load();
    assert.strictEqual(st.lists.tanks.length, 1); assert.strictEqual(st.lists.tanks[0].uid, good.uid);
    // (no spare to fall back on: the damaged records are left out and the whole file kept; Duet E13 #6)
    assert.ok(st.problems.includes("6 damaged records in tanks.json (no good spare copy; the file was kept as tanks.damaged.json)"), J(st.problems));
    assert.deepStrictEqual(st.counts(), { tanks: 1, activeTanks: 1, archivedTanks: 0, log: 0, supplies: 0, deleted: 0 });
    assert.strictEqual(files["log.damaged.json"], '[{"brok', "the damaged text is kept before anything overwrites it");
    assert.strictEqual(files["supplies.damaged.json"], "{}");
    assert.ok(st.problems.some((p) => p.includes("log.damaged.json")) && st.problems.some((p) => p.includes("supplies.damaged.json")), J(st.problems));
    assert.ok("tanks.damaged.json" in files && !("deleted.damaged.json" in files)); // (a file with damaged records is kept whole too: Duet E13 #6)
    await st.applyOps([{ op: "add", list: "log", summary: "x", description: "{}" }]);
    assert.strictEqual(files["log.damaged.json"], '[{"brok', "still there after the next save");
    assert.strictEqual(FS.countsOf({ tanks: [null, good] }).tanks, 2, "countsOf doesn't crash on a null item");
    // one damaged copy and a good spare: no .damaged copy needed
    const f2 = { "log.json": "[{", "log.json.new": "[]" };
    await new FS.Store(FS.memoryBackend(f2)).load();
    assert.ok(!("log.damaged.json" in f2));
    // a store that can't keep the copy still opens
    const f3 = { "log.json": "[{" };
    const st3 = await new FS.Store({ ...FS.memoryBackend(f3), async write() { throw new Error("full"); } }).load();
    assert.ok(st3.problems.some((p) => p.includes("couldn't be kept")));
  }

  // ---- L12: what Restore accepts ----
  {
    const rec = (summary, d, status) => ({ uid: "ha-" + summary, summary, status: status || "needs_action", description: J(d) });
    const doc = (lists, over = {}) => J({ format: "fish-room-backup", version: 1, exported: "2026-12-15T15:00:00.000Z", lists, ...over });
    // a valid backup comes through byte for byte
    const validTank = { id: "blue", name: "Blue", group: "Shrimp", wcDays: 7, feedDays: "", started: "2025-01-01", notes: "n", livestock: [{ name: "Shrimp", count: null }, { name: "Snail", count: 3 }], equipmentList: [{ name: "Sponge", kind: "sponge", every: 30, last: "2026-12-01" }, { name: "Heater", kind: "heater", every: null, last: null }], waterParams: [{ k: "ph", lo: 6.5, hi: 7.5 }, { k: "c_iron", n: "Iron", u: "ppm" }], doses: [{ what: "Fertilizer", amount: 2, unit: "ml" }], updated: 5, v: 1 };
    const validLists = { tanks: [rec("Blue", validTank), rec("Old", { id: "old", name: "Old", archived: true }, "completed")], log: [rec("2026-12-01 · Blue · Sale", { id: "l1", tankId: "blue", type: "sale", date: "2026-12-01", what: "Shrimp", count: 3, price: 9, buyer: "Bob", note: "n", fx: { row: "Shrimp", to: 1, from: 4 } })], supplies: [rec("Prime", { id: "s1", qty: 1, note: "x" })], deleted: [rec("zz", { id: "zz", list: "log", deleted: 1 })] };
    const p = FS.parseBackup(doc(validLists));
    assert.ok(p.ok);
    for (const k of FS.LISTS) assert.deepStrictEqual(p.lists[k].map((x) => [x.summary, x.status, x.description]), validLists[k].map((x) => [x.summary, x.status, x.description]), `${k} imported unchanged`);
    assert.deepStrictEqual(p.skipped, []); assert.deepStrictEqual(p.skippedBy, { tanks: [], log: [], supplies: [], deleted: [] }); assert.deepStrictEqual(p.missing, []); assert.strictEqual(p.empty, false);

    // version
    assert.ok(FS.parseBackup(doc(validLists, { version: undefined })).ok, "no version is version 1");
    assert.ok(FS.parseBackup(doc(validLists, { version: null })).ok);
    assert.ok(FS.parseBackup(doc(validLists, { version: 2 })).error.includes("newer version"));
    for (const version of [0, -1, 1.5, "1", "abc", true, {}]) { const r = FS.parseBackup(doc(validLists, { version })); assert.ok(!r.ok && r.error.includes("isn't a Siphon backup") && !r.error.includes("newer"), `version ${J(version)}: ${r.error}`); }

    // missing lists and empty backups are reported, not hidden
    const part = FS.parseBackup(doc({ tanks: validLists.tanks }));
    assert.ok(part.ok); assert.deepStrictEqual(part.missing, ["log", "supplies", "deleted"]); assert.strictEqual(part.empty, false); assert.strictEqual(part.counts.log, 0);
    const none = FS.parseBackup(doc({}));
    assert.ok(none.ok); assert.deepStrictEqual(none.missing, ["tanks", "log", "supplies", "deleted"]); assert.strictEqual(none.empty, true);
    const hollow = FS.parseBackup(doc({ tanks: [null, rec("", { id: "x" })], log: [rec("e", { id: "l", date: "garbage" })], supplies: [], deleted: [] }));
    assert.ok(hollow.ok); assert.strictEqual(hollow.empty, true, "every record unusable = nothing to import"); assert.deepStrictEqual(hollow.missing, []);

    // records that would break the card are left out and named
    const bad = FS.parseBackup(doc({
      tanks: [rec("Good", { id: 42, name: "Good" }), rec("   ", { id: "blank" }), rec("\u200B", { id: "zw" }), rec("Twin", { id: "42" }), { summary: 5, description: J({ id: "n" }) }, rec("Obj Id", { id: { a: 1 } })],
      log: [rec("ok", { id: "l1", date: "2026-02-28" }), rec("no date", { id: "l2" }), rec("bad date", { id: "l3", date: "garbage" }), rec("feb 30", { id: "l4", date: "2026-02-30" }), rec("number date", { id: "l5", date: 20261215 }), rec("short", { id: "l6", date: "2026-1-5" }), rec("leap", { id: "l7", date: "2024-02-29" }), rec("", { id: "l8", date: null })],
      supplies: [rec("Prime", { id: 7 }), rec("", { id: "s2" })],
      deleted: [],
    }));
    assert.ok(bad.ok);
    assert.deepStrictEqual(bad.lists.tanks.map((x) => P(x.description)), [{ id: "42", name: "Good" }], "a numeric id becomes text");
    assert.deepStrictEqual(bad.skippedBy.tanks, ["a tank with no name (blank)", "a tank with no name (zw)", "Twin", "an unreadable record", "Obj Id"]);
    assert.deepStrictEqual(bad.lists.log.map((x) => P(x.description).id), ["l1", "l7"]);
    assert.deepStrictEqual(bad.skippedBy.log, ["no date", "bad date", "feb 30", "number date", "short", "an entry (l8)"]);
    assert.deepStrictEqual(bad.lists.supplies.map((x) => P(x.description)), [{ id: "7" }]); assert.deepStrictEqual(bad.skippedBy.supplies, ["a supply with no name (s2)"]);
    assert.strictEqual(bad.skipped.length, 12); assert.ok(bad.skipped.includes("log: no date on bad date") && bad.skipped.includes("tanks: duplicate Twin") && bad.skipped.includes("tanks: a tank with no name (blank)"), J(bad.skipped));
    assert.deepStrictEqual([bad.counts.tanks, bad.counts.log, bad.counts.supplies], [1, 2, 1]);

    // fields of the wrong kind are cleaned out, the rest of the record is kept
    const messy = { id: "m", name: "Messy", size: "10g", started: 12, notes: 5, wcDays: 1e12, feedDays: "3",
      livestock: [null, { name: "Guppy", count: "12" }, "x", { count: 4 }, { name: 5 }, [1]],
      equipmentList: [{ name: "A", last: "garbage", every: 1e8 }, { name: "B", last: "2026-12-01", every: "30" }, { name: "C", last: 20261201, every: -1 }, { name: "D", every: null }, null, { kind: "hob" }],
      waterParams: [{ k: "ph" }, null, { lo: 1 }, { k: 5 }], doses: [{ what: "Fert", amount: 1 }, { amount: 2 }, 3] };
    const m = FS.parseBackup(doc({ tanks: [rec("Messy", messy), rec("Not Lists", { id: "nl", livestock: "lots", equipmentList: { a: 1 }, waterParams: 7, doses: "x", wcDays: "weekly", feedDays: -3, started: null })], log: [rec("e", { id: "l1", date: "2026-12-01", buyer: 5, note: { a: 1 }, what: ["x"], count: 2 })], supplies: [rec("Prime", { id: "s", note: 9, qty: 2 })], deleted: [] }));
    assert.ok(m.ok); assert.deepStrictEqual(m.skipped, []);
    assert.deepStrictEqual(P(m.lists.tanks[0].description), { id: "m", name: "Messy", size: "10g", feedDays: 3,
      livestock: [{ name: "Guppy", count: "12" }], equipmentList: [{ name: "A" }, { name: "B", last: "2026-12-01", every: 30 }, { name: "C" }, { name: "D", every: null }], waterParams: [{ k: "ph" }], doses: [{ what: "Fert", amount: 1 }] });
    assert.deepStrictEqual(P(m.lists.tanks[1].description), { id: "nl", started: null });
    assert.deepStrictEqual(P(m.lists.log[0].description), { id: "l1", date: "2026-12-01", count: 2 });
    assert.deepStrictEqual(P(m.lists.supplies[0].description), { id: "s", qty: 2 });
    // limits: 0 and 3650 stay, anything outside goes
    const lim = P(FS.parseBackup(doc({ tanks: [rec("L", { id: "l", wcDays: 0, feedDays: 3650, equipmentList: [{ name: "A", every: 3651 }, { name: "B", every: 0 }] })] })).lists.tanks[0].description);
    assert.deepStrictEqual(lim, { id: "l", wcDays: 0, feedDays: 3650, equipmentList: [{ name: "A" }, { name: "B", every: 0 }] });

    // helpers the card can use
    for (const d of ["2026-12-15", "2024-02-29", "0001-01-01", "9999-12-31"]) { assert.strictEqual(L.validDate(d), true, d); assert.strictEqual(FS.validDate(d), true, d); }
    for (const d of ["2026-02-30", "2025-02-29", "2026-13-01", "2026-00-10", "2026-01-00", "2026-1-5", "garbage", "", null, undefined, 20261215, "2026-12-15T00:00:00"]) { assert.strictEqual(L.validDate(d), false, String(d)); assert.strictEqual(FS.validDate(d), false, String(d)); }
    assert.strictEqual(L.cleanName(" \u200BReef\uFEFF "), "Reef"); assert.strictEqual(L.cleanName("\u200B"), "");
  }

  // the only copy of a list torn during a multi-list save: the journal still finishes the change (found by the crash fuzz)
  {
    const FSx = require("../app/www/store.js"), Jx = JSON.stringify, f = {};
    const st = await new FSx.Store(FSx.memoryBackend(f)).load();
    await st.applyOps([{ op: "add", list: "deleted", summary: "d1", description: Jx({ id: "d1", updated: 1 }) }]);
    delete f["deleted.json"]; // as after a stop between the two copies
    const st1 = await new FSx.Store(FSx.memoryBackend(f)).load();
    assert.ok(f["deleted.json"], "a missing main copy is written back from the spare one");
    const next = { deleted: [...st1.lists.deleted, { uid: "u2", summary: "d2", status: "needs_action", description: Jx({ id: "d2", updated: 2 }) }], tanks: [{ uid: "u3", summary: "T", status: "needs_action", description: Jx({ id: "t", name: "T", updated: 2 }) }] };
    f[FSx.JOURNAL] = Jx({ at: Date.now(), before: { deleted: FSx.hashText(Jx(st1.lists.deleted)), tanks: FSx.hashText("[]") }, lists: next });
    f["deleted.json"] = '[{"to'; f["deleted.json.new"] = '[{"torn';
    const st2 = await new FSx.Store(FSx.memoryBackend(f)).load();
    assert.strictEqual(st2.lists.deleted.length, 2, "journal replayed over a list with no readable copy");
    assert.strictEqual(st2.lists.tanks.length, 1);
  }
  console.log("test47 ok");
})().catch((e) => { console.error(e); process.exit(1); });
