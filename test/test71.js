// Permanent stress test for livestock counts (fishlogic.js, pure functions on todo-shaped lists).
// The rule ("oracle"): one animal row on one tank = a replay of the surviving log entries of that row in date order
// (same date: in the order typed, by ts) from the row's baseline: a Count sets the number, Added / Birth add,
// Loss / Sale subtract, never below 0. A row with no baseline starts at 0. A Loss / Sale dated before there were
// enough animals at that date (by this replay) is refused. Moves are a Loss on the source tank and an Added on the
// destination, both dated with the move. The oracle is kept from this file's own record of entries (never from fx).
// Checks: 1 random histories (every step), 2 typing order, 3 delete then re-add, 4 baseline, 5 review item cases, 6-20 later review repros.
// Deterministic (seeded); on failure prints the check, seed and a shrunk step list, then exits 1.
const FL = require("../app/www/fishlogic.js");
const J = JSON.stringify;
const TZ = -420, NOW0 = Date.UTC(2026, 11, 15, 19, 0, 0); // 2026-12-15 12:00 in Phoenix
const dateAgo = (k) => FL.localDate(NOW0 - k * 864e5, TZ);
const NAMES = ["Neon", "Guppy", "Rili"], TANKS = ["a", "b"];

function mulberry32(a) { return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const mkRng = (seed) => { const r = mulberry32(seed); const ri = (n) => Math.floor(r() * n); return { r, ri, pick: (a) => a[ri(a.length)], shuffle: (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = ri(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; } }; };

const rec = (d) => ({ uid: "t" + d.id, summary: d.name, status: "needs_action", description: J(d) });
function applyOps(L, ops, st) { // add / update / remove by uid, new uids for adds
  for (const o of ops) {
    if (o.op === "add") L[o.list].push({ uid: "n" + st.n++, summary: o.summary, status: "needs_action", description: o.description });
    else if (o.op === "remove") L[o.list] = L[o.list].filter((x) => x.uid !== o.uid);
    else { const it = L[o.list].find((x) => x.uid === o.uid); if (!it) throw new Error("op points at a missing item"); it.description = o.description; }
  }
}

// ---- the oracle ----
const byTime = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.ts - b.ts);
// replay the entries of one row; `cand` (one of them) gets its "before" recorded
function replay(es, base = 0, cand = null) {
  let c = base, before = null;
  for (const e of es.slice().sort(byTime)) {
    if (e === cand) before = c;
    if (e.type === "count") c = e.count; else if (e.type === "added" || e.type === "birth") c += e.count; else c = Math.max(0, c - e.count);
  }
  return { final: c, before };
}
const rowEs = (entries, tank, row) => entries.filter((e) => e.tank === tank && e.row === row);

// ---- a run: a script of steps against fresh lists ----
// steps: {k:"log",ref,tank,type,what,count,ago} | {k:"move",ref,from,to,what,count,ago} | {k:"del",target}
// refs of a move are ref+"o" (source Loss) and ref+"i" (destination Added)
const desc = (s) => s.k === "log" ? `${s.type} ${s.tank}/${s.what} x${s.count} ${s.ago}d ago [${s.ref}]` : s.k === "move" ? `move ${s.from}->${s.to} ${s.what} x${s.count} ${s.ago}d ago [${s.ref}]` : `delete [${s.target}]`;
function run(script, o = {}) {
  const verifyEach = o.verifyEach !== false;
  const L = { tanks: TANKS.map((id) => rec({ id, name: "Tank " + id.toUpperCase(), group: "Fish", livestock: [], updated: 1, v: 1 })), log: [], supplies: [], deleted: [] };
  const st = { n: 0 }, refs = {}, entries = [];
  let clock = NOW0, refused = 0, err = null;
  const tank = (id) => JSON.parse(L.tanks.find((x) => JSON.parse(x.description).id === id).description);
  const hasRow = (t, name) => (tank(t).livestock || []).some((x) => String(x.name).toLowerCase() === name.toLowerCase());
  const stored = (t, name) => { const r = (tank(t).livestock || []).find((x) => String(x.name).toLowerCase() === name.toLowerCase()); return r ? Number(r.count) || 0 : 0; };
  const verify = (i) => {
    for (const t of TANKS) for (const row of NAMES) {
      const want = replay(rowEs(entries, t, row)).final, got = stored(t, row);
      if (want !== got) return `after step ${i} (${desc(script[i])}): tank ${t} ${row} stored ${got}, oracle ${want}`;
    }
    return null;
  };
  for (let i = 0; i < script.length && !err; i++) {
    const s = script[i], now = (clock += 1000), opt = { now, tz: TZ };
    try {
      if (s.k === "log") {
        if (s.type === "birth" && !hasRow(s.tank, s.what)) continue; // a Birth needs an animal row to exist (it never makes one)
        const date = dateAgo(s.ago), cand = { tank: s.tank, row: s.what, type: s.type, count: s.count, date, ts: now };
        const sub = s.type === "loss" || s.type === "sale";
        if (sub && !hasRow(s.tank, s.what)) continue; // a Loss / Sale for an animal the tank doesn't have changes nothing (logged as before)
        const expectRefuse = sub && replay(rowEs(entries, s.tank, s.what).concat(cand), 0, cand).before < s.count;
        const args = { tank: s.tank, type: s.type, what: s.what, count: s.count, date };
        if (!sub && !hasRow(s.tank, s.what)) args.as_new = true;
        const r = FL.fishLog(L, args, opt);
        if (r.result.ok === expectRefuse) err = `step ${i} (${desc(s)}): ${expectRefuse ? "should have been refused (not enough animals at that date)" : "was refused: " + r.result.error}`;
        else if (r.result.ok) { applyOps(L, r.ops, st); cand.id = r.result.id; entries.push(cand); refs[s.ref] = cand; } else refused++;
      } else if (s.k === "move") {
        const date = dateAgo(s.ago), out = { tank: s.from, row: s.what, type: "loss", count: s.count, date, ts: now }, inn = { tank: s.to, row: s.what, type: "added", count: s.count, date, ts: now };
        const expectRefuse = replay(rowEs(entries, s.from, s.what).concat(out), 0, out).before < s.count;
        const r = FL.fishMove(L, { from: s.from, to: s.to, what: s.what, count: s.count, date }, opt);
        if (r.result.ok === expectRefuse) err = `step ${i} (${desc(s)}): ${expectRefuse ? "should have been refused (not enough animals at that date)" : "was refused: " + r.result.error}`;
        else if (r.result.ok) { applyOps(L, r.ops, st); out.id = r.result.ids[0]; inn.id = r.result.ids[1]; entries.push(out, inn); refs[s.ref + "o"] = out; refs[s.ref + "i"] = inn; } else refused++;
      } else {
        const e = refs[s.target];
        if (!e) continue; // that step was refused or already deleted
        const r = FL.fishLogRemove(L, { id: e.id }, opt);
        if (!r.result.ok) err = `step ${i} (${desc(s)}): delete failed: ${r.result.error}`;
        else { applyOps(L, r.ops, st); entries.splice(entries.indexOf(e), 1); delete refs[s.target]; }
      }
      if (!err && verifyEach) err = verify(i);
    } catch (x) { err = `step ${i} (${desc(s)}): threw ${x && x.message}`; }
  }
  if (!err && !verifyEach && script.length) err = verify(script.length - 1);
  return { err, refused, entries, refs, stored, L };
}
// drop steps while the run still fails
function shrink(script, o) {
  let cur = script.slice(), changed = true;
  while (changed) { changed = false; for (let i = cur.length - 1; i >= 0; i--) { const t = cur.slice(0, i).concat(cur.slice(i + 1)); if (run(t, o).err) { cur = t; changed = true; } } }
  return cur;
}
const failures = [];
function fail(check, seed, script, o) {
  const min = shrink(script, o), r = run(min, o);
  failures.push(`FAIL ${check} seed ${seed}: ${r.err}\n  minimal steps:\n` + min.map((s, i) => `    ${i}. ${desc(s)}`).join("\n"));
}

// ---- generators ----
const TYPES = ["added", "added", "added", "birth", "loss", "loss", "sale", "count"];
function genStep(R, ref, keys) {
  const x = R.ri(100);
  if (x < 14 && keys.length) return { k: "del", target: R.pick(keys) };
  if (x < 28) { const from = R.pick(TANKS); return { k: "move", ref, from, to: TANKS.find((t) => t !== from), what: R.pick(NAMES), count: 1 + R.ri(5), ago: R.ri(31) }; }
  const type = R.pick(TYPES);
  return { k: "log", ref, tank: R.pick(TANKS), type, what: R.pick(NAMES), count: type === "count" ? R.ri(13) : type === "added" || type === "birth" ? 1 + R.ri(8) : 1 + R.ri(4), ago: R.ri(31) };
}
function genScript(R, n, noDel) {
  const out = [], keys = [];
  for (let i = 0; i < n; i++) {
    const s = genStep(R, "r" + i, noDel ? [] : keys);
    if (s.k === "del") { out.push(s); keys.splice(keys.indexOf(s.target), 1); continue; }
    out.push(s); if (s.k === "log") keys.push(s.ref); else keys.push(s.ref + "o", s.ref + "i");
  }
  return out;
}

// ---- 1: random histories, every row checked after every step ----
for (let seed = 1; seed <= 200 && failures.length < 6; seed++) {
  const script = genScript(mkRng(seed), 60, false);
  if (run(script).err) fail("check 1 (random history)", seed, script, {});
}

// ---- 2: typing order: one row, distinct dates, 10 random orders each ----
for (let seed = 1; seed <= 150 && failures.length < 6; seed++) {
  const R = mkRng(100000 + seed), n = 4 + R.ri(3), agos = R.shuffle([...Array(31).keys()]).slice(0, n);
  const set = agos.map((ago, i) => { const type = R.pick(TYPES); return { k: "log", ref: "e" + i, tank: "a", type, what: "Neon", count: type === "count" ? R.ri(13) : type === "added" || type === "birth" ? 1 + R.ri(8) : 1 + R.ri(4), ago }; });
  for (let o = 0; o < 10; o++) {
    const script = R.shuffle(set), r = run(script);
    if (r.err) { fail("check 2 (typing order)", seed + "/order " + o, script, {}); break; }
    if (!r.refused && r.entries.length === n) { const want = replay(r.entries.filter((e) => e.row === "Neon")).final; if (r.stored("a", "Neon") !== want) { failures.push(`FAIL check 2 seed ${seed}/order ${o}: final ${r.stored("a", "Neon")} != oracle ${want}`); break; } }
  }
}

// ---- 3: delete one entry, log it again with the same date / type / count ----
for (let seed = 1; seed <= 100 && failures.length < 6; seed++) {
  const R = mkRng(200000 + seed), hist = genScript(R, 25, true), first = run(hist, { verifyEach: false });
  if (first.err) { fail("check 3 (history before the delete)", seed, hist, { verifyEach: false }); continue; }
  const cands = hist.filter((s) => s.k === "log" && first.refs[s.ref]);
  if (!cands.length) continue;
  const t = R.pick(cands), script = hist.concat([{ k: "del", target: t.ref }, { ...t, ref: "again" }]);
  if (run(script, { verifyEach: false }).err) fail("check 3 (delete then re-add)", seed, script, { verifyEach: false });
}

// ---- 4: a baseline row (typed in Edit Tank, no entries): entries logged after it apply on top, whatever their date ----
{
  const L = { tanks: [rec({ id: "a", name: "Tank A", group: "Fish", livestock: [{ name: "Neon", count: 20 }], updated: 1, v: 1 })], log: [], supplies: [], deleted: [] };
  const st = { n: 0 }; let clock = NOW0;
  const cnt = () => JSON.parse(L.tanks[0].description).livestock.find((x) => x.name === "Neon").count;
  const log = (a) => { const r = FL.fishLog(L, { tank: "a", what: "Neon", ...a }, { now: (clock += 1000), tz: TZ }); if (r.result.ok) applyOps(L, r.ops, st); return r.result; };
  const step = (what, got, want) => { if (got !== want) failures.push(`FAIL check 4 (baseline): ${what}: got ${J(got)}, expected ${J(want)}`); };
  const a = log({ type: "loss", count: 3, date: dateAgo(1) }); step("Loss 3 yesterday ok", a.ok, true); step("Loss 3 yesterday -> 17", cnt(), 17);
  const d = FL.fishLogRemove(L, { id: a.id }, { now: (clock += 1000), tz: TZ }); if (d.result.ok) applyOps(L, d.ops, st); step("delete -> 20", cnt(), 20);
  const b = log({ type: "loss", count: 5, date: dateAgo(30) }); step("Loss 5 thirty days ago ok", b.ok, true); step("Loss 5 thirty days ago -> 15", cnt(), 15);
}

// ---- 5: item cases from a review ----
{
  const L = (ref, tank, type, what, count, ago) => ({ k: "log", ref, tank, type, what, count, ago });
  const items = [
    ["Count 10 today, Loss 8, Count 2 dated 21 days back -> 2", [L("c1", "a", "count", "Neon", 10, 0), L("l1", "a", "loss", "Neon", 8, 0), L("c2", "a", "count", "Neon", 2, 21)], 2, 0],
    ["Added 5, Count 3 dated 10 days back (8), delete the Added -> 3", [L("a1", "a", "added", "Neon", 5, 0), L("c1", "a", "count", "Neon", 3, 10)], 8, 0, [{ k: "del", target: "a1" }], 3],
    ["Count 6, Added 4 dated 10 days back, delete the Count -> 4", [L("c1", "a", "count", "Neon", 6, 0), L("a1", "a", "added", "Neon", 4, 10)], 6, 0, [{ k: "del", target: "c1" }], 4],
    ["Added 7, Added 6, Sale 13, delete first Added, delete Sale -> 6", [L("a1", "a", "added", "Neon", 7, 0), L("a2", "a", "added", "Neon", 6, 0), L("s1", "a", "sale", "Neon", 13, 0)], 0, 0, [{ k: "del", target: "a1" }, { k: "del", target: "s1" }], 6],
    ["Added 4, Count 10 dated 15 days back -> 14", [L("a1", "a", "added", "Neon", 4, 0), L("c1", "a", "count", "Neon", 10, 15)], 14, 0],
    ["Added 5, Loss 2 dated 10 days back is refused", [L("a1", "a", "added", "Neon", 5, 0), L("l1", "a", "loss", "Neon", 2, 10)], 5, 1],
  ];
  for (const [name, steps, mid, refusals, more, end] of items) {
    const r = run(steps);
    if (r.err) { failures.push(`FAIL check 5 (${name}): ${r.err}`); continue; }
    if (r.refused !== refusals) { failures.push(`FAIL check 5 (${name}): expected ${refusals} refused step(s), got ${r.refused}`); continue; }
    if (name.indexOf("Count 10 today") === 0 || more == null) { if (r.stored("a", "Neon") !== mid) failures.push(`FAIL check 5 (${name}): got ${r.stored("a", "Neon")}`); continue; }
    if (r.stored("a", "Neon") !== mid) { failures.push(`FAIL check 5 (${name}): before the delete got ${r.stored("a", "Neon")}, expected ${mid}`); continue; }
    const r2 = run(steps.concat(more));
    if (r2.err || r2.stored("a", "Neon") !== end) failures.push(`FAIL check 5 (${name}): ${r2.err || "got " + r2.stored("a", "Neon")}`);
  }
}

if (failures.length) { console.log(failures.join("\n")); console.log(`test71 FAILED (${failures.length} failure(s))`); process.exit(1); }
// ---- 6: Edit Tank on a row from before the log rules: the old number becomes the baseline, so deleting the logged Count goes back ----
{
  const st = { n: 1 }, opt = { now: 1797300000000, tz: -420 };
  const L = { tanks: [{ uid: "t", summary: "A", status: "needs_action", description: JSON.stringify({ id: "a", name: "A", livestock: [{ name: "Neon", count: 10 }] }) }], log: [], supplies: [], deleted: [] };
  const go = (r) => { if (!r.result.ok) throw new Error(r.result.error); applyOps(L, r.ops, st); return r.result; };
  go(FL.fishTankUpdate(L, { tank: "a", changes: { livestock: [{ name: "Neon", count: 19 }] } }, opt));
  const c = go(FL.fishLog(L, { tank: "a", type: "count", what: "Neon", count: 19, extra: { hand: true } }, { ...opt, now: opt.now + 1000 }));
  const n = () => JSON.parse(L.tanks[0].description).livestock[0].count;
  if (n() !== 19) failures.push(`FAIL check 6: after Edit Tank ${n()} != 19`);
  go(FL.fishLogRemove(L, { id: c.id }, { ...opt, now: opt.now + 2000 }));
  if (n() !== 10) failures.push(`FAIL check 6: deleting the Edit Tank Count gave ${n()}, expected the old 10`);
}
// ---- 7: Edit Entry moving a Loss to before the animals were added is refused, and nothing changes ----
{
  const st = { n: 1 }, opt = { now: 1797300000000, tz: -420 };
  const L = { tanks: [{ uid: "t", summary: "A", status: "needs_action", description: JSON.stringify({ id: "a", name: "A", livestock: [] }) }], log: [], supplies: [], deleted: [] };
  const go = (r) => { if (!r.result.ok) throw new Error(r.result.error); applyOps(L, r.ops, st); return r.result; };
  go(FL.fishLog(L, { tank: "a", type: "added", what: "Neon", count: 5, as_new: true }, opt));
  const l = go(FL.fishLog(L, { tank: "a", type: "loss", what: "Neon", count: 2 }, { ...opt, now: opt.now + 1000 }));
  const r = FL.fishEdit(L, { id: l.id, changes: { date: "2026-11-01" } }, { ...opt, now: opt.now + 2000 });
  if (r.result.ok || !/^Only 0 Neon On 2026-11-01$/.test(r.result.error)) failures.push(`FAIL check 7: Edit Entry to before the Added: ${JSON.stringify(r.result)}`);
  const ok = FL.fishEdit(L, { id: l.id, changes: { count: 4 } }, { ...opt, now: opt.now + 3000 });
  if (!ok.result.ok) failures.push(`FAIL check 7: a valid edit was refused: ${ok.result.error}`);
  else { applyOps(L, ok.ops, st); const n = JSON.parse(L.tanks[0].description).livestock[0].count; if (n !== 1) failures.push(`FAIL check 7: Loss edited 2 -> 4 gave ${n}, expected 1`); }
}
// ---- 8: Duet round-2 repros ----
{
  const D = (ago) => { const t = new Date(1797300000000 - 7 * 3600000 - ago * 86400000); return t.toISOString().slice(0, 10); };
  const mk = (rows, oldLog = []) => {
    const st = { n: 1 }, L = { tanks: [{ uid: "ta", summary: "A", status: "needs_action", description: JSON.stringify({ id: "a", name: "A", livestock: rows }) }, { uid: "tb", summary: "B", status: "needs_action", description: JSON.stringify({ id: "b", name: "B", livestock: [] }) }],
      log: oldLog.map((d, k) => ({ uid: "o" + k, summary: "old", status: "needs_action", description: JSON.stringify({ tankId: "a", ...d }) })), supplies: [], deleted: [] };
    let now = 1797300000000;
    const go = (f, args) => { const r = f(L, args, { now: (now += 1000), tz: -420 }); if (r.result.ok) applyOps(L, r.ops, st); return r.result; };
    const cnt = (tk, nm) => { const r = JSON.parse(L.tanks.find((x) => JSON.parse(x.description).id === tk).description).livestock.find((x) => x.name === nm); return r ? r.count : "none"; };
    return { L, go, cnt };
  };
  const chk = (name, got, want) => { if (got !== want) failures.push(`FAIL check 8 (${name}): ${JSON.stringify(got)} != ${JSON.stringify(want)}`); };
  const old = () => [{ id: "oA", type: "added", what: "Neon", count: 5, date: D(10), ts: 1 }, { id: "oL", type: "loss", what: "Neon", count: 2, date: D(5), ts: 2 }];
  // 1: older entries stay live after the first touch
  { const x = mk([{ name: "Neon", count: 10 }], old()); x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 1 }); chk("1 first touch", x.cnt("a", "Neon"), 11);
    x.go(FL.fishLogRemove, { id: "oA" }); chk("1 delete old Added", x.cnt("a", "Neon"), 6); }
  { const x = mk([{ name: "Neon", count: 10 }], old()); x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 1 }); x.go(FL.fishEdit, { id: "oA", changes: { count: 3 } }); chk("1 edit old Added", x.cnt("a", "Neon"), 9); }
  { const x = mk([{ name: "Neon", count: 10 }], old()); x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 1 }); x.go(FL.fishEdit, { id: "oL", changes: { tankId: "b" } }); chk("1 old Loss to tank B (refused there: no Neon)", x.cnt("a", "Neon"), 11); }
  { const x = mk([{ name: "Neon", count: 10 }], old()); x.go(FL.fishLog, { tank: "a", type: "count", what: "Neon", count: 3, date: D(15) }); chk("1 backdated Count first touch", x.cnt("a", "Neon"), 6); }
  // 2: a rename keeps the history
  { const x = mk([]); x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 10, as_new: true }); x.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 3 });
    const rows = JSON.parse(x.L.tanks[0].description).livestock.map((r) => ({ ...r, name: "Neon Prime", renamedFrom: "Neon" }));
    x.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: rows } }); chk("2 renamed keeps 7", x.cnt("a", "Neon Prime"), 7);
    const r = x.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon Prime", count: 1 }); chk("2 loss after rename ok", r.ok, true); chk("2 then 6", x.cnt("a", "Neon Prime"), 6); }
  // 3 + 8: Edit Entry to another animal / tank makes the row there, and the emptied made row goes
  { const x = mk([]); const ad = x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 5, as_new: true });
    x.go(FL.fishEdit, { id: ad.id, changes: { what: "Guppy" } }); chk("3 Guppy made", x.cnt("a", "Guppy"), 5); chk("8 Neon row gone", x.cnt("a", "Neon"), "none"); }
  { const x = mk([]); const ad = x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 5, as_new: true });
    x.go(FL.fishEdit, { id: ad.id, changes: { tankId: "b" } }); chk("3 moved to B", x.cnt("b", "Neon"), 5); chk("3 gone from A", x.cnt("a", "Neon"), "none"); }
  { const x = mk([]); x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 5, as_new: true }); const l = x.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 1 });
    chk("3 loss to a tank without the animal is refused", x.go(FL.fishEdit, { id: l.id, changes: { tankId: "b" } }).ok, false); }
  // 6: a removed row's history doesn't come back with a new row of that name
  { const x = mk([]); x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 10, as_new: true });
    x.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [] } }); x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 3, as_new: true }); chk("6 fresh row", x.cnt("a", "Neon"), 3); }
  // 7: a number typed in Edit Tank wins over an entry dated tomorrow
  { const x = mk([]); x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 5, as_new: true, date: D(-1) });
    x.go(FL.fishLog, { tank: "a", type: "count", what: "Neon", count: 10, extra: { hand: true } }); chk("7 hand count", x.cnt("a", "Neon"), 10); }
  // 4: a recount after a sync brings the stored number in line with the merged log
  { const x = mk([]); x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 10, as_new: true });
    const t = JSON.parse(x.L.tanks[0].description); t.livestock[0].count = 15; x.L.tanks[0].description = JSON.stringify(t); // the newer tank record won the sync
    x.L.log.push({ uid: "s1", summary: "s", status: "needs_action", description: JSON.stringify({ id: "s1", tankId: "a", type: "loss", what: "Neon", count: 2, date: D(0), ts: 1797300100000 }) },
      { uid: "s2", summary: "s", status: "needs_action", description: JSON.stringify({ id: "s2", tankId: "a", type: "added", what: "Neon", count: 5, date: D(0), ts: 1797300100001 }) });
    const r = x.go(FL.fishRecount, {}); chk("4 recount", x.cnt("a", "Neon"), 13); chk("4 says which", (r.changed || []).join(), "A"); }
}
// ---- 9: Duet round-5 repros (rows have a permanent id) ----
{
  const mk = () => {
    const st = { n: 1 }, L = { tanks: [{ uid: "ta", summary: "A", status: "needs_action", description: JSON.stringify({ id: "a", name: "A", livestock: [] }) }, { uid: "tb", summary: "B", status: "needs_action", description: JSON.stringify({ id: "b", name: "B", livestock: [] }) }], log: [], supplies: [], deleted: [] };
    let now = 1797300000000;
    const go = (f, args) => { const r = f(L, args, { now: (now += 1000), tz: -420 }); if (r.result.ok) applyOps(L, r.ops, st); return r.result; };
    const tk = (id) => JSON.parse(L.tanks.find((x) => JSON.parse(x.description).id === id).description);
    const set = (id, t) => { L.tanks.find((x) => JSON.parse(x.description).id === id).description = JSON.stringify(t); };
    const cnt = (id, nm) => { const r = tk(id).livestock.find((x) => x.name === nm); return r ? r.count : "none"; };
    return { L, go, tk, set, cnt };
  };
  const chk = (name, got, want) => { if (got !== want) failures.push(`FAIL check 9 (${name}): ${JSON.stringify(got)} != ${JSON.stringify(want)}`); };
  const seven = (x) => { x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 10, as_new: true }); return x.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 3 }); };
  // 1: a new row with a renamed row's old name doesn't take its history; recount leaves both
  { const x = mk(); seven(x);
    x.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: x.tk("a").livestock.map((r) => ({ ...r, name: "Neon Prime", renamedFrom: "Neon" })) } });
    x.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: x.tk("a").livestock.concat([{ name: "Neon", count: 2 }]) } });
    chk("1 prime", x.cnt("a", "Neon Prime"), 7); chk("1 new neon", x.cnt("a", "Neon"), 2);
    x.go(FL.fishRecount, {}); chk("1 prime after recount", x.cnt("a", "Neon Prime"), 7); chk("1 neon after recount", x.cnt("a", "Neon"), 2);
    x.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 1 }); chk("1 loss hits the new row", x.cnt("a", "Neon"), 1); chk("1 not the old", x.cnt("a", "Neon Prime"), 7); }
  // 2 + 5: a removed row's old entries stay out of a new row with its name; editing or deleting them changes nothing
  { const x = mk(); const l = seven(x);
    x.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [] } });
    chk("5 edit removed row's entry ok", x.go(FL.fishEdit, { id: l.id, changes: { note: "x" } }).ok, true); chk("5 row stays gone", x.cnt("a", "Neon"), "none");
    x.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [{ name: "Neon", count: 4 }] } }); chk("2 new row", x.cnt("a", "Neon"), 4);
    x.go(FL.fishLogRemove, { id: l.id }); chk("2 delete old loss", x.cnt("a", "Neon"), 4);
    x.go(FL.fishRecount, {}); chk("2 recount", x.cnt("a", "Neon"), 4); }
  // 3: a row made on this phone, lost when the other side's tank record won the sync, comes back on recount
  { const x = mk(); x.go(FL.fishLog, { tank: "a", type: "added", what: "Guppy", count: 6, as_new: true });
    const before = x.tk("a").livestock.map((row) => ({ tank: "a", row }));
    const t = x.tk("a"); t.livestock = []; x.set("a", t);
    x.go(FL.fishRecount, { rows: before }); chk("3 row back", x.cnt("a", "Guppy"), 6);
    const y = mk(); y.go(FL.fishLog, { tank: "a", type: "added", what: "Guppy", count: 6, as_new: true });
    const t2 = y.tk("a"); t2.livestock = []; y.set("a", t2); y.go(FL.fishRecount, {}); chk("3 row back without the phone copy", y.cnt("a", "Guppy"), 6);
    const z = mk(); z.go(FL.fishLog, { tank: "a", type: "added", what: "Guppy", count: 6, as_new: true }); z.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [] } });
    z.go(FL.fishRecount, {}); chk("3 removed on purpose stays gone", z.cnt("a", "Guppy"), "none"); }
  // 4: a row the sync left without its base gets the phone's back, and is recounted
  { const x = mk(); seven(x); const before = x.tk("a").livestock.map((row) => ({ tank: "a", row }));
    const t = x.tk("a"); t.livestock = [{ name: "Neon", count: 10 }]; x.set("a", t);
    x.go(FL.fishRecount, { rows: before }); chk("4 recounted", x.cnt("a", "Neon"), 7); chk("4 base back", !!x.tk("a").livestock[0].base, true); }
  // 6: the two halves of a Move have different times
  { const x = mk(); x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 10, as_new: true });
    const m = x.go(FL.fishMove, { from: "A", to: "B", what: "Neon", count: 4 });
    const es = x.L.log.map((i) => JSON.parse(i.description)).filter((e) => (m.ids || []).includes(e.id));
    chk("6 two entries", es.length, 2); chk("6 distinct ts", es.length === 2 && es[0].ts !== es[1].ts, true); chk("6 counts", `${x.cnt("a", "Neon")}/${x.cnt("b", "Neon")}`, "6/4"); }
}
// ---- 10: Duet round-6 repros (ids the same on every device, removals and renames lost in a sync, old entries) ----
{
  const D = (ago) => { const t = new Date(1797300000000 - 7 * 3600000 - ago * 86400000); return t.toISOString().slice(0, 10); };
  const mk = (rows = [], oldLog = [], t0 = 1797300000000) => {
    const st = { n: 1 }, L = { tanks: [{ uid: "ta", summary: "A", status: "needs_action", description: JSON.stringify({ id: "a", name: "A", livestock: rows }) }], log: oldLog.map((d, k) => ({ uid: "o" + k, summary: "old", status: "needs_action", description: JSON.stringify({ tankId: "a", ...d }) })), supplies: [], deleted: [] };
    let now = t0;
    const go = (f, args) => { const r = f(L, args, { now: (now += 1000), tz: -420 }); if (r.result.ok) applyOps(L, r.ops, st); return r.result; };
    const tk = () => JSON.parse(L.tanks[0].description);
    const set = (t) => { L.tanks[0].description = JSON.stringify(t); };
    const cnt = (nm) => { const r = tk().livestock.find((x) => x.name === nm); return r ? r.count : "none"; };
    const names = () => tk().livestock.map((x) => `${x.name} ${x.count}`).join(", ");
    const snap = () => ({ rows: tk().livestock.filter((r) => r.base).map((row) => ({ tank: "a", row })), gone: tk().gone ? { a: tk().gone } : {} });
    const copy = () => JSON.parse(JSON.stringify(L));
    return { L, go, tk, set, cnt, names, snap, copy };
  };
  // two devices from one starting point; the log merges, the tank record of `win` wins; then the phone's recount
  const sync = (phone, dash, win) => {
    const ids = new Set(phone.L.log.map((x) => JSON.parse(x.description).id));
    for (const it of dash.L.log) if (!ids.has(JSON.parse(it.description).id)) phone.L.log.push(it);
    const before = phone.snap(); if (win === "dash") phone.set(dash.tk());
    phone.go(FL.fishRecount, before);
  };
  const two = (rows, oldLog) => [mk(rows, oldLog), mk(rows, oldLog, 1797300000500)]; // the dashboard's clock is half a second off
  const chk = (name, got, want) => { if (got !== want) failures.push(`FAIL check 10 (${name}): ${JSON.stringify(got)} != ${JSON.stringify(want)}`); };
  const oldAdd = () => [{ id: "oA", type: "added", what: "Neon", count: 5, date: D(10), ts: 1 }];
  // 1: an old row touched on both devices before a sync
  { const [p, d] = two([{ name: "Neon", count: 10 }]); p.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 3 }); d.go(FL.fishLog, { tank: "a", type: "sale", what: "Neon", count: 2 });
    sync(p, d, "dash"); chk("1 both touched", p.names(), "Neon 5"); }
  // 2: a rename lost in a sync
  { const [p, d] = two([{ name: "Neon", count: 10 }]); p.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 3 });
    p.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: p.tk().livestock.map((r) => ({ ...r, name: "Neon Prime", renamedFrom: "Neon" })) } });
    d.go(FL.fishTankUpdate, { tank: "a", changes: { wcDays: 3 } }); sync(p, d, "dash"); chk("2 rename kept", p.names(), "Neon Prime 7"); }
  // 3: a removal lost in a sync
  { const [p, d] = two([{ name: "Neon", count: 10 }]); p.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 3 });
    p.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [] } }); d.go(FL.fishTankUpdate, { tank: "a", changes: { wcDays: 3 } }); sync(p, d, "dash"); chk("3 removal kept", p.names(), ""); }
  // 4: rename plus a new row with the old name in one save (the card sends the new row as fresh)
  { const x = mk(); x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 10, as_new: true }); x.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 3 });
    x.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [...x.tk().livestock.map((r) => ({ ...r, name: "Neon Prime", renamedFrom: "Neon" })), { name: "Neon", count: 2, fresh: true }] } });
    chk("4 after save", x.names(), "Neon Prime 7, Neon 2"); x.go(FL.fishRecount, {}); chk("4 after recount", x.names(), "Neon Prime 7, Neon 2"); }
  // 5: Edit Entry What on an old entry moves it, touched first or not
  for (const touched of [true, false]) {
    const x = mk([{ name: "Neon", count: 10 }, { name: "Guppy", count: 3 }], oldAdd());
    if (touched) x.go(FL.fishLog, { tank: "a", type: "count", what: "Neon", count: 10 });
    x.go(FL.fishEdit, { id: "oA", changes: { what: "Guppy" } }); chk(`5 what (touched ${touched})`, x.names(), touched ? "Neon 10, Guppy 8" : "Neon 5, Guppy 8");
    x.go(FL.fishRecount, {}); chk(`5 after recount (touched ${touched})`, x.names(), touched ? "Neon 10, Guppy 8" : "Neon 5, Guppy 8"); }
  // 6: swapping names after a voice entry (no rid)
  { const x = mk([{ name: "Neon", count: 10, base: { rid: "r-a-neon", n: 10, ids: [], own: [] } }, { name: "Guppy", count: 8, base: { rid: "r-a-guppy", n: 8, ids: [], own: [] } }],
      [{ id: "v1", type: "loss", what: "Neon", count: 2, date: D(0), ts: 1797300000500 }]);
    const t = x.tk(); t.livestock[0].count = 8; x.set(t); // the voice script took 2 off
    x.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: x.tk().livestock.map((r) => ({ ...r, name: r.name === "Neon" ? "Guppy" : "Neon", renamedFrom: r.name })) } });
    chk("6 swapped", x.names(), "Guppy 8, Neon 8"); x.go(FL.fishRecount, {}); chk("6 after recount", x.names(), "Guppy 8, Neon 8"); }
  // 7: a removed row's old entries stay out of a row voice makes later
  { const x = mk([{ name: "Neon", count: 10 }], oldAdd()); x.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 1 });
    x.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [] } });
    const t = x.tk(); t.livestock = [{ name: "Neon", count: 3 }]; x.set(t); x.L.log.push({ uid: "v", summary: "v", status: "needs_action", description: JSON.stringify({ id: "v2", tankId: "a", type: "added", what: "Neon", count: 3, date: D(3), ts: 1797300050000 }) });
    x.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 1 }); chk("7 voice row", x.cnt("Neon"), 2);
    x.go(FL.fishLogRemove, { id: "oA" }); chk("7 delete old Added", x.cnt("Neon"), 2); x.go(FL.fishRecount, {}); chk("7 recount", x.cnt("Neon"), 2); }
  // 8: the same new kind made on both devices merges
  { const [p, d] = two([]); p.go(FL.fishLog, { tank: "a", type: "added", what: "Molly", count: 6, as_new: true }); d.go(FL.fishLog, { tank: "a", type: "added", what: "Molly", count: 4, as_new: true });
    sync(p, d, "dash"); chk("8 one Molly row", p.names(), "Molly 10"); }
  // 9: removing and re-adding a name in one save is the same as two saves
  for (const one of [true, false]) {
    const x = mk(); x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 10, as_new: true }); x.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 3 });
    if (!one) x.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [] } });
    x.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [{ name: "Neon", count: 4, fresh: true }] } });
    const c = x.go(FL.fishLog, { tank: "a", type: "count", what: "Neon", count: 4, extra: { hand: true } }); x.go(FL.fishLogRemove, { id: c.id });
    chk(`9 delete typed Count (one save ${one})`, x.cnt("Neon"), 4); }
}
// ---- 11: Duet round-7 repros ----
{
  const D = (ago) => { const t = new Date(1797300000000 - 7 * 3600000 - ago * 86400000); return t.toISOString().slice(0, 10); };
  const mk = (rows = [], oldLog = [], t0 = 1797300000000, tank = {}) => {
    const st = { n: 1 }, L = { tanks: [{ uid: "ta", summary: "A", status: "needs_action", description: JSON.stringify({ id: "a", name: "A", livestock: rows, ...tank }) }], log: oldLog.map((d, k) => ({ uid: "o" + k, summary: "old", status: "needs_action", description: JSON.stringify({ tankId: "a", ...d }) })), supplies: [], deleted: [] };
    let now = t0;
    const go = (f, args) => { const r = f(L, args, { now: (now += 1000), tz: -420 }); if (r.result.ok) applyOps(L, r.ops, st); return r.result; };
    const tk = () => JSON.parse(L.tanks[0].description);
    const set = (t) => { L.tanks[0].description = JSON.stringify(t); };
    const cnt = (nm) => { const r = tk().livestock.find((x) => x.name === nm); return r ? r.count : "none"; };
    const names = () => tk().livestock.map((x) => `${x.name} ${x.count}`).join(", ");
    const snap = () => ({ rows: tk().livestock.filter((r) => r.base).map((row) => ({ tank: "a", row })), gone: tk().gone ? { a: tk().gone } : {} });
    return { L, go, tk, set, cnt, names, snap };
  };
  // the log merges (deletes on either side win), the tank record of `win` wins, then the phone's recount
  const sync = (p, d, win) => {
    const del = new Set([...p.L.deleted, ...d.L.deleted].map((x) => JSON.parse(x.description).id));
    const ids = new Set(p.L.log.map((x) => JSON.parse(x.description).id));
    for (const it of d.L.log) if (!ids.has(JSON.parse(it.description).id)) p.L.log.push(it);
    p.L.log = p.L.log.filter((x) => !del.has(JSON.parse(x.description).id));
    const before = p.snap(); if (win === "dash") p.set(d.tk());
    return p.go(FL.fishRecount, before);
  };
  const two = (rows, oldLog, tank) => [mk(rows, oldLog, 1797300000000, tank), mk(rows, oldLog, 1797300000500, tank)];
  const chk = (name, got, want) => { if (got !== want) failures.push(`FAIL check 11 (${name}): ${JSON.stringify(got)} != ${JSON.stringify(want)}`); };
  const voice = (x, what, count, type = "added", ago = 0) => x.L.log.push({ uid: "v" + count + what, summary: "v", status: "needs_action", description: JSON.stringify({ id: `ha-v-${what}-${count}`, tankId: "a", type, what, count, date: D(ago), ts: 1797300090000 }) });
  // 1: old rows touched on different devices, the phone's record wins
  { const [p, d] = two([{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }]); d.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 2 }); p.go(FL.fishLog, { tank: "a", type: "loss", what: "Guppy", count: 1 });
    const r = sync(p, d, "phone"); chk("1 counts", p.names(), "Neon 8, Guppy 4"); chk("1 recount said", (r.notes || []).join(), "Recounted Neon In A: 10 → 8"); }
  // 2: a swap lost in a sync
  { const [p, d] = two([{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }]);
    p.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: p.tk().livestock.map((r) => ({ ...r, name: r.name === "Neon" ? "Guppy" : "Neon", renamedFrom: r.name })) } });
    d.go(FL.fishLog, { tank: "a", type: "loss", what: "Guppy", count: 1 }); const r = sync(p, d, "dash");
    chk("2 swap kept", p.names(), "Guppy 10, Neon 4"); chk("2 said", (r.notes || []).length, 2); }
  // 3: names without a-z or 0-9
  { const [p, d] = two([]); p.go(FL.fishLog, { tank: "a", type: "added", what: "ネオン", count: 6, as_new: true }); d.go(FL.fishLog, { tank: "a", type: "added", what: "グッピー", count: 4, as_new: true });
    sync(p, d, "dash"); chk("3a both rows", p.names(), "グッピー 4, ネオン 6"); }
  { const [p, d] = two([{ name: "ネオン", count: 10 }, { name: "グッピー", count: 4 }]); p.go(FL.fishLog, { tank: "a", type: "loss", what: "ネオン", count: 1 }); d.go(FL.fishLog, { tank: "a", type: "loss", what: "グッピー", count: 1 });
    sync(p, d, "dash"); chk("3b both touched", p.names(), "ネオン 9, グッピー 3"); }
  { const [p, d] = two([]); p.go(FL.fishLog, { tank: "a", type: "added", what: "🐟", count: 2, as_new: true }); d.go(FL.fishLog, { tank: "a", type: "added", what: "🐠", count: 3, as_new: true });
    sync(p, d, "dash"); chk("3c emoji", p.names(), "🐠 3, 🐟 2"); }
  // 4 + 8: a name back after a removal, touched on both devices
  { const [p, d] = two([{ name: "Neon", count: 6 }], [{ id: "ha-v6", type: "added", what: "Neon", count: 6, date: D(1), ts: 5 }], { gone: ["r-a-neon"] });
    p.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 1 }); d.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 2 }); sync(p, d, "dash"); chk("4 one row", p.names(), "Neon 3"); }
  { const [p, d] = two([], [], { gone: ["r-a-neon"] }); p.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 4, as_new: true }); d.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 6, as_new: true });
    // made again after a removal, on both devices: two rows (each its own id, so a removal on one side can't take the
    // other's), the total right, and the recount says so (round 8 #3)
    const r = sync(p, d, "dash"); chk("8 two rows, said", `${p.names()} | ${/Brought Back Neon 2/.test((r.notes || []).join())}`, "Neon 6, Neon 2 4 | true"); }
  // 6: an old row whose entries don't add up: a delete on the phone, a Sale on the dashboard
  { const old = [{ id: "oC", type: "count", what: "Neon", count: 10, date: D(10), ts: 1 }, { id: "oS", type: "sale", what: "Neon", count: 3, date: D(5), ts: 2 }];
    const [p, d] = two([{ name: "Neon", count: 4 }], old); p.go(FL.fishLogRemove, { id: "oS" }); chk("6 phone", p.cnt("Neon"), 7);
    d.go(FL.fishLog, { tank: "a", type: "sale", what: "Neon", count: 1 }); sync(p, d, "dash"); chk("6 merged", p.cnt("Neon"), 6); }
  // 7: a removal on the phone, and the other side logged on the row since
  { const [p, d] = two([{ name: "Neon", count: 10 }]); p.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [] } });
    const t = d.tk(); t.livestock[0].count = 13; d.set(t); voice(d, "Neon", 3);
    const r = sync(p, d, "dash"); chk("7 kept from the voice Added", p.names(), "Neon 3"); chk("7 said", /Kept Neon In A/.test((r.notes || []).join()), true); }
  { const [p, d] = two([{ name: "Neon", count: 10 }]); p.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [] } });
    d.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [{ name: "Neon", count: 12 }] } }); d.go(FL.fishLog, { tank: "a", type: "count", what: "Neon", count: 12, extra: { hand: true } });
    sync(p, d, "dash"); chk("7b typed 12 kept", p.names(), "Neon 12"); }
  { const [p, d] = two([{ name: "Neon", count: 10 }]); p.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [] } }); d.go(FL.fishTankUpdate, { tank: "a", changes: { wcDays: 3 } });
    const r = sync(p, d, "dash"); chk("7c nothing since: removed", p.names(), ""); chk("7c said", /Removed Neon In A/.test((r.notes || []).join()), true); }
}
// ---- 12: Duet round-8 repros ----
{
  const D = (ago) => { const t = new Date(1797300000000 - 7 * 3600000 - ago * 86400000); return t.toISOString().slice(0, 10); };
  const mk = (rows = [], oldLog = [], t0 = 1797300000000, tank = {}) => {
    const st = { n: 1 }, L = { tanks: [{ uid: "ta", summary: "A", status: "needs_action", description: JSON.stringify({ id: "a", name: "A", livestock: rows, ...tank }) }], log: oldLog.map((d, k) => ({ uid: "o" + k, summary: "old", status: "needs_action", description: JSON.stringify({ tankId: "a", ...d }) })), supplies: [], deleted: [] };
    let now = t0;
    const go = (f, args, step = 1000) => { const r = f(L, args, { now: (now += step), tz: -420 }); if (r.result.ok) applyOps(L, r.ops, st); return r.result; };
    const tk = () => JSON.parse(L.tanks[0].description);
    const set = (t) => { L.tanks[0].description = JSON.stringify(t); };
    const names = () => tk().livestock.map((x) => `${x.name} ${x.count}`).join(", ");
    const snap = () => ({ rows: tk().livestock.filter((r) => r.base).map((row) => ({ tank: "a", row })), gone: tk().gone ? { a: tk().gone } : {}, goneAt: tk().goneAt ? { a: tk().goneAt } : {} });
    return { L, go, tk, set, names, snap };
  };
  // the log merges (deletes win, an entry on both sides: the newer edit), the tank record of `win` wins, then the phone's recount
  const sync = (p, d, win) => {
    const P = (x) => JSON.parse(x.description);
    const del = new Set([...p.L.deleted, ...d.L.deleted].map((x) => P(x).id));
    for (const it of d.L.log) {
      const e = P(it), k = p.L.log.findIndex((x) => P(x).id === e.id);
      if (k < 0) p.L.log.push(it); else if ((e.updated || 0) > (P(p.L.log[k]).updated || 0)) p.L.log[k] = it;
    }
    p.L.log = p.L.log.filter((x) => !del.has(P(x).id));
    // as sync.js joinGone: the newer tank record wins, with the other side's removed rows added
    const before = p.snap(), w = win === "dash" ? d.tk() : p.tk(), l = win === "dash" ? p.tk() : d.tk();
    const g = [...(w.gone || []), ...(l.gone || []).filter((x) => !(w.gone || []).includes(x))];
    p.set(g.length ? { ...w, gone: g, goneAt: { ...(l.goneAt || {}), ...(w.goneAt || {}) } } : w);
    return p.go(FL.fishRecount, before);
  };
  const two = (rows, oldLog, tank) => [mk(rows, oldLog, 1797300000000, tank), mk(rows, oldLog, 1797300000500, tank)];
  const chk = (name, got, want) => { if (got !== want) failures.push(`FAIL check 12 (${name}): ${JSON.stringify(got)} != ${JSON.stringify(want)}`); };
  // 1: an entry logged before the removal doesn't keep the removed row
  { const [p, d] = two([{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }]); d.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 1 });
    p.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [p.tk().livestock[1]] } }, 60000); d.go(FL.fishTankUpdate, { tank: "a", changes: { wcDays: 3 } }, 120000);
    const r = sync(p, d, "dash"); chk("1 removed", p.names(), "Guppy 5"); chk("1 said", /Removed Neon In A/.test((r.notes || []).join()), true); }
  // 2: remove Guppy and rename Neon to Guppy in one save
  { const x = mk([{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }], [{ id: "ha-g2", type: "added", what: "Guppy", count: 2, date: D(3), ts: 3 }]);
    x.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [{ name: "Guppy", count: 10, renamedFrom: "Neon" }] } }); x.go(FL.fishLog, { tank: "a", type: "loss", what: "Guppy", count: 1 });
    chk("2 one device", x.names(), "Guppy 9"); }
  { const [p, d] = two([{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }]);
    p.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [{ name: "Guppy", count: 10, renamedFrom: "Neon" }] } }); d.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 1 });
    sync(p, d, "dash"); const rids = p.tk().livestock.map((r) => r.base && r.base.rid).filter(Boolean); chk("2 synced ids distinct", new Set(rids).size, rids.length); }
  // 3: -2 ids when the devices' gone lists differ
  for (const win of ["dash", "phone"]) {
    const [p, d] = two([], [], { gone: ["r-a-neon"] }); d.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 4, as_new: true }); d.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [] } });
    p.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 6, as_new: true }); sync(p, d, win); chk(`3 ${win} newer`, p.names(), "Neon 6"); }
  // 4: a frozen entry edited on the other side
  { const old = () => [{ id: "oC", type: "count", what: "Neon", count: 10, date: D(10), ts: 1 }, { id: "oS", type: "sale", what: "Neon", count: 3, date: D(5), ts: 2 }];
    for (const [ch, want] of [[{ count: 1 }, "Neon 5"], [{ type: "added" }, "Neon 9"]]) {
      const [p, d] = two([{ name: "Neon", count: 4 }], old()); p.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 1 });
      d.go(FL.fishEdit, { id: "oS", changes: ch }, 60000); sync(p, d, "dash"); chk(`4 edit ${JSON.stringify(ch)}`, p.names(), want); } }
  // 6: emoji names don't share ids
  { const [p, d] = two([]); p.go(FL.fishLog, { tank: "a", type: "added", what: "🐠🐸", count: 2, as_new: true }); d.go(FL.fishLog, { tank: "a", type: "added", what: "🐡🐙", count: 3, as_new: true });
    sync(p, d, "dash"); chk("6 two rows", p.names(), "🐡🐙 3, 🐠🐸 2"); }
  // 7: an undone rename is said
  { const [p, d] = two([{ name: "Neon", count: 10 }]); p.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [{ name: "Tetra", count: 10, renamedFrom: "Neon" }] } });
    d.go(FL.fishLog, { tank: "a", type: "added", what: "Tetra", count: 3, as_new: true }); const r = sync(p, d, "dash");
    chk("7 said", /Kept The Name Neon In A: Tetra Is Taken/.test((r.notes || []).join()), true); }
}
// ---- 13: Duet round-9 repros ----
{
  const D = (ago) => { const t = new Date(1797300000000 - 7 * 3600000 - ago * 86400000); return t.toISOString().slice(0, 10); };
  const mk = (rows = [], oldLog = [], t0 = 1797300000000, tank = {}) => {
    const st = { n: 1 }, L = { tanks: [{ uid: "ta", summary: "A", status: "needs_action", description: JSON.stringify({ id: "a", name: "A", livestock: rows, ...tank }) }], log: oldLog.map((d, k) => ({ uid: "o" + k, summary: "old", status: "needs_action", description: JSON.stringify({ tankId: "a", ...d }) })), supplies: [], deleted: [] };
    let now = t0;
    const go = (f, args, step = 1000) => { const r = f(L, args, { now: (now += step), tz: -420 }); if (r.result.ok) applyOps(L, r.ops, st); return r.result; };
    const tk = () => JSON.parse(L.tanks[0].description);
    const set = (t) => { L.tanks[0].description = JSON.stringify(t); };
    const names = () => tk().livestock.map((x) => `${x.name} ${x.count}`).join(", ");
    const snap = () => ({ rows: tk().livestock.filter((r) => r.base).map((row) => ({ tank: "a", row })), gone: tk().gone ? { a: tk().gone } : {}, goneAt: tk().goneAt ? { a: tk().goneAt } : {} });
    return { L, go, tk, set, names, snap };
  };
  // the log merges (deletes win, an entry on both sides: the newer edit), the tank record of `win` wins, then the phone's recount
  const sync = (p, d, win) => {
    const P = (x) => JSON.parse(x.description);
    const del = new Set([...p.L.deleted, ...d.L.deleted].map((x) => P(x).id));
    for (const it of d.L.log) {
      const e = P(it), k = p.L.log.findIndex((x) => P(x).id === e.id);
      if (k < 0) p.L.log.push(it); else if ((e.updated || 0) > (P(p.L.log[k]).updated || 0)) p.L.log[k] = it;
    }
    p.L.log = p.L.log.filter((x) => !del.has(P(x).id));
    // as sync.js joinGone: the newer tank record wins, with the other side's removed rows added
    const before = p.snap(), w = win === "dash" ? d.tk() : p.tk(), l = win === "dash" ? p.tk() : d.tk();
    const g = [...(w.gone || []), ...(l.gone || []).filter((x) => !(w.gone || []).includes(x))];
    p.set(g.length ? { ...w, gone: g, goneAt: { ...(l.goneAt || {}), ...(w.goneAt || {}) } } : w);
    return p.go(FL.fishRecount, before);
  };
  const two = (rows, oldLog, tank) => [mk(rows, oldLog, 1797300000000, tank), mk(rows, oldLog, 1797300000500, tank)];
  const chk = (name, got, want) => { if (got !== want) failures.push(`FAIL check 13 (${name}): ${JSON.stringify(got)} != ${JSON.stringify(want)}`); };
  const D9 = (ago) => { const t = new Date(1797300000000 - 7 * 3600000 - ago * 86400000); return t.toISOString().slice(0, 10); };
  // 1: rows re-added in Edit Tank on both devices get their own ids; the dashboard removing its own doesn't take the phone's
  for (const win of ["dash", "phone"]) {
    const [p, d] = two([{ name: "Guppy", count: 5 }], [], { gone: ["r-a-neon"] });
    // (as the card does: the new row's number is also logged as a Count)
    p.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [{ name: "Guppy", count: 5 }, { name: "Neon", count: 6, fresh: true }] } }); p.go(FL.fishLog, { tank: "a", type: "count", what: "Neon", count: 6, extra: { hand: true } });
    d.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [{ name: "Guppy", count: 5 }, { name: "Neon", count: 2, fresh: true }] } }); d.go(FL.fishLog, { tank: "a", type: "count", what: "Neon", count: 2, extra: { hand: true } });
    d.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [{ name: "Guppy", count: 5 }] } }, 60000);
    sync(p, d, win); chk(`1 ${win} newer`, p.names().split(", ").filter((x) => /^Neon/.test(x)).join(), "Neon 6"); }
  // 2: an old frozen Count edited (number or date) on the other side
  // (the phone logs a Loss and syncs, so both sides have the row frozen; then the dashboard edits the old Count; the phone logs last, so its tank record, with the old Count still frozen, wins)
  // (the row's history doesn't add up: Count 10, Sale 3 = 7 but the row had 4, so 3 are missing without an entry. The row
  // keeps that −3 (base.off) until a newer Count: the old Count edited to 12 gives 12 − 3 − 1 + 1 − 3 = 6; moved to today,
  // after everything, it sets the number: 10 − 1 + 1 = 10)
  for (const [ch, want] of [[{ count: 12 }, 6], [{ date: D9(0) }, 10]]) {
    const old = [{ id: "oC", type: "count", what: "Neon", count: 10, date: D9(10), ts: 1 }, { id: "oS", type: "sale", what: "Neon", count: 3, date: D9(5), ts: 2 }];
    const [p, d] = two([{ name: "Neon", count: 4 }], old); p.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 1 });
    d.L.tanks = JSON.parse(JSON.stringify(p.L.tanks)); d.L.log = JSON.parse(JSON.stringify(p.L.log)); // the first sync
    d.go(FL.fishEdit, { id: "oC", changes: ch }, 60000); p.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 1 }, 120000);
    sync(p, d, "phone"); chk(`2 frozen Count edited ${JSON.stringify(ch)}`, JSON.parse(p.L.tanks[0].description).livestock.find((r) => r.name === "Neon").count, want); }
  // 3: a lone Loss logged after the removal doesn't bring the row back
  { const [p, d] = two([{ name: "Neon", count: 10 }]); p.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [] } });
    d.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 1 }, 60000); const r = sync(p, d, "dash");
    chk("3 stays removed", p.names(), ""); chk("3 said", /Removed Neon In A/.test((r.notes || []).join()), true); }
  // 5: Edit Entry gives a removed row's entry another animal: it counts there
  { const x = mk([{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }]); const a1 = x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 3 });
    x.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: [{ name: "Guppy", count: 5 }] } });
    x.go(FL.fishEdit, { id: a1.id, changes: { what: "Guppy" } }); chk("5 retargeted entry counts", x.names(), "Guppy 8"); }
}
// ---- 14: Duet round J / K repros (upgrade from the old build, voice names) ----
{
  const D = (ago) => { const t = new Date(1797300000000 - 7 * 3600000 - ago * 86400000); return t.toISOString().slice(0, 10); };
  const mk = (rows = [], oldLog = []) => {
    const st = { n: 1 }, L = { tanks: [{ uid: "ta", summary: "A", status: "needs_action", description: JSON.stringify({ id: "a", name: "A", livestock: rows }) }], log: oldLog.map((d, k) => ({ uid: "o" + k, summary: "old", status: "needs_action", description: JSON.stringify({ tankId: "a", ...d }) })), supplies: [], deleted: [] };
    let now = 1797300000000;
    const go = (f, args, step = 1000) => { const r = f(L, args, { now: (now += step), tz: -420 }); if (r.result.ok) applyOps(L, r.ops, st); return r.result; };
    const tk = () => JSON.parse(L.tanks[0].description);
    const n = (name) => (tk().livestock.find((x) => x.name === name) || {}).count;
    const edit = (fn) => { L.tanks[0].description = JSON.stringify(fn(tk())); };
    return { L, go, tk, n, strip: () => edit((t) => ({ ...t, livestock: t.livestock.map((x) => ({ name: x.name, count: x.count })) })), setCount: (name, c) => edit((t) => ({ ...t, livestock: t.livestock.map((x) => (x.name === name ? { ...x, count: c } : x)) })) };
  };
  const chk = (name, got, want) => { if (got !== want) failures.push(`FAIL check 14 (${name}): ${JSON.stringify(got)} != ${JSON.stringify(want)}`); };
  // J2: a row without a base whose id other entries already carry (an old phone's Edit Tank dropped it): they count once
  { const x = mk([{ name: "Neon", count: 10 }]); x.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 1 }); x.strip();
    x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 1 }); chk("J2 after Added", x.n("Neon"), 10);
    x.go(FL.fishRecount, { rows: [], gone: {} }); chk("J2 after recount", x.n("Neon"), 10); }
  // J3: deleting the old Edit Tank Count goes back to the number before it
  { const x = mk([{ name: "Guppy", count: 30 }], [{ id: "oC", type: "count", what: "Guppy", count: 30, date: D(5), ts: 1, note: "Changed in Edit Tank (was 27)" }]);
    x.go(FL.fishLogRemove, { id: "oC" }); chk("J3 delete Count (was 27)", x.n("Guppy"), 27); }
  { const x = mk([{ name: "Guppy", count: 30 }], [{ id: "oA", type: "added", what: "Guppy", count: 2, date: D(9), ts: 1 }, { id: "oC", type: "count", what: "Guppy", count: 30, date: D(5), ts: 2, fx: { tank: "a", row: "Guppy", to: 30, from: 25 } }]);
    x.go(FL.fishLogRemove, { id: "oC" }); chk("J3 delete Count (fx.from)", x.n("Guppy"), 25); }
  { const x = mk([{ name: "Guppy", count: 30 }], [{ id: "oC", type: "count", what: "Guppy", count: 30, date: D(5), ts: 1 }]);
    x.go(FL.fishLogRemove, { id: "oC" }); chk("J3 unknown start stays 30", x.n("Guppy"), 30); }
  // J4: a later Count set the number: deleting or editing an older entry doesn't change it
  for (const how of ["delete", "count", "date"]) {
    const old = [{ id: "oA", type: "added", what: "Neon", count: 15, date: D(30), ts: 1 }, { id: "oC", type: "count", what: "Neon", count: 25, date: D(20), ts: 2 }, { id: "oS", type: "added", what: "Neon", count: 6, date: D(10), ts: 3 }];
    const x = mk([{ name: "Neon", count: 33 }], old); // 33, not the 31 its history gives: the row is frozen
    if (how === "delete") x.go(FL.fishLogRemove, { id: "oA" }); else if (how === "count") x.go(FL.fishEdit, { id: "oA", changes: { count: 14 } }); else x.go(FL.fishEdit, { id: "oA", changes: { date: D(25) } });
    chk(`J4 ${how} before a Count`, x.n("Neon"), 33);
    x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 1 }); chk(`J4 ${how} then Added`, x.n("Neon"), 34); }
  // J5 / K3: an entry without a row id or name is matched by the loose name
  { const x = mk([{ name: "Neon Tetra", count: 28 }]); x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon Tetra", count: 2 });
    x.L.log.push({ uid: "v1", summary: "voice", status: "needs_action", description: JSON.stringify({ id: "v1", tankId: "a", type: "loss", what: "neon", count: 1, date: D(0), ts: 1797300009000, source: "ha" }) }); x.setCount("Neon Tetra", 29);
    x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon Tetra", count: 1 }); chk("J5 voice loose name counts", x.n("Neon Tetra"), 30); }
  // J6: Edit Entry on an old entry whose name is loose or unknown: count and date save
  { const x = mk([{ name: "Cardinal Tetra", count: 10 }, { name: "Guppy", count: 5 }], [{ id: "c1", type: "loss", what: "Cardinals", count: 1, date: D(30), ts: 1 }, { id: "g1", type: "sale", what: "guppies", count: 2, price: 8, date: D(20), ts: 2 }, { id: "p1", type: "loss", what: "Platypus", count: 1, date: D(9), ts: 3 }]);
    const r1 = x.go(FL.fishEdit, { id: "c1", changes: { count: 2 } }); chk("J6 Cardinals count saved", r1.ok, true); chk("J6 Cardinal Tetra", x.n("Cardinal Tetra"), 9);
    const r2 = x.go(FL.fishEdit, { id: "g1", changes: { date: D(21) } }); chk("J6 guppies date saved", r2.ok, true);
    const r3 = x.go(FL.fishEdit, { id: "p1", changes: { date: D(10), count: 3 } }); chk("J6 unknown name saved", r3.ok, true); }
  // K1: a recount that moves a number says so
  { const x = mk([{ name: "Neon", count: 10 }]); x.go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 1 });
    const rid = x.tk().livestock[0].base.rid;
    x.L.log.push({ uid: "z", summary: "other device", status: "needs_action", description: JSON.stringify({ id: "z1", tankId: "a", type: "added", what: "Neon", count: 3, rid, row: "Neon", date: D(0), ts: 1797300009000, fx: { tank: "a" } }) });
    const r = x.go(FL.fishRecount, { rows: [], gone: {} }); chk("K1 note", /Recounted Neon In A: 11 → 14/.test((r.notes || []).join()), true); }
  // K5: a loose "neon" goes to the first row containing it, as the Home Assistant voice script does (parity: the app
  // picks the row voice would have picked, so old voice entries are counted and taken back on the row they changed)
  { const x = mk([{ name: "Black Neon Tetra", count: 5 }, { name: "Neon Tetra", count: 8 }]); x.go(FL.fishLog, { tank: "a", type: "loss", what: "neon", count: 1 });
    chk("K5 Neon Tetra", x.n("Neon Tetra"), 8); chk("K5 Black Neon Tetra", x.n("Black Neon Tetra"), 4); }
  // K6: an impossible date is refused
  { const x = mk([{ name: "Neon", count: 10 }]); const r = x.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 1, date: "2026-02-30" });
    chk("K6 refused", r.ok, false); chk("K6 message", r.error, "⚠️ Not A Real Date: 2026-02-30"); chk("K6 unchanged", x.n("Neon"), 10); }
}
// ---- 15: Duet R3 repros ----
{
  const chk = (name, got, want) => { if (got !== want) failures.push(`FAIL check 15 (${name}): ${JSON.stringify(got)} != ${JSON.stringify(want)}`); };
  const mk = (rows, log) => {
    const st = { n: 1 }, L = { tanks: [{ uid: "ta", summary: "A", status: "needs_action", description: JSON.stringify({ id: "a", name: "A", livestock: rows }) }],
      log: log.map((d, k) => ({ uid: "o" + k, summary: "old", status: "needs_action", description: JSON.stringify({ tankId: "a", ts: k + 1, ...d }) })), supplies: [], deleted: [] };
    let now = 1797300000000;
    const go = (f, args) => { const r = f(L, args, { now: (now += 1000), tz: -420 }); if (r.result.ok) applyOps(L, r.ops, st); return r.result; };
    const n = (nm) => { const r = JSON.parse(L.tanks[0].description).livestock.find((x) => x.name === nm); return r ? r.count : "none"; };
    return { L, go, n };
  };
  // 1: an old row whose Counts have no "from" keeps following its later Counts (not frozen)
  const hist = () => [{ id: "a1", type: "added", what: "Neon", count: 10, date: "2026-10-01" }, { id: "c1", type: "count", what: "Neon", count: 12, date: "2026-10-10", source: "ha" },
    { id: "l1", type: "loss", what: "Neon", count: 1, date: "2026-10-20" }, { id: "c2", type: "count", what: "Neon", count: 14, date: "2026-11-01", source: "ha" },
    { id: "a2", type: "added", what: "Neon", count: 2, date: "2026-11-10" }, { id: "l2", type: "loss", what: "Neon", count: 1, date: "2026-11-20" }];
  { const x = mk([{ name: "Neon", count: 15 }], hist()); x.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 1, date: "2026-10-31" }); chk("1 Loss before the last Count", x.n("Neon"), 15); }
  { const x = mk([{ name: "Neon", count: 15 }], hist()); x.go(FL.fishLog, { tank: "a", type: "count", what: "Neon", count: 40, date: "2026-10-25" }); chk("1 Count before the last Count", x.n("Neon"), 15); }
  { const x = mk([{ name: "Neon", count: 15 }], hist()); x.go(FL.fishLogRemove, { id: "a2" }); chk("1 delete after the last Count", x.n("Neon"), 13); }
  // 2: an old voice "neon" took from the first row containing it (as the voice script does); deleting it gives them back there
  { const x = mk([{ name: "Black Neon Tetra", count: 10 }, { name: "Neon Tetra", count: 20 }], [{ id: "v1", type: "added", what: "Black Neon Tetra", count: 12, date: "2026-10-01" }, { id: "v0", type: "added", what: "Neon Tetra", count: 20, date: "2026-10-01" }, { id: "v2", type: "loss", what: "neon", count: 2, date: "2026-11-01", source: "ha" }]);
    x.go(FL.fishLogRemove, { id: "v2" }); chk("2 Black Neon back", x.n("Black Neon Tetra"), 12); chk("2 Neon Tetra unchanged", x.n("Neon Tetra"), 20); }
  // 3: Edit Entry on an old Count no row matches doesn't make a row
  { const x = mk([{ name: "Corydoras", count: 4 }], [{ id: "k1", type: "count", what: "cory 6", count: 6, date: "2026-11-01", source: "ha" }]);
    x.go(FL.fishEdit, { id: "k1", changes: { date: "2026-11-02" } }); chk("3 no new row", JSON.parse(x.L.tanks[0].description).livestock.map((r) => r.name).join(), "Corydoras"); }
  // 4: a count written as text stays through Added, and comes back when a Count on it is deleted
  { const x = mk([{ name: "Cherry Shrimp", count: "lots" }], []); x.go(FL.fishLog, { tank: "a", type: "added", what: "Cherry Shrimp", count: 5 }); chk("4 Added on lots", x.n("Cherry Shrimp"), "lots");
    const c = x.go(FL.fishLog, { tank: "a", type: "count", what: "Cherry Shrimp", count: 40 }); chk("4 Count gives a number", x.n("Cherry Shrimp"), 40);
    x.go(FL.fishLogRemove, { id: c.id }); chk("4 deleting the Count brings lots back", x.n("Cherry Shrimp"), "lots"); }
}
// ---- 16: Duet R4 repros ----
{
  const chk = (name, got, want) => { if (got !== want) failures.push(`FAIL check 16 (${name}): ${JSON.stringify(got)} != ${JSON.stringify(want)}`); };
  const mk = (rows, log) => {
    const st = { n: 1 }, L = { tanks: [{ uid: "ta", summary: "A", status: "needs_action", description: JSON.stringify({ id: "a", name: "A", livestock: rows }) }],
      log: log.map((d, k) => ({ uid: "o" + k, summary: "old", status: "needs_action", description: JSON.stringify({ tankId: "a", ts: k + 1, ...d }) })), supplies: [], deleted: [] };
    let now = 1797300000000;
    const go = (f, args) => { const r = f(L, args, { now: (now += 1000), tz: -420 }); if (r.result.ok) applyOps(L, r.ops, st); return r.result; };
    const n = (nm) => { const r = JSON.parse(L.tanks[0].description).livestock.find((x) => x.name === nm); return r ? r.count : "none"; };
    return { L, go, n };
  };
  // 1: "lots" with an older Count in its history stays "lots" through a Sale and an Added
  { const x = mk([{ name: "Cherry Shrimp", count: "lots" }], [{ id: "c0", type: "count", what: "Cherry Shrimp", count: 40, date: "2026-10-01" }]);
    x.go(FL.fishLog, { tank: "a", type: "sale", what: "Cherry Shrimp", count: 5, price: 10 }); chk("1 Sale keeps lots", x.n("Cherry Shrimp"), "lots");
    x.go(FL.fishLog, { tank: "a", type: "added", what: "Cherry Shrimp", count: 5 }); chk("1 Added keeps lots", x.n("Cherry Shrimp"), "lots"); }
  // 2: an old voice entry whose word voice didn't match (plural on a two-row tank) changed nothing: deleting it gives nothing back
  { const x = mk([{ name: "Neon Tetra", count: 20 }, { name: "Otto", count: 3 }], [{ id: "a0", type: "added", what: "Neon Tetra", count: 20, date: "2026-10-01" }, { id: "v1", type: "loss", what: "neons", count: 2, date: "2026-11-01", source: "ha" }]);
    x.go(FL.fishLogRemove, { id: "v1" }); chk("2 nothing given back", x.n("Neon Tetra"), 20); }
  // 3: a row whose old history doesn't add up still follows a newer Count, and backdated entries before its last Count don't move it
  { const x = mk([{ name: "Neon", count: 4 }], [{ id: "c1", type: "count", what: "Neon", count: 10, date: "2026-10-01" }, { id: "s1", type: "sale", what: "Neon", count: 3, date: "2026-10-05" }]);
    x.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 1 }); chk("3 live", x.n("Neon"), 3);
    x.go(FL.fishLog, { tank: "a", type: "count", what: "Neon", count: 30 }); chk("3 a newer Count sets it", x.n("Neon"), 30);
    x.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 3, date: "2026-10-02" }); chk("3 backdated before the Count", x.n("Neon"), 30); }
}
// ---- 17: Duet R5 repros ----
{
  const chk = (name, got, want) => { if (got !== want) failures.push(`FAIL check 17 (${name}): ${JSON.stringify(got)} != ${JSON.stringify(want)}`); };
  const mk = (rows, log, t0 = 1797300000000) => {
    const st = { n: 1 }, L = { tanks: [{ uid: "ta", summary: "A", status: "needs_action", description: JSON.stringify({ id: "a", name: "A", livestock: rows }) }],
      log: log.map((d, k) => ({ uid: "o" + k, summary: "old", status: "needs_action", description: JSON.stringify({ tankId: "a", ts: k + 1, ...d }) })), supplies: [], deleted: [] };
    let now = t0;
    const go = (f, args) => { const r = f(L, args, { now: (now += 1000), tz: -420 }); if (r.result.ok) applyOps(L, r.ops, st); return r.result; };
    const n = (nm) => { const r = JSON.parse(L.tanks[0].description).livestock.find((x) => x.name === nm); return r ? r.count : "none"; };
    return { L, go, n };
  };
  // 1: a row with a kept difference reaches 0 when every animal is sold
  { const x = mk([{ name: "Neon", count: 20 }], [{ id: "a1", type: "count", what: "Neon", count: 13, date: "2026-10-01" }]);
    x.go(FL.fishLog, { tank: "a", type: "loss", what: "Neon", count: 15 }); chk("1 Loss 15 of 20", x.n("Neon"), 5);
    x.go(FL.fishLog, { tank: "a", type: "sale", what: "Neon", count: 5, price: 5 }); chk("1 sold out", x.n("Neon"), 0); }
  // 2: a "lots" row touched first on two devices: both date the text the same way (from its old history)
  { const hist = [{ id: "c0", type: "count", what: "Cherry Shrimp", count: 40, date: "2026-10-01" }];
    const p = mk([{ name: "Cherry Shrimp", count: "lots" }], hist), d = mk([{ name: "Cherry Shrimp", count: "lots" }], hist, 1797300500000);
    p.go(FL.fishLog, { tank: "a", type: "sale", what: "Cherry Shrimp", count: 2, price: 4 }); d.go(FL.fishLog, { tank: "a", type: "added", what: "Cherry Shrimp", count: 2 });
    const tp = JSON.parse(p.L.tanks[0].description).livestock[0].base, td = JSON.parse(d.L.tanks[0].description).livestock[0].base;
    chk("2 same textAt", tp.textAt, td.textAt); chk("2 after the old Count", tp.textAt > 1, true); }
  // 3: an old "lots" row with an old Count isn't frozen: a backdated Count before a later old Count doesn't win
  { const x = mk([{ name: "Guppy", count: "lots" }], [{ id: "c1", type: "count", what: "Guppy", count: 15, date: "2026-10-20" }, { id: "c2", type: "count", what: "Guppy", count: 35, date: "2026-11-20" }]);
    x.go(FL.fishLog, { tank: "a", type: "count", what: "Guppy", count: 40, date: "2026-11-01" }); const b = JSON.parse(x.L.tanks[0].description).livestock[0].base;
    chk("3 live, not frozen", Array.isArray(b.ids) && b.ids.length, 0);
    const r = x.go(FL.fishLog, { tank: "a", type: "loss", what: "Guppy", count: 5, date: "2026-10-30" }); chk("3 a valid Loss is allowed", r.ok, true); }
}
// ---- 18: Duet R6 repros ----
{
  const chk = (name, got, want) => { if (got !== want) failures.push(`FAIL check 18 (${name}): ${JSON.stringify(got)} != ${JSON.stringify(want)}`); };
  const st = { n: 1 }, L = { tanks: [{ uid: "ta", summary: "A", status: "needs_action", description: JSON.stringify({ id: "a", name: "A", livestock: [{ name: "Cherry Shrimp", count: "lots" }] }) }],
    log: [{ uid: "o1", summary: "old", status: "needs_action", description: JSON.stringify({ id: "c0", tankId: "a", type: "count", what: "Cherry Shrimp", count: 42, date: "2025-02-01", ts: Date.UTC(2025, 1, 1, 19) }) }], supplies: [], deleted: [] };
  let now = 1797300000000;
  const go = (f, args) => { const r = f(L, args, { now: (now += 1000), tz: -420 }); if (r.result.ok) applyOps(L, r.ops, st); return r.result; };
  // a row showing "lots" has no number to refuse by: a big Sale today is saved and it stays "lots"
  chk("Sale 50 on lots", go(FL.fishLog, { tank: "a", type: "sale", what: "Cherry Shrimp", count: 50, price: 5 }).ok, true);
  chk("still lots", JSON.parse(L.tanks[0].description).livestock[0].count, "lots");
  // dated before the text began (it began just after the row's old history), the number then still counts
  const r = go(FL.fishLog, { tank: "a", type: "loss", what: "Cherry Shrimp", count: 60, date: "2025-01-15" });
  chk("backdated too big Loss refused", r.ok, false);
}
// ---- 19: Duet R7 repros ----
{
  const chk = (name, got, want) => { if (got !== want) failures.push(`FAIL check 19 (${name}): ${JSON.stringify(got)} != ${JSON.stringify(want)}`); };
  const st = { n: 1 }, L = { tanks: [{ uid: "ta", summary: "A", status: "needs_action", description: JSON.stringify({ id: "a", name: "A", livestock: [{ name: "Cherry Shrimp", count: "lots" }] }) }],
    log: [{ uid: "o1", summary: "old", status: "needs_action", description: JSON.stringify({ id: "c0", tankId: "a", type: "count", what: "Cherry Shrimp", count: 42, date: "2025-02-01", ts: Date.UTC(2025, 1, 1, 19) }) }], supplies: [], deleted: [] };
  let now = 1797300000000;
  const go = (f, args) => { const r = f(L, args, { now: (now += 1000), tz: -420 }); if (r.result.ok) applyOps(L, r.ops, st); return r.result; };
  // a Sale logged while the row showed "lots" can still be edited after a Count ends the text
  const s1 = go(FL.fishLog, { tank: "a", type: "sale", what: "Cherry Shrimp", count: 50, price: 100 });
  go(FL.fishLog, { tank: "a", type: "count", what: "Cherry Shrimp", count: 60 });
  chk("edit the Sale's count", go(FL.fishEdit, { id: s1.id, changes: { count: 45 } }).ok, true);
  // a new Sale after that Count is against its number
  chk("too big Sale after the Count refused", go(FL.fishLog, { tank: "a", type: "sale", what: "Cherry Shrimp", count: 70, price: 5 }).ok, false);
}
// ---- 20: Duet R8 repros ----
{
  const chk = (name, got, want) => { if (got !== want) failures.push(`FAIL check 20 (${name}): ${JSON.stringify(got)} != ${JSON.stringify(want)}`); };
  const st = { n: 1 }, L = { tanks: [{ uid: "ta", summary: "A", status: "needs_action", description: JSON.stringify({ id: "a", name: "A", livestock: [{ name: "Cherry Shrimp", count: "lots" }] }) }],
    log: [{ uid: "o1", summary: "old", status: "needs_action", description: JSON.stringify({ id: "c0", tankId: "a", type: "count", what: "Cherry Shrimp", count: 42, date: "2025-02-01", ts: Date.UTC(2025, 1, 1, 19) }) }], supplies: [], deleted: [] };
  let now = 1797300000000;
  const go = (f, args) => { const r = f(L, args, { now: (now += 1000), tz: -420 }); if (r.result.ok) applyOps(L, r.ops, st); return r.result; };
  const s1 = go(FL.fishLog, { tank: "a", type: "sale", what: "Cherry Shrimp", count: 50, price: 100 });
  go(FL.fishLog, { tank: "a", type: "count", what: "Cherry Shrimp", count: 60 });
  const t = JSON.parse(L.tanks[0].description); go(FL.fishTankUpdate, { tank: "a", changes: { livestock: t.livestock.map((r) => ({ ...r, count: "lots" })) } });
  chk("lots again", JSON.parse(L.tanks[0].description).livestock[0].count, "lots");
  chk("edit the earlier period's Sale", go(FL.fishEdit, { id: s1.id, changes: { count: 46 } }).ok, true);
}
if (failures.length) { console.log(failures.join("\n")); console.log(`test71 FAILED (${failures.length} failure(s))`); process.exit(1); }
console.log("test71 ok");
process.exit(0);
