// Round 5 (lib10): oracle follows AGENTS.md "Livestock counts come from the log" (real fx.from, live start + base.off,
// text counts until a Count logged after, voice entries only on the row the voice rule matched, fx {tank} rows).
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
// The row an entry counts on, by the documented rules (AGENTS.md): an old entry that recorded fx {tank} and no row changed
// no row "(and isn't a Count)"; an old voice entry the voice rule didn't match changed no row ("on a one-row tank, that row,
// except an Added"). Evaluated on the entry as it is now (its type may have been edited).
// R6: "an old entry with no animal named was counted on the only row of a one-row tank" (rule "noname"; one-row when logged)
const effHid = (m) => (m.rule === "noname" ? (m.oneRowHid ?? null) : m.rule === "fxtank" ? (m.type === "count" ? m.nameHid : null) : m.rule === "voice-none" ? (m.oneRowHid != null && m.type !== "added" ? m.oneRowHid : null) : m.hid);
const effOf = (o) => (o.type === "added" || o.type === "birth" ? o.count : o.type === "loss" || o.type === "sale" ? -o.count : 0);
function replay(s, es) { let n = s; for (const e of es) n = e.type === "count" ? e.count : e.type === "added" ? (n ?? 0) + e.count : n == null ? null : e.type === "birth" ? n + e.count : Math.max(0, n - e.count); return n; }
// the voice script's rule (tankEffect): exact name ignoring case, then the first row (list order) containing the word or inside it
function voicePick(names, word) {
  const w = String(word).toLowerCase().trim(); if (!w) return -1;
  let i = names.findIndex((x) => x.toLowerCase().trim() === w); if (i >= 0) return i;
  return names.findIndex((x) => { const xl = x.toLowerCase(); return xl.includes(w) || w.includes(xl) || w.includes(xl.split(" (")[0]); });
}
// "match loosely (plurals ignored, whole words)"
const pkey = (x) => String(x).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean).map((w) => (w.length > 3 && w.endsWith("ies") ? w.slice(0, -3) + "y" : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w)).join(" ");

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
  newRow(ti, name, base) { const r = { hid: this.rows.length + 1, ti, name, base, alive: true, tags: new Set() }; this.rows.push(r); if (this.setupDone) (this.multi = this.multi || {})[ti] = true; return r; }
  // labels for a failure on row r, so failures that come from a gap in AGENTS.md group apart (see report.md)
  tagOf(r) {
    if (!r) return "";
    const t = new Set(r.tags || []);
    if (this.multi && this.multi[r.ti] && r.oneRowVoice) t.add("onerow?");
    return t.size ? "~" + [...t].sort().join("~") : "";
  }
  // oracle count of a harness row, optionally only entries before (date, ts). AGENTS.md: "a livestock row's number = its
  // baseline + its log entries on that tank in date order (same date: order logged): Count sets, Added / Birth add,
  // Loss / Sale subtract, never below 0"; an old row keeps "the difference (base.off, as of its last entry then, base.at)
  // until a newer Count" (newer read as: dated after base.at).
  rowEntries(r) { return Object.values(this.ent).filter((e) => effHid(e) === r.hid).sort(byWhen); }
  // Round 6 (lib11): AGENTS.md "the row stays live with the difference kept (base.off, as of its last entry then, base.at):
  // the replay adds it at that point in the history (after the entries it covers, before anything later), so later entries
  // work on the corrected number and a Count after it sets the number outright" -> off is added once, just before the first
  // entry dated after base.at (or at the end / at `before` when nothing later comes first), never at the end.
  oracleRow(r, before) {
    // text typed in Edit Tank: no known start (unknown until a Count); an old "lots" row has a live start (r.base)
    let n = r.textTyped ? null : r.base == null ? (r.text != null ? null : 0) : r.base;
    let applied = !r.at;
    const applyOff = () => { if (!applied) { applied = true; if (n != null) n = Math.max(0, n + r.off); } };
    for (const e of this.rowEntries(r)) {
      if (before && byWhen(e, before) >= 0) break;
      if (!applied && byWhen(e, r.at) > 0) applyOff();
      if (e.type === "count") n = e.count;
      // a number typed as text with no start: unknown until a Count (as R5)
      else n = n == null ? null : e.type === "added" || e.type === "birth" ? n + e.count : Math.max(0, n - e.count);
    }
    if (!before || byWhen(before, r.at || before) > 0) applyOff();
    return n;
  }
  // "A count written as text ("lots") stays text ... until a Count logged after it gives the row a number"
  textShown(r) { return r.text != null && !this.rowEntries(r).some((e) => e.type === "count" && e.ts > r.textAt) ? r.text : null; }
  // older data (LEGACY=2): rows typed with a number (or "lots"), no base, with log entries written as old builds wrote them.
  // L.old entries come from the generator with the real fx the old build recorded (from = the number before, in the order logged).
  setupOld(now, L) {
    for (const [ti, rows] of [[0, L.rows.filter((x) => x.ti === 0)], [1, L.rows.filter((x) => x.ti === 1)]]) {
      const t = this.tank(ti), it = this.lists.tanks.find((x) => P(x.description).id === t.id);
      it.description = JSON.stringify({ ...t, livestock: rows.map((x) => ({ name: x.name, count: x.count })) });
    }
    for (const x of L.rows) this.newRow(x.ti, x.name, null);
    this.setupDone = true;
    const hidOf = (ti, name) => this.rows.find((r) => r.ti === ti && r.name === name).hid;
    L.old.forEach((o, k) => {
      const t = this.tank(o.ti), id = o.source === "ha" ? `ha-old-${k + 1}` : `old-${k + 1}`, date = dateOf(now, o.off), ts = o.ts;
      const fx = o.fx ? { tank: t.id, ...o.fx } : undefined;
      const e = { v: 1, updated: ts, id, ts, sortKey: 1, source: o.source || "app", tankId: t.id, date, type: o.type, what: o.what, count: o.count, ...(o.note ? { note: o.note } : {}), ...(fx ? { fx } : {}) };
      this.lists.log.push({ uid: `u${++this.u}`, summary: `${date} · ${t.name} · ${o.type}`, status: "needs_action", description: JSON.stringify(e) });
      const h = hidOf(o.ti, o.name);
      if ((o.rule === "voice-none" || o.rule === "noname") && o.oneRow) this.rows.find((y) => y.hid === h).oneRowVoice = true;
      if (o.rule === "noname" && o.oneRow && o.type === "added") this.rows.find((y) => y.hid === h).tags.add("nonameadded?");
      const was = /\(was (\d+)\)/i.exec(o.note || "");
      this.rec(id, h, o.type, o.count, date, ts, { old: true, ...(fx && typeof fx.from === "number" ? { from: fx.from } : {}), ...(was ? { was: +was[1] } : {}),
        ...(o.rule === "fxtank" ? { rule: "fxtank", nameHid: h } : o.rule === "voice-none" ? { rule: "voice-none", oneRowHid: o.oneRow ? h : null } : o.rule === "noname" ? { rule: "noname", oneRowHid: o.oneRow ? h : null } : {}) });
      this.ids[10001 + k] = [id];
    });
    for (const x of L.rows) {
      const r = this.rows.find((y) => y.ti === x.ti && y.name === x.name);
      const E = this.rowEntries(r), n = FL.countOf(x.count);
      const sum = (es) => es.reduce((s, o) => s + effOf(o), 0);
      const fc = E.findIndex((o) => o.type === "count");
      // "start" before the first Count: "the number before its first Count (fx.from, or "(was N)" in the note), else as if
      // that Count matched"; R6: "When the number before the first Count could only be reached from a negative start, the
      // Count is taken as having matched."
      const countStart = () => {
        const c0 = E[fc], pre = E.slice(0, fc), v = c0.from != null ? c0.from : c0.was != null ? c0.was : null;
        let st = v != null ? v - sum(pre) : null, tgt = v;
        if (st == null || st < 0) { st = c0.count - sum(pre); tgt = c0.count; }
        if (st >= 0 && replay(st, pre) !== tgt) r.tags.add("start?"); // reachable only through the floor at 0: AGENTS.md unclear
        return st; // may still be negative: AGENTS.md doesn't say what then
      };
      if (n === null) {
        // "A count written as text ... (kept in base.text, from base.textAt: just after the row's old history, the same on
        // every device ...)"
        r.text = String(x.count); r.textAt = Math.max(1, ...E.map((o) => o.ts + 1));
        // "A row not counted ("lots") with numbers in its history gets a live start the same way; its text shows until a
        // newer Count." Numbers in its history: replaying it from no number gives a number (a Count or an Added).
        if (replay(null, E) == null) { r.base = null; continue; }
        if (fc >= 0) { let st = countStart(); if (st < 0) { r.tags.add("start?"); st = 0; } r.base = st; }
        else { r.base = 0; r.tags.add("lots0?"); } // no Count, no today's number: AGENTS.md gives no start (the app uses 0)
        continue;
      }
      let s;
      if (fc >= 0) {
        s = countStart();
        if (s < 0) {
          // even "as if that Count matched" needs a negative start: AGENTS.md is silent; use its general rule for a row from
          // before these rules ("a starting number that replays its whole history to today's number": today minus every
          // entry's effect), else 0
          r.tags.add("start?"); const s0 = n - sum(E); s = s0 >= 0 ? s0 : 0;
        }
      } else {
        // no Count: a start that replays its history to today's number
        const s0 = n - sum(E); s = s0 >= 0 && replay(s0, E) === n ? s0 : null;
        if (s == null) for (let c = 0; c <= n + E.reduce((a, o) => a + o.count, 0); c++) if (replay(c, E) === n) { s = c; break; }
        if (s == null) { s = Math.max(0, s0); r.tags.add("start?"); } // AGENTS.md doesn't say which start a row with no fitting start gets
      }
      r.base = s;
      const R = replay(s, E);
      // "when no start fits ... the row stays live with the difference kept (base.off, as of its last entry then, base.at)"
      if (R !== n && E.length) { r.off = n - R; const last = E[E.length - 1]; r.at = { date: last.date, ts: last.ts, seq: last.seq }; this.offRows = (this.offRows || 0) + 1; }
    }
  }
  deadOf(m) { const h = effHid(m); const r = h == null ? null : this.rows.find((x) => x.hid === h); return !!(r && !r.alive); }
  codeRaw(ti, name) { const t = this.tank(ti); const x = (t.livestock || []).find((y) => y.name === name); return x ? x.count : undefined; }
  codeCount(ti, name) { const c = this.codeRaw(ti, name); return c === undefined ? undefined : FL.countOf(c); }
  rec(id, hid, type, count, date, ts, extra) { this.seq = (this.seq || 0) + 1; this.ent[id] = { id, hid, type, count, date, ts, seq: this.seq, ...(extra || {}) }; }
  // the row an entry with this name means (AGENTS.md: exact, then ignoring case, then a renamed row's old names, then the
  // voice script's rule; a voice entry it doesn't match: none, or the only row except for an Added; others: loosely)
  specRow(ti, what, source, type) {
    const rs = this.rows.filter((x) => x.alive && x.ti === ti);
    // no animal named (an old entry moved to another tank): the only row of a one-row tank (AGENTS.md names no exception)
    if (what === undefined || what === null || what === "") return rs.length === 1 ? rs[0] : null;
    const w = String(what);
    let r = rs.find((x) => x.name === w) || rs.find((x) => x.name.toLowerCase() === w.toLowerCase().trim()) || rs.find((x) => (x.oldNames || []).some((a) => a.toLowerCase() === w.toLowerCase()));
    if (r) return r;
    const v = voicePick(rs.map((x) => x.name), w); if (v >= 0) return rs[v];
    if (source === "ha") return rs.length === 1 && type !== "added" ? rs[0] : null;
    const k = pkey(w); return rs.find((x) => pkey(x.name) === k) || null;
  }
  // card: "Only N X In Tank" against today's number
  cardOver(ti, name, count) { const c = this.codeCount(ti, name); return c != null && count > c; }
  // a refusal or acceptance of a Loss / Sale at a date, compared with the oracle (not while the row's number is text:
  // AGENTS.md doesn't say what "enough" is then)
  judge(kind, accepted, r, count, date, ts, err) {
    if (!r || this.textShown(r) != null) return;
    const at = this.oracleRow(r, { date, ts });
    if (at === null) return;
    if (!accepted && /^Only /.test(err || "") && at >= count) this.flags.push({ kind: "refused-but-enough" + this.tagOf(r), what: r.name, at, count, err });
    if (accepted && at < count) this.flags.push({ kind: "accepted-not-enough" + this.tagOf(r), what: r.name, at, count });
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
      } else if (a.op === "text") {
        // Edit Tank with the count typed as text: "typing text in Edit Tank sets it again"
        if (!r || this.codeRaw(ti, a.what) === "lots") return { done: false };
        ls = raw.map((x) => (x.name === a.what ? { ...x, count: "lots" } : { ...x }));
      } else if (a.op === "remove") {
        if (!r) return { done: false };
        ls = raw.filter((x) => x.name !== a.what).map((x) => ({ ...x }));
      }
      const res = this.run(FL.fishTankUpdate, { tank: t.id, changes: { livestock: ls } }, now);
      if (!res.ok) return { done: false };
      if (a.op === "rename") { (r.oldNames = r.oldNames || []).push(r.name); r.name = a.what + " Prime"; }
      if (a.op === "text") { r.text = "lots"; r.textAt = now; r.textTyped = true; }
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
      if (process.env.SKIPDEAD && this.deadOf(this.ent[id])) return { done: false };
      const res = this.run(FL.fishLogRemove, { id }, now);
      if (!res.ok) return { done: false, res };
      this._lastDel = id;
      delete this.ent[id]; return { done: true, res };
    }
    if (a.k === "eentry") {
      // Edit Entry on a livestock entry, through fish_edit as the card does
      const id = (this.ids[a.ref] || [])[a.which || 0];
      const m = id && this.ent[id]; if (!m) return { done: false };
      if (process.env.SKIPDEAD && this.deadOf(m)) return { done: false };
      const e = this.entries().find((x) => x.id === id); if (!e) return { done: false };
      const ch = {}, nm = { ...m };
      if (a.f === "count") { if (a.v === e.count) return { done: false }; ch.count = a.v; nm.count = a.v; }
      else if (a.f === "date") { const d = dateOf(now, a.v); if (d === e.date) return { done: false }; ch.date = d; nm.date = d; }
      else if (a.f === "type") { if (a.v === e.type) return { done: false }; ch.type = a.v; nm.type = a.v; if (m.rule === "noname" && (a.v === "added" || e.type === "added")) { const rr = this.rows.find((x) => x.hid === m.oneRowHid); if (rr) rr.tags.add("nonameadded?"); } }
      else if (a.f === "what" || a.f === "tank") {
        const nti = a.f === "tank" ? 1 - this.tanks().findIndex((x) => x.id === ((e.fx && e.fx.tank) || e.tankId)) : this.tanks().findIndex((x) => x.id === ((e.fx && e.fx.tank) || e.tankId));
        if (nti < 0 || nti > 1) return { done: false };
        const what = a.f === "what" ? a.v : e.what;
        if (a.f === "what" && what === e.what) return { done: false };
        // the card's Edit Entry: What is a free text box; tank is a pick list
        if (a.f === "what") ch.what = what; else ch.tankId = this.tank(nti).id;
        // AGENTS.md: "Edit Entry changing What or tank takes the claim back", and entries without a row id are "matched by
        // name: exact, then ignoring case, then a renamed row's old names, then the voice script's rule" (STRICTWHAT=1: exact
        // or ignoring case only, as run9 expected)
        const dr = process.env.STRICTWHAT ? this.hrow(nti, what) : this.specRow(nti, what, e.source, e.type);
        if (!dr && process.env.NOORPHAN) return { done: false };
        if (!dr && (what === undefined || what === "")) {
          // no animal named and no row it counts on: nothing to start a row with, so the edit is refused
          const res = this.run(FL.fishEdit, { id, changes: ch }, now);
          if (res.ok) this.flags.push({ kind: "edit-noname-accepted", type: e.type, f: a.f });
          return { done: false, res };
        }
        if (dr && (what === undefined || what === "") && e.type === "added") dr.tags.add("nonameadded?");
        if (!dr && !["added", "count"].includes(e.type)) {
          // rule: Edit Entry to an animal / tank without that row refuses a Loss, Sale or Birth
          const res = this.run(FL.fishEdit, { id, changes: ch }, now);
          if (res.ok) this.flags.push({ kind: "edit-to-missing-row-accepted", type: e.type, f: a.f });
          return { done: false, res };
        }
        nm.hid = dr ? dr.hid : this.newRow(nti, what, null).hid; nm._orphan = !dr;
        delete nm.rule; delete nm.nameHid; delete nm.oneRowHid; // a new animal or tank: matched by name from now on
      }
      const res = this.run(FL.fishEdit, { id, changes: ch }, now);
      const r = this.rows.find((x) => x.hid === effHid(nm));
      // (not for a removed row: "Rows removed in Edit Tank are remembered ... those entries count on no row")
      if (r && r.alive && this.textShown(r) == null && (nm.type === "loss" || nm.type === "sale")) {
        const save = this.ent[id]; delete this.ent[id];
        const at = this.oracleRow(r, nm); this.ent[id] = save;
        if (at !== null && !res.ok && /^Only /.test(res.error || "") && at >= nm.count) this.flags.push({ kind: "edit-refused-but-enough" + this.tagOf(r), at, count: nm.count, err: res.error, f: a.f });
        if (res.ok && at !== null && at < nm.count) this.flags.push({ kind: "edit-accepted-not-enough" + this.tagOf(r), at, count: nm.count, f: a.f });
      }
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
        const oc = this.oracleRow(r), tx = this.textShown(r), raw = this.codeRaw(ti, r.name), cc = raw === undefined ? undefined : FL.countOf(raw); seen.add(r.name);
        const hasEnt = r.base != null || r.text != null || this.rowEntries(r).length > 0;
        if (raw === undefined) { if (hasEnt) bad.push({ kind: "row-missing" + this.tagOf(r), tank: t.name, what: r.name, oracle: tx ?? oc }); else r.alive = false; continue; }
        if (tx != null) { if (raw !== tx) bad.push({ kind: "text-lost" + this.tagOf(r), tank: t.name, what: r.name, code: raw, oracle: tx }); continue; }
        if (typeof raw === "string" && raw.trim() !== "" && cc === null) { bad.push({ kind: "text-kept" + this.tagOf(r), tank: t.name, what: r.name, code: raw, oracle: oc }); continue; }
        if ((oc === null ? cc !== null : (cc ?? 0) !== oc)) bad.push({ kind: "count" + this.tagOf(r), tank: t.name, what: r.name, code: raw, oracle: oc });
      }
      for (const x of t.livestock || []) if (!seen.has(x.name)) bad.push({ kind: "extra-row", tank: t.name, what: x.name, code: x.count });
    }
    return bad;
  }
}
module.exports = { Sim, FL, mulberry, NAMES, DAY, dateOf };
