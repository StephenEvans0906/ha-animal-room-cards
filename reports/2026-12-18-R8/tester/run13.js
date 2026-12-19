const { Sim, mulberry, NAMES, DAY } = require("./lib13.js");
const MIX = (process.env.MIX || "log:10,move:2,etank:2,rename:1,rmrow:0,del:3,eentry:3").split(",").map((x) => x.split(":")).map(([k, w]) => [k, +w]);
const MAXOFF = +(process.env.MAXOFF ?? 30);
const LEGACY = process.env.LEGACY;
const SYNC = process.env.SYNC;
const T0 = Date.UTC(2026, 10, 1, 15);
function gen(seed, n) {
  const R = mulberry(seed), ri = (a, b) => a + Math.floor(R() * (b - a + 1)), pick = (a) => a[Math.floor(R() * a.length)];
  const tot = MIX.reduce((s, x) => s + x[1], 0);
  let legacy = LEGACY ? [ri(0, 20), ri(0, 20)] : null;
  if (LEGACY === "2") {
    // Older data as the old builds left it. The draws from R are the ones run9 made (so a seed's later steps are the same);
    // what run9 didn't model comes from a second generator R2.
    // R6: a third generator for what R5 didn't model (old entries with no animal named), so R and R2 draw as in R5
    const R3 = mulberry(seed * 104729 + 7);
    const R2 = mulberry(seed * 7919 + 13), r2i = (a, b) => a + Math.floor(R2() * (b - a + 1)), p2 = (a) => a[Math.floor(R2() * a.length)];
    const rows = [{ ti: 0, name: "Neon" }, { ti: 1, name: "Guppy" }].concat(R() < 0.5 ? [{ ti: 0, name: "Cherry Shrimp" }] : []);
    const old = [], late = [];
    // voice words: ones the voice rule matches to the row, and ones it matches to no row
    const WORDS = { Neon: [["neon", "NEON", "neons"], ["tetra", "fish"]], "Cherry Shrimp": [["shrimp", "cherry", "cherry shrimps"], ["shrimps", "fish"]], Guppy: [["guppy", "Guppy"], ["guppies", "fish"]] };
    for (const x of rows) {
      const k = ri(0, 4); let n = R() < 0.6 ? ri(0, 10) : 0;
      const ooo = R2() < 0.15; // this row's entries were logged out of date order (backdated later)
      const tankRows = rows.filter((y) => y.ti === x.ti).map((y) => y.name);
      const drawn = [];
      for (let i = 0; i < k; i++) { const type = pick(["added", "added", "loss", "sale", "birth", "count"]); const c = type === "count" ? ri(0, 15) : ri(1, 6); drawn.push({ type, c, off: ri(1, 45), style: pick(["oldfx", "oldfx", "nofx", "fxtank", "case", "plural"]) }); }
      // the old build applied them in the order they were logged: date order, unless backdated later (ooo)
      const order = ooo ? drawn : drawn.slice().sort((a, b) => b.off - a.off);
      order.forEach((d, i) => {
        if (R2() < 0.12) n = r2i(0, 15); // a number typed by hand in between (older builds logged nothing)
        let { type, c, off, style } = d;
        const nPrev = n, toNoName = R3() < 0.15, emptyWhat = R3() < 0.5;
        const o = { ti: x.ti, name: x.name, type, off, what: x.name, rule: "row", style };
        const step = (cnt) => (type === "count" ? cnt : type === "added" || type === "birth" ? n + cnt : Math.max(0, n - cnt));
        if (style === "nofx" && R2() < 0.45) style = "voice";
        if (style === "fxtank" && type === "count") style = R2() < 0.5 ? "hand" : "match";
        if (style === "oldfx" || style === "plural") {
          // fx as recorded: {row, to, from} when the number changed, {tank} alone when it didn't
          const to = step(c); o.fx = to !== n ? { row: x.name, to, from: n } : {}; if (to === n) o.rule = "fxtank";
          if (style === "plural") o.what = x.name + "s";
          n = to;
        } else if (style === "fxtank") { o.fx = {}; o.rule = "fxtank"; } // changed nothing (no row matched then)
        else if (style === "hand") { o.note = `Changed in Edit Tank (was ${n})`; if (R2() < 0.7) { o.fx = {}; o.rule = "fxtank"; } n = c; } // the row was set by hand, then the Count logged (it changed nothing)
        else if (style === "match") { c = n; o.fx = {}; o.rule = "fxtank"; } // a Count that found the number already right
        else if (style === "case") { o.what = x.name.toLowerCase(); n = step(c); }
        else if (style === "nofx") { n = step(c); }
        else if (style === "voice") {
          o.source = "ha"; const [hit, miss] = WORDS[x.name];
          let w = R2() < 0.6 ? p2(hit) : p2(miss);
          const one = tankRows.length === 1;
          // the voice script: a word it didn't match on a tank with more rows made a new row for an Added / Count; not generated
          if (miss.includes(w) && (type === "added" || (type === "count" && !one))) w = hit[0];
          o.what = w;
          if (miss.includes(w)) { o.rule = "voice-none"; o.oneRow = one; if (one) n = step(c); }
          else n = step(c);
        }
        // R6: some pre-fx entries had no animal named; the old build counted them on the only row of a one-row tank, and on
        // no row of a tank with more rows (not generated there for an Added or a Count, which made a new row)
        if (toNoName && (style === "nofx" || style === "case" || style === "voice")) {
          const one = tankRows.length === 1;
          // NONAMEADDED=0: no Added with no animal named (R7: such an Added changed no row)
          if ((one || (type !== "added" && type !== "count")) && !(type === "added" && process.env.NONAMEADDED === "0")) {
            // R7: "(except an Added, which made a row)": the only row's number didn't change (the row it made is not modelled:
            // taken as removed by hand before these rules)
            n = nPrev; if (one && type !== "added") n = step(c);
            o.rule = "noname"; o.oneRow = one; o.what = emptyWhat ? "" : undefined; style = "noname";
          }
        }
        o.count = c; o.ts = ooo ? T0 - 3600000 + i * 1000 : null; o.style = style;
        (ooo ? late : old).push(o);
      });
      x.count = R() < 0.12 ? "lots" : R() < 0.7 ? n : ri(0, 20); // most agree with their history; some were changed by hand
    }
    old.sort((a, b) => b.off - a.off);
    old.forEach((o, k) => (o.ts = T0 - o.off * DAY - 1000 * (100 - k)));
    legacy = { rows, old: old.concat(late) };
  }
  const s = new Sim(); s.setup(T0, legacy);
  let now = T0; const acts = [{ k: "setup", legacy }];
  for (let g = 1; g <= n; g++) {
    now += ri(1, 240) * 60000;
    let x = R() * tot, k = MIX[0][0]; for (const [kk, w] of MIX) { if (x < w) { k = kk; break; } x -= w; }
    const tank = ri(0, 1), have = s.names(tank), what = R() < 0.75 && have.length ? pick(have) : pick(NAMES), off = R() < 0.4 ? 0 : R() < 0.06 ? -1 : ri(0, MAXOFF);
    const h = s.codeCount(tank, what) || 0;
    let a;
    if (k === "log") { const type = pick(["added", "added", "loss", "sale", "birth", "count"]); a = { k, type, what, off, count: type === "count" ? ri(0, 20) : type === "loss" || type === "sale" ? ri(1, Math.max(1, h)) : ri(1, 10) }; }
    else if (k === "move") a = { k, what, off, count: ri(1, Math.max(1, h)) };
    else if (k === "etank") a = { k, op: "count", what, count: ri(0, 20) };
    else if (k === "rename") a = { k: "etank", op: "rename", what };
    else if (k === "rmrow") a = { k: "etank", op: "remove", what };
    else if (k === "text") a = { k: "etank", op: "text", what };
    else if (k === "del" || k === "eentry") {
      const made = Object.keys(s.ids); if (!made.length) continue;
      a = { k, ref: +pick(made), which: R() < 0.5 ? 0 : 1 };
      if (k === "eentry") { a.f = pick(["count", "count", "date", "date", "type", "what", "tank"]);
        a.v = a.f === "count" ? ri(0, 20) : a.f === "date" ? (R() < 0.06 ? -1 : ri(0, MAXOFF)) : a.f === "type" ? pick(["added", "loss", "sale", "birth", "count"]) : a.f === "what" ? pick(NAMES.concat(have)) : null; }
    }
    if (SYNC && !s.forked && R() < 0.04) { const f = { k: "fork", gid: g, now, tank }; acts.push(f); s.act(f); continue; }
    if (SYNC && s.forked && R() < 0.15) { const f = { k: "merge", gid: g, now, tank }; acts.push(f); s.act(f); continue; }
    if (s.forked) a.side = R() < 0.5 ? 0 : 1;
    a.gid = g; a.now = now; a.tank = tank;
    acts.push(a); s.act(a);
  }
  return acts;
}
function play(acts, keep) {
  const s = new Sim(); s.setup(T0, acts[0].legacy);
  for (let i = 1; i < acts.length; i++) { const r = s.act(acts[i]); if (keep) keep.push(r.done); const bad = s.check(); if (bad.length) return { step: i, bad, sim: s }; }
  return null;
}
function shrink(acts) {
  let cur = acts.slice(0, play(acts).step + 1);
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = cur.length - 1; i >= 1; i--) { const c = cur.slice(0, i).concat(cur.slice(i + 1)); const m = play(c); if (m) { cur = c.slice(0, m.step + 1); changed = true; } }
    const done = [true]; play(cur, done); const c2 = cur.filter((_, i) => done[i]); if (c2.length < cur.length && play(c2)) { cur = c2; changed = true; }
    for (let i = 1; i < cur.length; i++) for (const [f, v] of [["off", 0], ["count", 0], ["count", 1], ["count", 2], ["v", 0], ["v", 1]]) { if (f === "count" && v === 0 && !(cur[i].type === "count" || cur[i].k === "etank")) continue; if (f === "v" && v === 0 && cur[i].f === "count" && !["count"].includes(cur[i].type)) {} if (cur[i][f] == null || typeof cur[i][f] !== "number" || cur[i][f] <= v) continue; const c = cur.map((x, j) => (j === i ? { ...x, [f]: v } : x)); if (play(c)) { cur = c; changed = true; } }
    if (Array.isArray(cur[0].legacy)) for (const v of [0, 1, 5]) for (const j of [0, 1]) { if (cur[0].legacy[j] <= v) continue; const l = cur[0].legacy.slice(); l[j] = v; const c = [{ ...cur[0], legacy: l }].concat(cur.slice(1)); if (play(c)) { cur = c; changed = true; } }
  }
  return cur;
}
const fmt = (a, gi) => { const d = a.off ? ` dated ${a.off}d back` : ""; const T = "AB"[a.tank];
  if (a.k === "setup") return a.legacy && a.legacy.rows ? "start (older data): " + a.legacy.rows.map((x) => `${"AB"[x.ti]} ${x.name} ${JSON.stringify(x.count)}`).join(", ") + "; old entries: " + a.legacy.old.map((o, i) => `#${i + 1} ${"AB"[o.ti]} ${o.type} ${o.what === undefined ? "(no what)" : JSON.stringify(o.what)} ${o.count} ${o.off}d back (${o.style}${o.source ? ", voice" : ""}${o.fx ? ", fx " + JSON.stringify(o.fx) : ""}${o.note ? ", note " + JSON.stringify(o.note) : ""}${o.ts > T0 - 7200000 ? ", logged late" : ""}${o.rule !== "row" ? ", " + o.rule : ""})`).join(", ") : a.legacy ? `start: A has Neon ${a.legacy[0]}, B has Guppy ${a.legacy[1]} (older rows, no base)` : "start: two empty tanks";
  if (a.k === "log") return `${T}: ${a.type} ${a.what} ${a.count}${d}`;
  if (a.k === "move") return `move ${a.what} ${a.count} ${T}→${"AB"[1 - a.tank]}${d}`;
  if (a.k === "etank") return a.op === "count" ? `${T}: Edit Tank ${a.what} = ${a.count}` : a.op === "rename" ? `${T}: Edit Tank rename ${a.what} → ${a.what} Prime` : a.op === "text" ? `${T}: Edit Tank ${a.what} = "lots"` : `${T}: Edit Tank remove row ${a.what}`;
  if (a.k === "fork") return "-- phone and Home Assistant start apart (no sync) --";
  if (a.k === "merge") return "-- sync (sync.js planSync, then the app's fish_recount and follow-up sync) --";
  if (a.k === "del") return `delete ${a.ref > 10000 ? "old entry #" + (a.ref - 10000) : "entry of step " + gi[a.ref]}${a.which ? " (2nd half)" : ""}`;
  return `Edit Entry of ${a.ref > 10000 ? "old entry #" + (a.ref - 10000) : "step " + gi[a.ref]}${a.which ? " (2nd half)" : ""}: ${a.f} → ${a.f === "date" ? a.v + "d back" : a.f === "tank" ? "other tank" : a.v}`; };
const describe = (seq) => { const gi = {}; seq.forEach((a, i) => (gi[a.gid] = i)); let apart = false; return seq.map((a, i) => `${i}. ${(a.k === "fork" ? (apart = true, "") : a.k === "merge" ? (apart = false, "") : "") + (apart && a.side != null ? (a.side ? "[HA] " : "[phone] ") : "")}${fmt(a, gi)}`.replace(/dated -1d back/g, "dated tomorrow").replace(/→ -1d back/g, "→ tomorrow")); };
const sig = (seq, bad) => bad.map((b) => b.kind).join("+") + " | " + seq.slice(1).map((a) => (a.k === "log" ? a.type + (a.off ? "*" : "") : a.k === "etank" ? "et-" + a.op : a.k === "eentry" ? "ee-" + a.f : a.k === "fork" || a.k === "merge" ? a.k : a.k + (a.off ? "*" : ""))).join(" ");
module.exports = { gen, play, shrink, describe, sig };
if (require.main === module) {
  const S = +(process.argv[2] || 200), N = +(process.argv[3] || 300), F = +(process.argv[4] || 1);
  const found = new Map(); let steps = 0, clean = 0;
  for (let seed = F; seed < F + S; seed++) {
    const acts = gen(seed, N); const m = play(acts);
    if (!m) { steps += acts.length - 1; clean++; continue; }
    steps += m.step;
    const sh = shrink(acts), b = play(sh).bad, key = sig(sh, b);
    const prev = found.get(key);
    if (!prev || sh.length < prev.seq.length) found.set(key, { seed, n: (prev ? prev.n : 0) + 1, seq: sh, bad: b });
    else prev.n++;
  }
  console.log(`seeds ${S} (from ${F}), up to ${N} steps each, ${steps} steps run, ${clean} seeds clean`);
  const arr = [...found.values()].sort((a, b) => a.seq.length - b.seq.length);
  for (const f of arr) console.log(`\n[${f.n}x, seed ${f.seed}] ${sig(f.seq, f.bad)}\n  ${describe(f.seq).join("\n  ")}\n  => ${JSON.stringify(f.bad)}`);
}
