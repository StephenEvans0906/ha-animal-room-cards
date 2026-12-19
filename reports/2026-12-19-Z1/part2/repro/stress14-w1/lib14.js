// Round 9 (lib14): every text period counts (base.textHist: a text typed again keeps the earlier periods); a removed row
// comes back for the other side's Added / Count after the removal even when the removing side's record won (already the
// R8 oracle); a kept removed row counts only entries since the removal (already the R8 oracle). See report.md.
// Round 8 (lib13): text period judged by history position (inText); rename / remove while apart in sync runs
// (per-side row views, merged as joinGone / fish_recount say).
// Round 7 (lib12): the sync goes through the real sync.js (cleanHA + planSync with the last sync's base, its ops applied
// to each side, then the app's fish_recount and its follow-up sync); the oracle follows bcb6573's AGENTS.md (text rows
// don't refuse on or after the day the text began; no-name old Added changed no row; an edited entry matched by name).
// Round 5 (lib10): oracle follows AGENTS.md "Livestock counts come from the log" (real fx.from, live start + base.off,
// text counts until a Count logged after, voice entries only on the row the voice rule matched, fx {tank} rows).
// Round 4: counts-from-log stress harness. Oracle: baseline + entries in date order (same date: ts), Count sets,
// Added/Birth add, Loss/Sale subtract, floor 0. Rows are tracked by the harness's own identity (hid), so a rename
// keeps its history and an entry moved by Edit Entry follows the user's intent.
const path = require("path");
const REPO = process.env.REPO || "/root/w/zw2";
const FL = require(path.join(REPO, "app/www/fishlogic.js"));
const SY = require(path.join(REPO, "app/www/sync.js"));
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
// R7: "an old entry with no animal named was counted on the only row of a one-row tank (except an Added, which made a row)"
const effHid = (m) => (m.rule === "noname" ? (m.oneRowHid != null && m.type !== "added" ? m.oneRowHid : null) : m.rule === "fxtank" ? (m.type === "count" ? m.nameHid : null) : m.rule === "voice-none" ? (m.oneRowHid != null && m.type !== "added" ? m.oneRowHid : null) : m.hid);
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
    // R8: the tank has one row now (a row was removed) and an old no-name / unmatched voice entry logged when it had another
    // count: the code reads "one-row tank" now (accepted item: the one-row tank judged at first touch, a variant)
    const live = this.rows.filter((x) => x.alive && x.ti === r.ti);
    if (live.length === 1 && Object.values(this.ent).some((e) => (e.rule === "noname" || e.rule === "voice-none") && e.ti === r.ti && effHid(e) !== r.hid && e.type !== "added")) t.add("onerow?");
    // R8: another live row on the tank has this row's former name (or this row has the other's): AGENTS.md doesn't say whether
    // an old entry edited to that name escapes the new row's base.not
    if (live.some((x) => x !== r && ((r.oldNames || []).some((a) => a.toLowerCase() === x.name.toLowerCase()) || (x.oldNames || []).some((a) => a.toLowerCase() === r.name.toLowerCase())))) t.add("samename?");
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
      const was = /\(was (\d+)\)/i.exec(o.note || "");
      this.rec(id, h, o.type, o.count, date, ts, { old: true, ti: o.ti, ...(fx && typeof fx.from === "number" ? { from: fx.from } : {}), ...(was ? { was: +was[1] } : {}),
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
    // no animal named (an old entry moved to another tank): the only row of a one-row tank, "except an Added" (R7)
    if (what === undefined || what === null || what === "") return rs.length === 1 && type !== "added" ? rs[0] : null;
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
  // R7: "A row showing text has no number to refuse by: a Sale, Loss or Move dated on or after the day the text began is
  // saved and the text stays (dated before it, the number then still counts)." The day the text began: base.textAt as a
  // date, in the zone the dates are written in.
  textDay(r) { return r.textAt > 1 ? FL.localDate(r.textAt, DASH ? -420 : undefined) : ""; }
  // R8: "A row has no number to refuse by where it showed text: an entry placed in the history on or after the day the text
  // began and before the first Count logged after it (that Count's place in date order) is saved, whether logged, edited or
  // backdated, and the text stays until that Count; placed before the text began, or after that Count, the number there
  // counts." `at` is the entry's place (date, ts); the entry itself is not in this.ent while it is judged.
  // R9: "an entry placed in the history on or after the day a text began and before the earliest-dated Count logged after
  // that (every time the text was set counts: base.textHist keeps the earlier starts) is saved": the entry is in a text
  // period when it is in the period of any start (r.textHist: earlier starts; r.textAt: the latest).
  inText(r, at) {
    if (r.text == null) return false;
    const starts = (r.textHist || []).concat([r.textAt]);
    const E = this.rowEntries(r);
    const inP = (s) => (s <= 1 || at.date >= this.dayOf(s)) && !E.some((e) => e.type === "count" && e.ts > s && byWhen(e, at) < 0);
    const res = starts.some(inP);
    if (res && !inP(r.textAt)) this.textEarlier = (this.textEarlier || 0) + 1; // (stats only) in an earlier period alone
    return res;
  }
  dayOf(ts) { return ts > 1 ? FL.localDate(ts, DASH ? -420 : undefined) : ""; }
  judge(kind, accepted, r, count, date, ts, err) {
    if (!r) return;
    if (this.inText(r, { date, ts, seq: Infinity })) {
      if (!accepted && /^Only /.test(err || "")) this.flags.push({ kind: "refused-text" + this.tagOf(r), what: r.name, count, date, err });
      if (this.textShown(r) == null) this.textPast = (this.textPast || 0) + 1; // R8: in the text period before the Count that ended it
      this.textJudged = (this.textJudged || 0) + 1; if (accepted && this.oracleRow(r, { date, ts }) != null && this.oracleRow(r, { date, ts }) < count) this.textOver = (this.textOver || 0) + 1;
      return;
    }
    if (r.text != null) this.textBefore = (this.textBefore || 0) + 1; // a text row, placed outside its text period: by number
    const at = this.oracleRow(r, { date, ts });
    if (at === null) return;
    if (!accepted && /^Only /.test(err || "") && at >= count) this.flags.push({ kind: "refused-but-enough" + this.tagOf(r), what: r.name, at, count, err });
    if (accepted && at < count) this.flags.push({ kind: "accepted-not-enough" + this.tagOf(r), what: r.name, at, count });
  }
  // R7: the two devices are synced by the real sync.js. At the fork both sides hold the same lists, as right after a sync,
  // so the last sync's base is baseOf(those lists) (runSync keeps baseOf(phone lists) after a sync that left nothing
  // different). sides[0] is the phone, sides[1] Home Assistant.
  fork() { this.sides = [this.lists, JSON.parse(JSON.stringify(this.lists))]; this.syncBase = SY.baseOf(this.lists); this.forked = true;
    // R8: each side's view of the harness rows (name, alive, old names), so a rename or a removal on one side shows only there
    this.forkView = this.snapView(); this.views = [this.snapView(), this.snapView()]; this.cur = 0; this.forkStruct = new Map(); }
  snapView() { return new Map(this.rows.map((r) => [r.hid, { name: r.name, alive: r.alive, oldNames: (r.oldNames || []).slice() }])); }
  loadView(side) {
    if (this.cur === side) return;
    this.views[this.cur] = this.snapView();
    const v = this.views[side];
    for (const r of this.rows) { const x = v.get(r.hid); if (x) { r.name = x.name; r.alive = x.alive; r.oldNames = x.oldNames.slice(); } }
    this.cur = side;
  }
  // R8: the rows as the sync leaves them, by AGENTS.md:
  // - "a rename made on the other side only stays" (a rename on the winner's side stays as the newer record): renamed name;
  // - a row removed on one side: "a removed row still in the tank is removed, unless an Added or a Count was logged on it
  //   after goneAt (then it stays, counted from the entries since alone)": a new harness row (start 0) holding the entries
  //   logged after the removal; the entries before it count on no row.
  mergeViews() {
    this.views[this.cur] = this.snapView();
    for (const r of this.rows.slice()) {
      const f = this.forkView.get(r.hid); if (!f) continue;
      const st = this.forkStruct.get(r.hid);
      if (!st) { r.name = f.name; r.alive = f.alive; r.oldNames = f.oldNames.slice(); continue; }
      const v = this.views[st.side].get(r.hid), o = this.views[1 - st.side].get(r.hid);
      if (st.op === "rename") { r.name = v.name; r.alive = true; r.oldNames = v.oldNames.slice(); this.syncRenamed = (this.syncRenamed || 0) + 1; continue; }
      r.alive = false; r.name = o.name; r.oldNames = o.oldNames.slice();
      const since = Object.values(this.ent).filter((e) => effHid(e) === r.hid && e.ts > st.at);
      this.syncRemoved = (this.syncRemoved || 0) + 1;
      if (!since.some((e) => e.type === "added" || e.type === "count")) continue;
      const r2 = this.newRow(r.ti, o.name, null); r2.tags.add("rmapart"); r2.oldNames = o.oldNames.slice();
      for (const e of since) { e.hid = r2.hid; delete e.rule; delete e.nameHid; delete e.oneRowHid; }
      this.syncKept = (this.syncKept || 0) + 1;
    }
    this.views = null; this.forkView = null; this.forkStruct = null;
  }
  // one runSync without its I/O: Home Assistant's records cleaned (cleanHA), planSync with the last sync's base, the plan's
  // haOps applied to Home Assistant as applyHA does (add_item / update_item / remove_item) and phoneOps to the phone as
  // Store.applyOps does; the new base is baseOf(phone) when nothing is left different.
  syncOnce(now) {
    const [Ph, Ha] = this.sides;
    const clean = SY.cleanHA(Ha);
    const plan = SY.planSync({ phone: Ph, ha: clean.lists, base: this.syncBase, now, skipIds: clean.skipIds, uncleaned: clean.uncleaned });
    const applyTo = (L, ops, tag) => { for (const o of ops) { const arr = L[o.list];
      if (o.op === "add") arr.push({ uid: `${tag}${++this.u}`, summary: o.summary, status: o.status === "completed" ? "completed" : "needs_action", description: o.description == null ? "" : String(o.description) });
      else { const k = arr.findIndex((x) => x.uid === o.uid); if (k < 0) throw new Error("sync op on a missing uid " + o.uid);
        if (o.op === "remove") arr.splice(k, 1); else arr[k] = { ...arr[k], ...(o.rename != null ? { summary: String(o.rename) } : {}), ...(o.description != null ? { description: String(o.description) } : {}), ...(o.status ? { status: o.status } : {}) }; } } };
    const nothing = !plan.haOps.length && !plan.phoneOps.length;
    // applyHA: adds and updates in order, then the removes
    applyTo(Ha, plan.haOps.filter((o) => o.op !== "remove").concat(plan.haOps.filter((o) => o.op === "remove")), "h");
    applyTo(Ph, plan.phoneOps, "p");
    const left = SY.differences(Ph, SY.cleanHA(Ha).lists, plan.skip);
    if (!left.length) this.syncBase = SY.baseOf(Ph);
    this.syncStats = this.syncStats || { syncs: 0, joined: 0, conflicts: 0, left: 0, third: 0 };
    this.syncStats.syncs++; this.syncStats.conflicts += plan.counts.conflicts; if (left.length) this.syncStats.left++;
    return { nothing, plan, left, changedPhone: plan.phoneOps.length > 0 };
  }
  // the app's haSync: rowsBefore = rowsNow(), runSync, then recountAfterSync (fish_recount on the phone with those rows, when
  // the sync changed anything); a recount that changed numbers asks for a follow-up sync, whose own recount starts no other.
  // If that last recount still changed something, the next sync carries it (done here so the two sides are one again).
  merge(now) {
    if (!this.forked) return { done: false };
    const rowsNow = (L) => { const rows = [], gone = {}, goneAt = {}; for (const it of L.tanks) { const t = P(it.description); if (!t) continue;
      for (const row of t.livestock || []) if (row && typeof row === "object" && row.base) rows.push({ tank: t.id, row });
      if (Array.isArray(t.gone) && t.gone.length) gone[t.id] = t.gone; if (t.goneAt && typeof t.goneAt === "object") goneAt[t.id] = t.goneAt; } return { rows, gone, goneAt }; };
    let res = null, flagged = false, t = now;
    const sync = () => { const r = this.syncOnce((t += 1000)); if (r.left.length && !flagged) { this.flags.push({ kind: "sync-left", left: r.left }); flagged = true; } return r; };
    const recount = (before) => { this.lists = this.sides[0]; const rc = FL.fishRecount(this.lists, before, OPTS((t += 1000)));
      if (!rc.result.ok) { this.flags.push({ kind: "recount-failed", err: rc.result.error }); return false; }
      this.apply(rc.ops); res = res || rc.result; return !!(rc.result.changed && rc.result.changed.length); };
    let before = rowsNow(this.sides[0]);
    if (!sync().nothing && recount(before)) {
      before = rowsNow(this.sides[0]); t += 4000; // the follow-up sync
      if (!sync().nothing && recount(before)) { this.syncStats.third++; sync(); } // its recount starts no other: the next sync carries it
    }
    this.lists = this.sides[0];
    this.mergeViews();
    const d = SY.differences(this.sides[0], SY.cleanHA(this.sides[1]).lists);
    if (d.length && !flagged) this.flags.push({ kind: "sync-apart", left: d });
    this.forked = false; this.sides = null;
    return { done: true, res: res || { ok: true, summary: "Nothing To Sync" } };
  }
  act(a) {
    if (a.k === "fork") { if (this.forked) return { done: false }; this.fork(); return { done: true }; }
    if (a.k === "merge") return this.merge(a.now);
    if (this.forked) {
      // between syncs each side logs on rows that exist already (on that side); R8: and renames or removes a row in Edit Tank
      // (one rename or removal per row between two syncs, on either side)
      const side = a.side || 0; this.loadView(side);
      const struct = a.k === "etank" && (a.op === "rename" || a.op === "remove"), hr = this.hrow(a.tank, a.what);
      const ok = (a.k === "log" && hr) || a.k === "del" || (a.k === "eentry" && ["count", "date", "type"].includes(a.f)) || (a.k === "etank" && a.op === "count" && hr) || (struct && hr && !this.forkStruct.has(hr.hid));
      if (!ok) return { done: false };
      this.lists = this.sides[side];
      if ((a.k === "log" || a.k === "etank") && !(this.tank(a.tank).livestock || []).some((x) => x && String(x.name).toLowerCase() === String(a.what).toLowerCase())) { this.lists = this.sides[0]; return { done: false }; }
      const sv = this.flags.length, r = this.act1(a); this.flags.length = sv; // refusals are judged per side; no global check while apart
      if (struct && r.done) this.forkStruct.set(hr.hid, { side, op: a.op, at: a.now });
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
          const from = this.codeCount(ti, r.name); if (from === a.count) return { done: false };
          ls = raw.map((x) => (x.name === r.name ? { ...x, count: a.count } : { ...x })); logCount = a.count; note = `Changed in Edit Tank (was ${from})`;
        } else { if (raw.some((x) => String(x.name).toLowerCase() === a.what.toLowerCase())) return { done: false }; /* the card refuses a name twice */ ls = raw.map((x) => ({ ...x })).concat([{ name: a.what, count: a.count, fresh: true }]); logCount = a.count; note = "Set in Edit Tank"; }
      } else if (a.op === "rename") {
        if (!r) return { done: false };
        const nn = r.name + " Prime"; if (this.hrow(ti, nn)) return { done: false };
        ls = raw.map((x) => { const { renamedFrom, ...k } = x; return x.name === r.name ? { ...k, name: nn, renamedFrom: r.name } : { ...k }; });
      } else if (a.op === "text") {
        // Edit Tank with the count typed as text: "typing text in Edit Tank sets it again"
        if (!r || this.codeRaw(ti, r.name) === "lots") return { done: false };
        ls = raw.map((x) => (x.name === r.name ? { ...x, count: "lots" } : { ...x }));
      } else if (a.op === "remove") {
        if (!r) return { done: false };
        ls = raw.filter((x) => x.name !== r.name).map((x) => ({ ...x }));
      }
      const res = this.run(FL.fishTankUpdate, { tank: t.id, changes: { livestock: ls } }, now);
      if (!res.ok) return { done: false };
      if (a.op === "rename") { (r.oldNames = r.oldNames || []).push(r.name); r.name = r.name + " Prime"; }
      // R9: "every time the text was set counts: base.textHist keeps the earlier starts"
      if (a.op === "text") { if (r.text != null && r.textAt != null) { (r.textHist = r.textHist || []).push(r.textAt); this.textRetyped = (this.textRetyped || 0) + 1; } r.text = "lots"; r.textAt = now; r.textTyped = true; }
      if (a.op === "remove") r.alive = false;
      if (logCount == null) return { done: true };
      const row = r || this.newRow(ti, a.what, a.count);
      const res2 = this.run(FL.fishLog, { tank: t.id, type: "count", what: r ? r.name : a.what, count: logCount, note, extra: { hand: true } }, now);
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
      else if (a.f === "type") { if (a.v === e.type) return { done: false }; ch.type = a.v; nm.type = a.v; }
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
        // R7: "Edit Entry giving an old voice entry an animal the tank doesn't have is refused, as for any entry": the edited
        // entry is matched by name as any entry (the voice rule's one-row fallback is for what voice did, not for an edit)
        const dr = process.env.STRICTWHAT ? this.hrow(nti, what) : this.specRow(nti, what, undefined, e.type);
        if (!dr && process.env.NOORPHAN) return { done: false };
        if (!dr && (what === undefined || what === "")) {
          // no animal named and no row it counts on: nothing to start a row with, so the edit is refused
          const res = this.run(FL.fishEdit, { id, changes: ch }, now);
          if (res.ok) this.flags.push({ kind: "edit-noname-accepted", type: e.type, f: a.f });
          return { done: false, res };
        }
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
      // Z1 (W1 #1, 829f128): Edit Entry on one half of a Move puts the new count or date on the other half too
      if (res.ok && res.partner != null && this.ent[res.partner]) { const pm = { ...this.ent[res.partner] }; if ("count" in ch) pm.count = ch.count; if ("date" in ch) pm.date = ch.date; this.ent[res.partner] = pm; this.w1Partner = (this.w1Partner || 0) + 1; }
      // Z1 (W1 #2): an edit is also refused when a LATER Loss, Sale or Move Out would no longer have had enough
      // ("Only N X On <date> For The Later ..."): that refusal is judged by the later entry, not the edited one
      const laterRef = !res.ok && / For The Later /.test(res.error || ""); if (laterRef) this.w1Later = (this.w1Later || 0) + 1;
      // R9 (new check): an edit that keeps the entry's animal and tank is never refused for a missing row: "Edit Entry on an old
      // entry no row matches only saves the entry (a row is started only when the edit gives it a new animal or tank)"; "For
      // removed rows: editing or deleting their old entries changes no row"; an entry with a row is judged on that row.
      if (["count", "date", "type"].includes(a.f) && !res.ok && /^No .+ In /.test(res.error || "")) this.flags.push({ kind: "edit-refused-norow", f: a.f, v: a.v, type: e.type, what: e.what, err: res.error });
      const r = this.rows.find((x) => x.hid === effHid(nm));
      // (not for a removed row: "Rows removed in Edit Tank are remembered ... those entries count on no row")
      if (r && r.alive && (nm.type === "loss" || nm.type === "sale")) {
        const save = this.ent[id]; delete this.ent[id];
        const txt = this.inText(r, nm); // R8: no number to refuse by where the row showed text (by history position)
        const at = txt ? null : this.oracleRow(r, nm); this.ent[id] = save;
        if (txt) { this.textJudged = (this.textJudged || 0) + 1; if (this.textShown(r) == null) this.textPast = (this.textPast || 0) + 1; }
        if (txt && !res.ok && /^Only /.test(res.error || "")) this.flags.push({ kind: "edit-refused-text" + this.tagOf(r), count: nm.count, err: res.error, f: a.f });
        if (at !== null && !res.ok && !laterRef && /^Only /.test(res.error || "") && at >= nm.count) this.flags.push({ kind: "edit-refused-but-enough" + this.tagOf(r), at, count: nm.count, err: res.error, f: a.f });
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
      // R9 (new check): two rows of one tank with one name, or one row id ("a row's base.rid is permanent ... a new row, even
      // with an old name, gets a new one"; "when that id is gone or taken on the tank, a row an entry makes gets an id of its own")
      const nm = new Map(), rid = new Map();
      for (const x of t.livestock || []) { if (!x || typeof x !== "object") continue; const k = String(x.name); nm.set(k, (nm.get(k) || 0) + 1);
        if (x.base && x.base.rid) rid.set(x.base.rid, (rid.get(x.base.rid) || 0) + 1); }
      for (const [k, c] of nm) if (c > 1) bad.push({ kind: "dup-row", tank: t.name, what: k, n: c });
      for (const [k, c] of rid) if (c > 1) bad.push({ kind: "dup-rid", tank: t.name, rid: k, n: c });
    }
    return bad;
  }
}
module.exports = { Sim, FL, mulberry, NAMES, DAY, dateOf };
