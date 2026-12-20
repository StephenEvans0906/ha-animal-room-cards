// Z2 logic fuzzer: the same kinds of user actions as fuzz.js, sent straight to app/www/fishlogic.js (the code the app's
// screens call: fish_log, fish_move, fish_edit, fish_log_remove, fish_tank_update), the way the screens send them, on
// in-memory lists. Much faster than the screen fuzzer, so it runs many more steps. The same invariants after every step:
// counts never negative / NaN, each row = the replay of its log entries, no entries left on a row that is neither on the
// tank nor recorded as removed, both halves of every move, ids unique, no deletion record for a record still there,
// no exception, nothing lost that the step didn't remove.
//   REPO=<checkout> node logicfuzz.js <firstSeed> <sessions> <steps>
// ZR part A changes (Z2's copy is logicfuzz.z2.js): K2-K5 are fixed on 3d9f91f, so they are failures again unless KNOWN=1
// (the old skip rules then apply); Delete of a Move half sends pair: true, one save, as the card now does
// (cards/animal-room-cards.js:1712), and checks the result names the other half; PAIR=0 keeps Z2's two saves.
const path = require("path");
const REPO = process.env.REPO || "/root/w/zr2wA";
const FL = require(path.join(REPO, "app/www/fishlogic.js"));
const J = JSON.stringify, P = (s) => { try { return JSON.parse(s); } catch (e) { return null; } };
// the screens' name matching ("Did You Mean…?"), read from cards/shared.js (not copied by hand)
const SH = require("fs").readFileSync(path.join(REPO, "cards/shared.js"), "utf8");
const NM = new Function(SH.slice(SH.indexOf("const nameKey = "), SH.indexOf("const ago = ")) + "\nreturn { nameKey, nameMatch };")();
const KNOWN = process.env.KNOWN === "1", PAIR = process.env.PAIR !== "0";
const DAY = 86400000, LIVE = ["added", "birth", "loss", "sale", "count"];
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const NAMES = ["Neon", "Neon Tetra", "Guppy", "Guppies", "Cherry Shrimp", "Amano", "Betta", "neon", "Otocinclus"];
const TANKS = ["QT", "Planted 20", "Rack A", "Rack B", "qt-2", "Display", "planted-20"];

class Sim {
  constructor(seed) { this.r = mulberry(seed); this.now = Date.UTC(2026, 4, 1, 16) + seed * 1000; this.lists = { tanks: [], log: [], supplies: [], deleted: [] }; this.u = 0; this.text = new Set(); this.blank = new Set(); }
  pick(a) { return a[Math.floor(this.r() * a.length)]; }
  apply(ops) {
    for (const op of ops) {
      const arr = this.lists[op.list];
      if (op.op === "add") arr.push({ uid: `u${++this.u}`, summary: op.summary, status: "needs_action", description: op.description });
      else { const i = arr.findIndex((x) => x.uid === op.uid); if (i < 0) throw new Error(`op on a missing uid ${op.uid} (${op.op} ${op.list})`); if (op.op === "remove") arr.splice(i, 1); else arr[i] = { ...arr[i], ...(op.rename != null ? { summary: op.rename } : {}), description: op.description }; }
    }
    // the app's store writes new arrays for every changed list
    for (const k of Object.keys(this.lists)) this.lists[k] = this.lists[k].slice();
  }
  run(svc, args) { const r = FL.SCRIPTS[svc](this.lists, args, { now: this.now }); if (r.result.ok) this.apply(r.ops); return r.result; }
  tanks() { return this.lists.tanks.map((x) => P(x.description)); }
  logs() { return this.lists.log.map((x) => P(x.description)); }
  date(back) { return FL.localDate(this.now - back * DAY); }
  // ---- actions, as the screens send them
  addTank() {
    const name = this.pick(TANKS) + (this.r() < 0.4 ? ` ${Math.floor(this.r() * 9)}` : "");
    const res = this.run("fish_tank_update", { tank: name, changes: { name, group: "Fish", livestock: [], wcDays: 7 }, add: true });
    if (!res.ok) return `addTank refused: ${res.error}`;
    // the id of the tank just added: the newest record with this name (what the screen should use; see finding K1)
    const t = this.tanks().filter((x) => x.name === name).pop();
    if (res.id !== undefined && res.id !== t.id) this.bug(`fish_tank_update add returned id ${res.id}, the tank is ${t.id}`);
    // the form refuses a name twice (ignoring case), so the starting rows have different names
    const used = new Set();
    for (let i = 0, n = Math.floor(this.r() * 3); i < n; i++) { const w = this.pick(NAMES); if (used.has(NM.nameKey(w))) continue; used.add(NM.nameKey(w)); this.run("fish_log", { tank: t.id, type: "added", what: w, count: 1 + Math.floor(this.r() * 20), as_new: true }); }
    return `addTank ${name}`;
  }
  tankPick() { const ts = this.tanks().filter((t) => !t.archived); return ts.length ? this.pick(ts) : null; }
  log() {
    const t = this.tankPick(); if (!t) return this.addTank();
    const ev = this.pick(["loss", "sale", "added", "birth", "count", "added", "count"]);
    const names = (t.livestock || []).map((x) => x.name);
    const existing = names.length && this.r() < 0.8;
    let what = existing ? this.pick(names) : this.pick(NAMES), asNew = false;
    // a typed name goes through Did You Mean: the same name written differently is that row; a near one asks (yes / no)
    if (!names.includes(what)) { const m = NM.nameMatch(what, names); if (m.same != null) what = m.same; else if (m.near != null && this.r() < 0.5) what = m.near; else asNew = true; }
    const a = { tank: t.id, type: ev, what, count: Math.floor(this.r() * 15) };
    if (["loss", "sale", "added", "birth"].includes(ev) && !a.count) a.count = 1;
    if (asNew) a.as_new = true;
    if (this.r() < 0.3) a.date = this.date(Math.floor(this.r() * 30));
    const r = this.run("fish_log", a);
    return `log ${ev} ${what} ${a.count} on ${t.name}${a.date ? ` dated ${a.date}` : ""}: ${r.ok ? r.summary : `refused: ${r.error}`}`;
  }
  move() {
    const t = this.tankPick(), d = this.tankPick(); if (!t || !d || t.id === d.id || !(t.livestock || []).length) return "move skipped";
    const a = { from: t.id, to: d.id, what: this.pick(t.livestock.map((x) => x.name)), count: 1 + Math.floor(this.r() * 8) };
    if (this.r() < 0.25) a.date = this.date(Math.floor(this.r() * 15));
    const r = this.run("fish_move", a);
    return `move ${a.count} ${a.what} ${t.name} → ${d.name}: ${r.ok ? "ok" : r.error}`;
  }
  edit() {
    const es = this.logs().filter((e) => e.tankId); if (!es.length) return "edit skipped";
    const e = this.pick(es), ch = {};
    const k = this.pick(["count", "date", "type", "what", "tankId", "count", "date"]);
    if (k === "count") ch.count = Math.floor(this.r() * 15);
    if (k === "date") ch.date = this.date(Math.floor(this.r() * 40));
    if (k === "type") ch.type = this.pick(["loss", "sale", "added", "birth", "count", "note"]);
    if (k === "what") { const t = this.tanks().find((x) => x.id === e.tankId) || {}; ch.what = this.pick((t.livestock || []).map((x) => x.name).concat(NAMES)); }
    if (k === "tankId") ch.tankId = (this.tankPick() || {}).id;
    // what the editor itself refuses (_editCheck): a Move's tank, type or animal; a count of 0 on Loss / Sale / Added / Birth
    const d = { ...e, ...ch };
    if (e.move && (d.type !== e.type || String(d.tankId) !== String(e.tankId) || String(d.what || "").trim().toLowerCase() !== String(e.what || "").trim().toLowerCase())) return "edit refused by the editor (move)";
    if (["loss", "sale", "added", "birth"].includes(d.type) && d.count === 0 && (e.count !== 0 || d.type !== e.type)) return "edit refused by the editor (0)";
    this.lastEdit = { e, ch };
    const r = this.run("fish_edit", { id: e.id, changes: ch });
    return `edit ${e.type} ${e.what} ${J(ch)}: ${r.ok ? "ok" : r.error}`;
  }
  remove() {
    const es = this.logs(); if (!es.length) return "remove skipped";
    const e = this.pick(es);
    this.allowRemove = [e.id]; this.lastRemoved = e;
    // the card's Delete (✕) also deletes the other half of a Move, with FishLogic.movePartner (a second save)
    const it = this.lists.log.find((x) => (P(x.description) || {}).id === e.id);
    const part = e.move ? FL.movePartner(this.lists.log, e, it.uid) : null;
    if (PAIR) {
      const r = this.run("fish_log_remove", { id: e.id, ...(e.move ? { pair: true } : {}) });
      if (r.ok && part) { const pd = P(part.description); this.allowRemove.push(pd.id); if (String(r.partner) !== String(pd.id)) this.bug(`pair delete of a move half named partner ${r.partner}, expected ${pd.id}`); }
      if (r.ok && !part && r.partner != null) this.bug(`pair delete removed a partner ${r.partner} that movePartner didn't find`);
      return `remove ${e.date} ${e.type} ${e.what} ${e.count}${e.move ? ` (move ${e.move}, pair)` : ""}: ${r.ok ? "ok" : r.error}`;
    }
    const r = this.run("fish_log_remove", { id: e.id });
    if (r.ok && part) { const pd = P(part.description); this.allowRemove.push(pd.id); const r2 = this.run("fish_log_remove", { id: pd.id }); if (!r2.ok) this.bug(`the other half of a move wasn't deleted: ${r2.error}`); }
    return `remove ${e.date} ${e.type} ${e.what} ${e.count}: ${r.ok ? "ok" : r.error}`;
  }
  editTank() {
    const t = this.tankPick(); if (!t) return this.addTank();
    const ls = (t.livestock || []).map((x) => ({ ...x }));
    const k = this.r();
    let what = "";
    if (k < 0.3 && ls.length) { const i = Math.floor(this.r() * ls.length); what = `remove row ${ls[i].name}`; ls.splice(i, 1); this.rowRemove = true; }
    else if (k < 0.55 && ls.length) { const x = this.pick(ls), nn = this.pick(NAMES); if (ls.some((y) => y !== x && (NM.nameKey(y.name) === NM.nameKey(nn) || y.name.toLowerCase() === nn.toLowerCase()))) return "rename skipped"; what = `rename ${x.name} → ${nn}`; x.renamedFrom = x.name; x.name = nn; }
    else if (k < 0.7 && ls.length) { const x = this.pick(ls); x.count = "lots"; if (x.base) this.text.add(x.base.rid); what = `text count on ${x.name}`; }
    else if (k < 0.8) { const nm = this.pick(TANKS) + " " + Math.floor(this.r() * 9); what = `rename tank ${t.name} → ${nm}`; const r = this.run("fish_tank_update", { tank: t.id, changes: { name: nm } }); return `${what}: ${r.ok ? "ok" : r.error}`; }
    else { const r = this.run("fish_tank_update", { tank: t.id, changes: { archived: !t.archived } }); return `archive ${t.name}: ${r.ok}`; }
    const r = this.run("fish_tank_update", { tank: t.id, changes: { livestock: ls } });
    return `edit tank ${t.name}: ${what}: ${r.ok ? "ok" : r.error}`;
  }
  bug(m) { (this.bugs = this.bugs || []).push(m); }
}
const replay = (es, start) => { let n = start; for (const e of es) { const c = Number(e.count) || 0; n = e.type === "count" ? c : e.type === "added" ? (n ?? 0) + c : n == null ? null : e.type === "birth" ? n + c : Math.max(0, n - c); } return n; };
function check(S, before) {
  const F = [];
  // K2: a removed entry that was edited from a livestock type into another type (its old undo data kept): its row isn't checked after
  const nowIds0 = new Set(S.logs().map((e) => e.id));
  if (KNOWN) for (const e of before) if (!nowIds0.has(e.id) && !LIVE.includes(e.type) && e.fx && (e.fx.row || e.fx.made)) { S.k2t.add(String(e.fx.tank || e.tankId)); S.known.K2 = (S.known.K2 || 0) + 1; } const tanks = S.tanks(), logs = S.logs().map((e, i) => ({ ...e, _i: i }));
  const ids = new Set();
  for (const n of ["tanks", "log", "supplies"]) for (const it of S.lists[n]) { const d = P(it.description); if (!d || d.id == null) F.push(`${n} record without id: ${it.summary}`); else if (ids.has(`${n}:${d.id}`)) F.push(`two ${n} records share id ${d.id}`); else ids.add(`${n}:${d.id}`); }
  const del = new Set(S.lists.deleted.map((x) => (P(x.description) || {}).id));
  for (const e of logs) if (del.has(e.id)) F.push(`log entry ${e.id} is there and also marked deleted`);
  for (const t of tanks) {
    const rids = new Set();
    const gone = new Set((Array.isArray(t.gone) ? t.gone : []).flatMap((g) => (g && typeof g === "object" ? [].concat(g.ids || [], g.id || []) : [g])).map(String));
    const goneRids = new Set((Array.isArray(t.gone) ? t.gone : []).map((g) => (g && typeof g === "object" ? g.rid || g.id : g)).map(String));
    for (const x of t.livestock || []) {
      if (typeof x.count === "number" && (!Number.isInteger(x.count) || x.count < 0)) F.push(`${t.name}/${x.name} = ${x.count}`);
      const b = x.base; if (!b || !b.rid) continue;
      if (rids.has(b.rid)) F.push(`${t.name}: two rows share ${b.rid}`); rids.add(b.rid);
      // K4 (repro-floating-count.js): the row claims (base.own) an entry that isn't its own (no row id, or another's)
      const own = new Set((b.own || []).map(String));
      if (KNOWN && logs.some((e) => own.has(String(e.id)) && e.rid !== b.rid)) { if (!S.k2.has(b.rid)) S.known.K4 = (S.known.K4 || 0) + 1; S.k2.add(b.rid); }
      const nots = new Set((b.not || []).map(String));
      if (KNOWN && logs.some((e) => e.rid === b.rid && e.tankId === t.id && LIVE.includes(e.type) && nots.has(String(e.id)))) { if (!S.k2.has(b.rid)) S.known.K3 = (S.known.K3 || 0) + 1; S.k2.add(b.rid); }
      if (S.text.has(b.rid) || S.k2.has(b.rid) || S.k2t.has(String(t.id)) || typeof x.count === "string" || b.text != null) continue;
      const es = logs.filter((e) => e.tankId === t.id && e.rid === b.rid && LIVE.includes(e.type) && !gone.has(String(e.id))).sort((p, q) => (p.date < q.date ? -1 : p.date > q.date ? 1 : p.ts - q.ts || p._i - q._i));
      const want = replay(es, b.made ? 0 : b.n != null ? +b.n : null), have = x.count == null || x.count === "" ? null : +x.count;
      if (want !== have) F.push(`replay ${t.name}/${x.name}: shows ${J(x.count)}, ${es.length} entries replay to ${J(want)} [${es.map((e) => `${e.date} ${e.type} ${e.count}`).join(", ")}]`);
    }
    const orphan = logs.filter((e) => e.tankId === t.id && !S.k2t.has(String(t.id)) && (e.type === "added" || e.type === "count") && e.rid && !S.k2.has(e.rid) && !rids.has(e.rid) && !goneRids.has(String(e.rid)));
    if (orphan.length) F.push(`orphan ${t.name}: ${orphan.length} entries on row ${orphan[0].rid}, which is not on the tank and not recorded as removed`);
  }
  for (const e of logs) {
    if (e.move !== "out" && e.move !== "in") continue;
    const p = logs.filter((o) => o !== e && o.move === (e.move === "out" ? "in" : "out") && o.moveTank === e.tankId && o.tankId === e.moveTank && String(o.what).toLowerCase() === String(e.what).toLowerCase() && o.count === e.count && o.date === e.date);
    if (!p.length) F.push(`move ${e.move} ${e.date} ${e.what} ×${e.count} has no matching other half`);
  }
  // nothing lost: log entries only go when the step removed them (a move's partner too)
  const nowIds = new Set(logs.map((e) => e.id));
  for (const e of before) if (!nowIds.has(e.id) && !(S.allowRemove || []).includes(e.id) && !(e.move && (S.allowRemove || []).length)) F.push(`log entry ${e.date} ${e.type} ${e.what} (${e.id}) is gone`);
  for (const b of S.bugs || []) F.push(b); S.bugs = [];
  return F;
}
// a plan is the list of steps [{a, s}]: each step draws its choices from its own seed, so steps can be dropped (shrinking)
function planOf(seed, steps) {
  const r = mulberry(seed * 7919 + 1), W = [["addTank", 3], ["log", 14], ["move", 5], ["edit", 7], ["remove", 5], ["editTank", 5]];
  const tot = W.reduce((a, [, w]) => a + w, 0), plan = [];
  for (let i = 0; i < steps; i++) { let x = r() * tot, a = "log"; for (const [k, w] of W) { x -= w; if (x < 0) { a = k; break; } } plan.push({ a, s: Math.floor(r() * 2 ** 31) }); }
  return plan;
}
function runPlan(seed, plan, { known = true } = {}) {
  const S = new Sim(seed), hist = []; S.known = {}; S.k2 = new Set(); S.k2t = new Set();
  for (let i = 0; i < plan.length; i++) {
    const { a, s } = plan[i];
    S.r = mulberry(s); S.now += 60000 + (s % 3600000); if (s % 20 === 0) S.now += DAY;
    const before = S.logs(); S.allowRemove = null;
    let line;
    try { line = S[a](); } catch (e) { return { seed, step: i, fails: [`exception in ${a}: ${e.stack.split("\n").slice(0, 3).join(" | ")}`], hist, S }; }
    hist.push(`${i} ${line}`);
    const f = check(S, before).filter((m) => {
      if (!known || !KNOWN) return true;
      // K5 (repro-type-back.js): an entry changed from a non-livestock type into Added / Count counts on a row that is gone
      if (/^orphan /.test(m) && S.lastEdit && !LIVE.includes(S.lastEdit.e.type) && LIVE.includes(S.lastEdit.ch.type)) { S.k2t.add(String(S.lastEdit.e.tankId)); S.known.K5 = (S.known.K5 || 0) + 1; return false; }
      // K2 (repro-note-delete-row.js): deleting an entry edited from Added into another type removes the row it once made
      const rid = (/on row (\S+),/.exec(m) || [])[1];
      return true;
    });
    S.lastRemoved = null; S.lastEdit = null;
    if (f.length) return { seed, step: i, fails: f, hist, known: S.known, S };
  }
  return { seed, step: plan.length, fails: [], hist, known: S.known, S };
}
const session = (seed, steps) => runPlan(seed, planOf(seed, steps));
const kind = (m) => m.replace(/:.*/, "").replace(/[0-9]+/g, "#").split(" ")[0];
function shrinkPlan(seed, plan) {
  const first = runPlan(seed, plan); if (!first.fails.length) return null;
  const want = kind(first.fails[0]);
  let cur = plan.slice(0, first.step + 1), n = 2;
  const fails = (p) => { const r = runPlan(seed, p); return r.fails.length && kind(r.fails[0]) === want ? r : null; };
  while (cur.length >= 2) {
    const size = Math.ceil(cur.length / n); let changed = false;
    for (let i = 0; i < cur.length; i += size) { const c = cur.slice(0, i).concat(cur.slice(i + size)); const r = c.length ? fails(c) : null; if (r) { cur = c.slice(0, r.step + 1); n = Math.max(n - 1, 2); changed = true; break; } }
    if (!changed) { if (size === 1) break; n = Math.min(cur.length, n * 2); }
  }
  return { plan: cur, r: runPlan(seed, cur) };
}
if (require.main === module && process.argv[2] === "shrink") {
  const seed = +process.argv[3], steps = +process.argv[4] || 3000;
  const x = shrinkPlan(seed, planOf(seed, steps));
  if (!x) console.log("no failure"); else { console.log(`seed ${seed}: shrunk to ${x.plan.length} steps:\n  ${x.r.hist.join("\n  ")}\n  FAIL: ${x.r.fails.join(" ;; ")}`); require("fs").writeFileSync(path.join(__dirname, "..", "out", `logic-${seed}-min.json`), J({ seed, plan: x.plan })); }
} else if (require.main === module) {
  const [first = 1, n = 10, steps = 2000] = process.argv.slice(2).map(Number);
  let total = 0; const byKind = {}; var KN = {};
  const t0 = Date.now();
  for (let s = first; s < first + n; s++) {
    const r = session(s, steps); total += r.step + (r.fails.length ? 1 : 0);
    for (const [k, v] of Object.entries(r.known || {})) KN[k] = (KN[k] || 0) + v;
    if (r.fails.length) { const k = r.fails[0].replace(/[0-9]+/g, "#").slice(0, 40); (byKind[k] = byKind[k] || []).push(s); console.log(`seed ${s}: FAIL at step ${r.step}: ${r.fails.join(" ;; ").slice(0, 600)}\n    ${r.hist.slice(-6).join("\n    ")}`); }
  }
  console.log(`TOTAL ${total} logic steps in ${n} sessions, ${((Date.now() - t0) / 1000).toFixed(0)} s; failures: ${J(byKind)}; known findings hit (session went on): ${J(KN)}`);
}
module.exports = { session, runPlan, planOf, shrinkPlan };
