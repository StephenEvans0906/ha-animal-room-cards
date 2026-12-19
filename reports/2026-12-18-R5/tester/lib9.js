// Round 4: counts-from-log stress harness. Oracle: baseline + entries in date order (same date: ts), Count sets,
// Added/Birth add, Loss/Sale subtract, floor 0. Rows are tracked by the harness's own identity (hid), so a rename
// keeps its history and an entry moved by Edit Entry follows the user's intent.
const path = require("path");
const REPO = process.env.REPO || path.join(process.env.HOME, "w/repo");
const FL = require(path.join(REPO, "app/www/fishlogic.js"));
const P = (s) => { try { return JSON.parse(s); } catch (e) { return null; } };
const DAY = 86400000;
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const NAMES = ["Neon", "Guppy", "Cherry Shrimp", "Otocinclus"];
const DASH = !!process.env.DASH;
const OPTS = (now) => (DASH ? { now, tz: -420, source: "ha" } : { now });
const dateOf = (now, off) => FL.localDate(now - off * DAY, DASH ? -420 : undefined);
const LIVE = ["added", "birth", "loss", "sale", "count"];
const byWhen = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.ts - b.ts || (a.seq || 0) - (b.seq || 0));

class Sim {
  constructor() { this.lists = { tanks: [], log: [], supplies: [], deleted: [] }; this.u = 0; this.ids = {}; this.rows = []; this.ent = {}; this.flags = []; }
  apply(ops) {
    for (const op of ops) {
      const arr = this.lists[op.list];
      if (op.op === "add") arr.push({ uid: `u${++this.u}`, summary: op.summary, status: "needs_action", description: op.description });
      else { const i = arr.findIndex((x) => x.uid === op.uid); if (i < 0) throw new Error("missing uid " + op.uid); if (op.op === "remove") arr.splice(i, 1); else arr[i] = { ...arr[i], ...(op.rename != null ? { summary: op.rename } : {}), description: op.description }; }
    }
  }
  run(fn, args, now) { const r = fn(this.lists, args, OPTS(now)); if (r.result.ok) this.apply(r.ops); return r.result; }
  tanks() { return this.lists.tanks.map((x) => P(x.description)); }
  tank(i) { return this.tanks()[i]; }
  entries() { return this.lists.log.map((x) => P(x.description)); }
  hrow(ti, name) { return this.rows.find((r) => r.alive && r.ti === ti && r.name === name) || this.rows.find((r) => r.alive && r.ti === ti && String(r.name).toLowerCase() === String(name).toLowerCase()); }
  names(ti) { return this.rows.filter((r) => r.alive && r.ti === ti).map((r) => r.name); }
  // legacy: rows typed with a number, no base, no log entries (older data)
  setup(now, legacy) {
    if (legacy && legacy.rows) { this.run(FL.fishTankUpdate, { add: true, tank: "Tank A", changes: { livestock: [] } }, now); this.run(FL.fishTankUpdate, { add: true, tank: "Tank B", changes: { livestock: [] } }, now); this.setupOld(now, legacy); return; }
    const lsA = legacy ? [{ name: "Neon", count: legacy[0] }] : [], lsB = legacy ? [{ name: "Guppy", count: legacy[1] }] : [];
    // written straight into the list, as older builds left it (no base)
    this.run(FL.fishTankUpdate, { add: true, tank: "Tank A", changes: { livestock: lsA } }, now);
    this.run(FL.fishTankUpdate, { add: true, tank: "Tank B", changes: { livestock: lsB } }, now);
    if (legacy) { this.rows.push({ hid: 1, ti: 0, name: "Neon", base: legacy[0], alive: true }, { hid: 2, ti: 1, name: "Guppy", base: legacy[1], alive: true }); }
  }
  newRow(ti, name, base) { const r = { hid: this.rows.length + 1, ti, name, base, alive: true }; this.rows.push(r); return r; }
  // oracle count of a harness row, optionally only entries before (date, ts)
  oracleRow(r, before) {
    let n = r.uncounted ? null : r.base == null ? 0 : r.base;
    const fz = r.frozen || new Set();
    const es = Object.values(this.ent).filter((e) => e.hid === r.hid && !fz.has(e.id)).sort(byWhen);
    for (const e of es) {
      if (before && byWhen(e, before) >= 0) break;
      n = e.type === "count" ? e.count : e.type === "added" ? (n ?? 0) + e.count : e.type === "birth" ? (n == null ? null : n + e.count) : n == null ? null : Math.max(0, n - e.count);
    }
    return n;
  }
  // a frozen older entry taken out (deleted or edited): its effect leaves the starting number, as the old undo would
  unfreezeH(id) {
    const m = this.ent[id]; if (!m) return null; const r = this.rows.find((x) => x.hid === m.hid);
    if (!r || !r.frozen || !r.frozen.has(id)) return null;
    const snap = { r, base: r.base, frozen: new Set(r.frozen) };
    if (m.type !== "count" && r.base != null) r.base = Math.max(0, r.base - (m.type === "added" || m.type === "birth" ? m.count : -m.count));
    r.frozen.delete(id); return snap;
  }
  // older data: rows typed with a number (or "lots"), no base, with old-style log entries (LEGACY=2)
  setupOld(now, L) {
    for (const [ti, rows] of [[0, L.rows.filter((x) => x.ti === 0)], [1, L.rows.filter((x) => x.ti === 1)]]) {
      const t = this.tank(ti), it = this.lists.tanks.find((x) => P(x.description).id === t.id);
      it.description = JSON.stringify({ ...t, livestock: rows.map((x) => ({ name: x.name, count: x.count })) });
    }
    let k = 0;
    for (const o of L.old) {
      const t = this.tank(o.ti), id = `old-${++k}`, date = dateOf(now, o.off), ts = now - o.off * DAY - 1000 * (100 - k);
      const what = o.style === "case" ? o.name.toLowerCase() : o.style === "plural" ? o.name + "s" : o.name;
      const fx = o.style === "oldfx" ? { tank: t.id, row: o.name, to: 1, from: 0 } : o.style === "fxtank" ? { tank: t.id } : o.style === "plural" ? { tank: t.id, row: o.name, to: 1, from: 0 } : undefined;
      const e = { v: 1, updated: ts, id, ts, sortKey: 1, source: "app", tankId: t.id, date, type: o.type, what, count: o.count, ...(fx ? { fx } : {}) };
      this.lists.log.push({ uid: `u${++this.u}`, summary: `${date} · ${t.name} · ${o.type}`, status: "needs_action", description: JSON.stringify(e) });
      o.id = id; o.date = date; o.ts = ts;
    }
    for (const x of L.rows) {
      const r = this.newRow(x.ti, x.name, null);
      const mine = L.old.filter((o) => o.ti === x.ti && o.name === x.name);
      for (const o of mine) { this.rec(o.id, r.hid, o.type, o.count, o.date, o.ts); }
      const n = FL.countOf(x.count);
      const rep = (b, unc) => { r.base = b; r.uncounted = unc; r.frozen = null; return this.oracleRow(r); };
      if (n === null) { if (rep(null, true) === null) { r.base = null; r.uncounted = true; } else { r.base = null; r.uncounted = true; r.frozen = new Set(mine.map((o) => o.id)); } }
      else {
        const b0 = n - mine.reduce((s2, o) => s2 + (o.type === "added" || o.type === "birth" ? o.count : o.type === "count" ? 0 : -o.count), 0);
        const cands = [b0].concat([...Array(n + 200).keys()]);
        const b = cands.find((c) => c >= 0 && rep(c, false) === n);
        if (b != null) { r.base = b; r.frozen = null; r.uncounted = false; if (b !== b0 && b !== 0) this.flags.push({ kind: "legacy-other-start", what: x.name, b }); }
        else { r.base = n; r.uncounted = false; r.frozen = new Set(mine.map((o) => o.id)); }
      }
      mine.forEach((o, i) => { this.ids[10001 + L.old.indexOf(o)] = [o.id]; });
    }
  }
  codeCount(ti, name) { const t = this.tank(ti); const x = (t.livestock || []).find((y) => y.name === name); return x ? FL.countOf(x.count) : undefined; }
  rec(id, hid, type, count, date, ts) { this.seq = (this.seq || 0) + 1; this.ent[id] = { id, hid, type, count, date, ts, seq: this.seq }; }
  // card: "Only N X In Tank" against today's number
  cardOver(ti, name, count) { const c = this.codeCount(ti, name); return c != null && count > c; }
  // a refusal or acceptance of a Loss / Sale at a date, compared with the oracle
  judge(kind, accepted, r, count, date, ts, err) {
    if (!r) return;
    const at = this.oracleRow(r, { date, ts });
    if (at === null) return;
    if (!accepted && /^Only /.test(err || "") && at >= count) this.flags.push({ kind: "refused-but-enough", what: r.name, at, count, err });
    if (accepted && at < count) this.flags.push({ kind: "accepted-not-enough", what: r.name, at, count });
  }
  fork() { this.sides = [this.lists, JSON.parse(JSON.stringify(this.lists))]; this.delIds = new Set(); this.forked = true; }
  merge(now) {
    if (!this.forked) return { done: false };
    const [A, B] = this.sides, P2 = (x) => P(x.description) || {};
    const pickNewer = (xa, xb) => { const ua = +P2(xa).updated || 0, ub = +P2(xb).updated || 0; return ua > ub ? xa : xb; }; // tie: Home Assistant (B)
    const mergeList = (la, lb, drop) => {
      const byId = new Map();
      for (const x of la) byId.set(String(P2(x).id), [x, null]);
      for (const x of lb) { const k = String(P2(x).id); const v = byId.get(k); if (v) v[1] = x; else byId.set(k, [null, x]); }
      const out = [];
      for (const [k, [xa, xb]] of byId) { if (drop && drop.has(k)) continue; out.push(xa && xb ? pickNewer(xa, xb) : xa || xb); }
      return out;
    };
    // round 9: as sync.js joinGone, a tank on both sides keeps the newer record with both sides' gone / goneAt joined
    const joinT = (la, lb) => la.map((xa) => { const xb = lb.find((y) => String(P2(y).id) === String(P2(xa).id)); if (!xb) return xa;
      const w = pickNewer(xa, xb), l = w === xa ? xb : xa, W = P2(w), Lg = P2(l); const wg = Array.isArray(W.gone) ? W.gone : [], add = (Array.isArray(Lg.gone) ? Lg.gone : []).filter((x) => !wg.includes(x));
      return add.length ? { ...w, description: JSON.stringify({ ...W, gone: [...wg, ...add], goneAt: { ...(Lg.goneAt || {}), ...(W.goneAt || {}) } }) } : w; }).concat(lb.filter((y) => !la.some((xa) => String(P2(xa).id) === String(P2(y).id))));
    this.lists = { tanks: joinT(A.tanks, B.tanks), log: mergeList(A.log, B.log, this.delIds), supplies: A.supplies, deleted: A.deleted.concat(B.deleted) };
    this.forked = false; this.sides = null;
    const rows = []; for (const it of A.tanks) { const t = P(it.description); if (t) for (const row of t.livestock || []) if (row && row.base) rows.push({ tank: t.id, row }); } const gone = {}; for (const it of A.tanks) { const t = P(it.description); if (t && Array.isArray(t.gone) && t.gone.length) gone[t.id] = t.gone; } const goneAt = {}; for (const it of A.tanks) { const t = P(it.description); if (t && t.goneAt) goneAt[t.id] = t.goneAt; } const r = FL.fishRecount(this.lists, { rows, gone, goneAt }, OPTS(now)); if (r.result.ok) this.apply(r.ops);
    return { done: true, res: r.result };
  }
  act(a) {
    if (a.k === "fork") { if (this.forked) return { done: false }; this.fork(); return { done: true }; }
    if (a.k === "merge") return this.merge(a.now);
    if (this.forked) {
      // between syncs each side logs on rows that exist already
      const ok = (a.k === "log" && this.hrow(a.tank, a.what)) || a.k === "del" || (a.k === "eentry" && ["count", "date", "type"].includes(a.f)) || (a.k === "etank" && a.op === "count" && this.hrow(a.tank, a.what));
      if (!ok) return { done: false };
      this.lists = this.sides[a.side || 0];
      if ((a.k === "log" || a.k === "etank") && !(this.tank(a.tank).livestock || []).some((x) => x && String(x.name).toLowerCase() === String(a.what).toLowerCase())) { this.lists = this.sides[0]; return { done: false }; }
      const sv = this.flags.length, r = this.act1(a); this.flags.length = sv; // refusals are judged per side; no global check while apart
      if (r.done && a.k === "del") this.delIds.add(String(this._lastDel));
      return r;
    }
    return this.act1(a);
  }
  act1(a) {
    const T = this.tanks(), ti = a.tank, t = T[ti], now = a.now;
    if (a.k === "log") {
      const r = this.hrow(ti, a.what);
      if (!r && ["loss", "sale", "birth"].includes(a.type)) return { done: false };
      if (r && (a.type === "loss" || a.type === "sale") && a.off === 0 && this.cardOver(ti, a.what, a.count)) {
        const at = this.oracleRow(r, { date: dateOf(now, a.off), ts: now });
        if (at >= a.count && process.env.CARDFLAG) this.flags.push({ kind: "card-refuses-backdated", what: a.what, today: this.codeCount(ti, a.what), at, count: a.count });
        return { done: false, why: "card-over" };
      }
      const date = dateOf(now, a.off);
      const args = { tank: t.id, type: a.type, what: a.what, count: a.count, date };
      if (!r) args.as_new = true;
      const res = this.run(FL.fishLog, args, now);
      if (a.type === "loss" || a.type === "sale") this.judge("log", res.ok, r, a.count, date, now, res.error);
      if (!res.ok) return { done: false, res };
      const row = r || this.newRow(ti, a.what, null);
      this.rec(res.id, row.hid, a.type, a.count, date, now); this.ids[a.gid] = [res.id];
      return { done: true, res };
    }
    if (a.k === "move") {
      const r = this.hrow(ti, a.what); if (!r) return { done: false };
      if (!a.off && this.cardOver(ti, a.what, a.count)) return { done: false, why: "card-over" };
      const date = dateOf(now, a.off);
      const res = this.run(FL.fishMove, { from: T[ti].id, to: T[1 - ti].id, what: a.what, count: a.count, ...(a.off ? { date } : {}) }, now);
      this.judge("move", res.ok, r, a.count, date, now, res.error);
      if (!res.ok) return { done: false, res };
      const d = this.hrow(1 - ti, a.what) || this.newRow(1 - ti, a.what, null);
      this.rec(res.ids[0], r.hid, "loss", a.count, date, now); this.rec(res.ids[1], d.hid, "added", a.count, date, now);
      this.ids[a.gid] = res.ids; return { done: true, res };
    }
    if (a.k === "etank") {
      // Edit Tank, as the card saves it: rows keep their saved fields (found by data-orig), then a hand Count for a changed / new count
      const raw = t.livestock || [];
      const r = this.hrow(ti, a.what);
      let ls, logCount = null, note;
      if (a.op === "count") {
        if (r) {
          const from = this.codeCount(ti, a.what); if (from === a.count) return { done: false };
          ls = raw.map((x) => (x.name === a.what ? { ...x, count: a.count } : { ...x })); logCount = a.count; note = `Changed in Edit Tank (was ${from})`;
        } else { if (raw.some((x) => String(x.name).toLowerCase() === a.what.toLowerCase())) return { done: false }; /* the card refuses a name twice */ ls = raw.map((x) => ({ ...x })).concat([{ name: a.what, count: a.count, fresh: true }]); logCount = a.count; note = "Set in Edit Tank"; }
      } else if (a.op === "rename") {
        if (!r) return { done: false };
        const nn = a.what + " Prime"; if (this.hrow(ti, nn)) return { done: false };
        ls = raw.map((x) => { const { renamedFrom, ...k } = x; return x.name === a.what ? { ...k, name: nn, renamedFrom: a.what } : { ...k }; });
      } else if (a.op === "remove") {
        if (!r) return { done: false };
        ls = raw.filter((x) => x.name !== a.what).map((x) => ({ ...x }));
      }
      const res = this.run(FL.fishTankUpdate, { tank: t.id, changes: { livestock: ls } }, now);
      if (!res.ok) return { done: false };
      if (a.op === "rename") r.name = a.what + " Prime";
      if (a.op === "remove") r.alive = false;
      if (logCount == null) return { done: true };
      const row = r || this.newRow(ti, a.what, a.count);
      const res2 = this.run(FL.fishLog, { tank: t.id, type: "count", what: a.what, count: logCount, note, extra: { hand: true } }, now);
      if (!res2.ok) { this.flags.push({ kind: "hand-count-refused", err: res2.error }); return { done: true }; }
      const he = this.entries().find((x) => x.id === res2.id); this.rec(res2.id, row.hid, "count", logCount, he ? he.date : dateOf(now, 0), now); if (he && he.date !== dateOf(now, 0)) this.handMoved = (this.handMoved || 0) + 1; this.ids[a.gid] = [res2.id];
      return { done: true, res: res2 };
    }
    if (a.k === "del") {
      const id = (this.ids[a.ref] || [])[a.which || 0];
      if (!id || !this.ent[id]) return { done: false };
      if (process.env.SKIPDEAD && !this.rows.find((x) => x.hid === this.ent[id].hid).alive) return { done: false };
      const snap = this.unfreezeH(id);
      const res = this.run(FL.fishLogRemove, { id }, now);
      if (!res.ok) { if (snap) { snap.r.base = snap.base; snap.r.frozen = snap.frozen; } return { done: false, res }; }
      this._lastDel = id;
      delete this.ent[id]; return { done: true, res };
    }
    if (a.k === "eentry") {
      // Edit Entry on a livestock entry, through fish_edit as the card does
      const id = (this.ids[a.ref] || [])[a.which || 0];
      const m = id && this.ent[id]; if (!m) return { done: false };
      if (process.env.SKIPDEAD && !this.rows.find((x) => x.hid === m.hid).alive) return { done: false };
      const e = this.entries().find((x) => x.id === id); if (!e) return { done: false };
      const ch = {}, nm = { ...m };
      if (a.f === "count") { if (a.v === e.count) return { done: false }; ch.count = a.v; nm.count = a.v; }
      else if (a.f === "date") { const d = dateOf(now, a.v); if (d === e.date) return { done: false }; ch.date = d; nm.date = d; }
      else if (a.f === "type") { if (a.v === e.type) return { done: false }; ch.type = a.v; nm.type = a.v; }
      else if (a.f === "what" || a.f === "tank") {
        const nti = a.f === "tank" ? 1 - this.tanks().findIndex((x) => x.id === ((e.fx && e.fx.tank) || e.tankId)) : this.tanks().findIndex((x) => x.id === ((e.fx && e.fx.tank) || e.tankId));
        if (nti < 0 || nti > 1) return { done: false };
        const what = a.f === "what" ? a.v : e.what;
        if (a.f === "what" && what === e.what) return { done: false };
        // the card's Edit Entry: What is a free text box; tank is a pick list
        if (a.f === "what") ch.what = what; else ch.tankId = this.tank(nti).id;
        const dr = this.hrow(nti, what);
        if (!dr && process.env.NOORPHAN) return { done: false };
        if (!dr && !["added", "count"].includes(e.type)) {
          // rule: Edit Entry to an animal / tank without that row refuses a Loss, Sale or Birth
          const res = this.run(FL.fishEdit, { id, changes: ch }, now);
          if (res.ok) this.flags.push({ kind: "edit-to-missing-row-accepted", type: e.type, f: a.f });
          return { done: false, res };
        }
        nm.hid = dr ? dr.hid : this.newRow(nti, what, null).hid; nm._orphan = !dr;
      }
      const snap = this.unfreezeH(id);
      const res = this.run(FL.fishEdit, { id, changes: ch }, now);
      const r = this.rows.find((x) => x.hid === nm.hid);
      if (nm.type === "loss" || nm.type === "sale") {
        const save = this.ent[id]; delete this.ent[id];
        const at = this.oracleRow(r, nm); this.ent[id] = save;
        if (at !== null && !res.ok && /^Only /.test(res.error || "") && at >= nm.count) this.flags.push({ kind: "edit-refused-but-enough", at, count: nm.count, err: res.error, f: a.f });
        if (res.ok && at !== null && at < nm.count) this.flags.push({ kind: "edit-accepted-not-enough", at, count: nm.count, f: a.f });
      }
      if (!res.ok && snap) { snap.r.base = snap.base; snap.r.frozen = snap.frozen; }
      if (!res.ok) { if (nm._orphan) { this.rows.pop(); } return { done: false, res }; }
      delete nm._orphan; this.ent[id] = nm; return { done: true, res };
    }
    throw new Error("bad action " + a.k);
  }
  check() {
    if (this.forked) return [];
    const bad = this.flags.splice(0);
    const E = this.entries();
    for (const id of Object.keys(this.ent)) { const m = this.ent[id], e = E.find((x) => x.id === id); if (!e) bad.push({ kind: "entry-lost", id }); else if (e.count !== m.count || e.type !== m.type || e.date !== m.date) bad.push({ kind: "entry-changed", id }); }
    for (let ti = 0; ti < 2; ti++) {
      const t = this.tank(ti), seen = new Set();
      for (const r of this.rows.filter((x) => x.alive && x.ti === ti)) {
        const oc = this.oracleRow(r), cc = this.codeCount(ti, r.name); seen.add(r.name);
        const hasEnt = r.base != null || r.uncounted || Object.values(this.ent).some((e) => e.hid === r.hid);
        if (cc === undefined) { if (hasEnt) bad.push({ kind: "row-missing", tank: t.name, what: r.name, oracle: oc }); else r.alive = false; continue; }
        if ((oc === null ? cc !== null : (cc ?? 0) !== oc)) bad.push({ kind: "count", tank: t.name, what: r.name, code: cc, oracle: oc });
      }
      for (const x of t.livestock || []) if (!seen.has(x.name)) bad.push({ kind: "extra-row", tank: t.name, what: x.name, code: x.count });
    }
    return bad;
  }
}
module.exports = { Sim, FL, mulberry, NAMES, DAY, dateOf };
