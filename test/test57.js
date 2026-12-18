// Round 4 data fixes, by fuzzing the app copy of the scripts (deterministic seeds):
// (1) livestock: any mix of Added / Birth / Loss / Sale (also new kinds, and Counts), deleted in any order, leaves the
//     tank exactly as it started (a later entry's "before" loses the deleted entry's share; a made row still goes);
// (2) filter cleans, logged in any date order and deleted in any order: "last cleaned" is always the newest clean left,
//     or the date before any of them.
const assert = require("assert");
const FL = require("../app/www/fishlogic.js");
const J = JSON.stringify;
let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296; const ri = (n) => Math.floor(rnd() * n);
const rec = (d) => ({ uid: "u" + d.id, summary: d.name, status: "needs_action", description: J(d) });
function setup(tank) {
  const L = { tanks: [rec(tank)], log: [], deleted: [], supplies: [] }; let now = 1e12, n = 0;
  const apply = (ops) => { for (const o of ops) { if (o.op === "add") L[o.list].push({ uid: "n" + n++, summary: o.summary, description: o.description }); else if (o.op === "remove") L[o.list] = L[o.list].filter((x) => x.uid !== o.uid); else { const it = L[o.list].find((x) => x.uid === o.uid); it.description = o.description; } } };
  const log = (a) => { const r = FL.fishLog(L, a, { now: (now += 60000) }); if (!r.result.ok) return null; apply(r.ops); return r.result.id; };
  const rm = (id) => { const r = FL.fishLogRemove(L, { id }, { now: (now += 60000) }); assert.ok(r.result.ok); apply(r.ops); return r.result; };
  const tk = () => JSON.parse(L.tanks[0].description);
  return { L, log, rm, tk };
}
const D = (k) => FL.localDate(new Date(2026, 8, 1, 12).getTime() + k * 864e5);
// 1
for (let run = 0; run < 400; run++) {
  const start = { id: "a", name: "A", group: "Fish", livestock: [{ name: "Cherry Shrimp", count: 20 }, { name: "Neon", count: 10 }], updated: 1, v: 1 };
  const { log, rm, tk } = setup(start);
  const ids = [], withCount = rnd() < 0.3;
  for (let i = 0, m = 2 + ri(6); i < m; i++) {
    const what = ["Cherry Shrimp", "Neon", "Guppy"][ri(3)], type = ["added", "birth", "loss", "sale", ...(withCount ? ["count"] : [])][ri(withCount ? 5 : 4)];
    const id = log({ tank: "A", type, what, count: type === "count" ? ri(30) : 1 + ri(5), date: D(ri(30)), ...(what === "Guppy" ? { as_new: !tk().livestock.some((x) => x.name === "Guppy") } : {}) });
    if (id) ids.push(id);
  }
  const hist = J(tk().livestock);
  ids.sort(() => rnd() - 0.5).forEach((id) => rm(id));
  if (withCount) continue; // a Count overwrites history: only checked for no crash
  const noBase = (ls) => ls.map(({ base, ...x }) => x); // rows keep their log baseline (counts come from the log)
  assert.deepStrictEqual(noBase(tk().livestock), noBase(start.livestock), `run ${run}: ${hist} -> ${J(tk().livestock)} (expected the start)`);
}
// 2
for (let run = 0; run < 400; run++) {
  const init = ri(3) ? "2026-08-20" : undefined;
  const g = { name: "Sponge", kind: "sponge", every: 14 }; if (init) g.last = init;
  const { log, rm, tk } = setup({ id: "a", name: "A", group: "Fish", livestock: [], equipmentList: [g], updated: 1, v: 1 });
  const ents = [];
  for (let i = 0, m = 2 + ri(5); i < m; i++) { const d = ri(5) ? D(ri(40)) : init || D(0); ents.push({ id: log({ tank: "A", type: "filter", what: "Sponge", date: d }), d, live: true }); }
  for (const k of ents.map((_, i) => i).sort(() => rnd() - 0.5)) {
    rm(ents[k].id); ents[k].live = false;
    const exp = [init, ...ents.filter((e) => e.live).map((e) => e.d)].filter(Boolean).sort().pop();
    assert.strictEqual(tk().equipmentList[0].last, exp, `run ${run}: ${ents.map((e) => e.d).join(" ")}`);
  }
}
// 3 (round 5): a deleted Count passes its "before" to a later Count, and "made" to the next entry of its row
{
  const { log, rm, tk } = setup({ id: "a", name: "A", group: "Fish", livestock: [{ name: "Neon", count: 15 }], updated: 1, v: 1 });
  const c9 = log({ tank: "A", type: "count", what: "Neon", count: 9 }), c20 = log({ tank: "A", type: "count", what: "Neon", count: 20 });
  rm(c9); assert.strictEqual(tk().livestock[0].count, 20);
  rm(c20); assert.strictEqual(tk().livestock[0].count, 15, "no Count left: back to 15, not the deleted 9");
  const cr = log({ tank: "A", type: "count", what: "Rili", count: 11, as_new: true }), ad = log({ tank: "A", type: "added", what: "Rili", count: 5 });
  assert.strictEqual(tk().livestock.find((x) => x.name === "Rili").count, 16);
  rm(cr); assert.strictEqual(tk().livestock.find((x) => x.name === "Rili").count, 5, "Count gone: the Added alone from 0");
  rm(ad); assert.deepStrictEqual(tk().livestock.map(({ base, ...x }) => x), [{ name: "Neon", count: 15 }], "no Rili entries left: no Rili row");
}
// 4 (round 5, new rule): after any deletes, in any order, each row is what replaying the entries left in date order
// (same date: typed order) from the row's start gives (Loss / Sale stop at 0; one dated before there were enough
// animals is refused by the app, so it never gets in the list)
for (let run = 0; run < 500; run++) {
  const start = [{ name: "Cherry Shrimp", count: ri(3) ? 4 : 0 }];
  const { log, rm, tk } = setup({ id: "a", name: "A", group: "Fish", livestock: start.map((x) => ({ ...x })), updated: 1, v: 1 });
  const ents = [];
  for (let i = 0, m = 2 + ri(6); i < m; i++) {
    const type = ["added", "birth", "loss", "sale", "added"][ri(5)], count = 1 + ri(6), date = D(ri(20));
    const id = log({ tank: "A", type, what: "Cherry Shrimp", count, date }); // null: refused (not enough animals at that date)
    if (id) ents.push({ id, type, count, date, i, live: true });
  }
  const replay = (es) => { let c = start[0].count; for (const x of es.filter((y) => y.live).sort((p, q) => (p.date < q.date ? -1 : p.date > q.date ? 1 : p.i - q.i))) c = x.type === "added" || x.type === "birth" ? c + x.count : Math.max(0, c - x.count); return c; };
  for (const k of ents.map((_, i) => i).sort(() => rnd() - 0.5).slice(0, 1 + ri(ents.length))) {
    rm(ents[k].id); ents[k].live = false;
    const row = tk().livestock.find((x) => x.name === "Cherry Shrimp");
    assert.strictEqual(row ? row.count : 0, replay(ents), `run ${run}: ${J(ents)} -> ${J(tk().livestock)}`);
  }
}
// 5 (round 6, new rule; the first step is never a hand change: a row first touched by a hand change starts from it): a count changed by hand in Edit Tank is a Count entry in the log (the card sends the new number
// with fish_tank_update, then logs a Count); every row is what replaying the entries left in date order gives, whichever
// entries are deleted (Edit Tank Counts included)
for (let run = 0; run < 300; run++) {
  const { L, log, rm, tk } = setup({ id: "a", name: "A", group: "Fish", livestock: [{ name: "Tetra", count: 10 }], updated: 1, v: 1 });
  const ev = []; // {id, type, count, date, i, live}
  const cur = () => tk().livestock.find((x) => x.name === "Tetra").count;
  for (let i = 0, m = 3 + ri(5); i < m; i++) {
    if (i > 0 && ri(4) === 0) { const count = cur() + 1 + ri(9), date = D(ri(20));
      const r = FL.fishTankUpdate(L, { tank: "A", changes: { livestock: [{ name: "Tetra", count }] } }, { now: 2e12 + i });
      assert.ok(r.result.ok); for (const o of r.ops) { const it = L[o.list].find((x) => x.uid === o.uid); it.description = o.description; }
      const id = log({ tank: "A", type: "count", what: "Tetra", count, date, extra: { hand: true } }); if (id) ev.push({ id, type: "count", count, date, i, live: true }); continue; }
    const type = ["added", "loss", "added", "sale"][ri(4)], count = 1 + ri(5), date = D(ri(20));
    const id = log({ tank: "A", type, what: "Tetra", count, date }); // null: refused (not enough animals at that date)
    if (id) ev.push({ id, type, count, date, i, live: true });
  }
  const replay = () => { let c = 10; for (const x of ev.filter((y) => y.live).sort((p, q) => (p.date < q.date ? -1 : p.date > q.date ? 1 : p.i - q.i))) c = x.type === "count" ? x.count : x.type === "added" ? c + x.count : Math.max(0, c - x.count); return c; };
  for (const x of ev.slice().sort(() => rnd() - 0.5).slice(0, 1 + ri(3))) {
    rm(x.id); x.live = false;
    assert.strictEqual(cur(), replay(), `run ${run}: ${J(ev)}`);
  }
}
console.log("test57 ok");
