// Smart Reminders (tests 480-489): Siphon learns each tank's real rhythm from its log, with zero setup.
// Pure and node-testable (window.SiphonHabits; module.exports in node). The Fish card's `_hab*` block hands it each
// task's dates (water changes, a gear piece's cleans, tests, a dose, feedings) and its fixed schedule, and draws the lines.
//
// The rhythm of one task: the dates it was done (one a day at most, none in the future), the gaps between them, and of
// the newest 8 gaps the median after one-off outliers are left out (a gap under 2/5 or over 2.5 times the median: a missed
// week, a second change after a spill). At least 4 dates (3 gaps that agree) before anything is said, so a task done
// once or twice never nags. It adapts: when the newest 3 gaps agree with each other and not with the older ones, the
// habit changed and the newest 3 are the rhythm. An irregular task (under 60% of its gaps near the usual) has none.
(function (root) {
  "use strict";
  const DAY = 864e5;
  const WINDOW = 8, MIN_GAPS = 3, MAX_EVERY = 120;
  const dn = (s) => Math.round(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / DAY);
  // (answers kept: a long log asks about the same few hundred days thousands of times per draw; test1932)
  let realSeen = new Map();
  const real = (s) => {
    if (typeof s !== "string" || !/^\d{4}-\d\d-\d\d$/.test(s)) return false;
    let v = realSeen.get(s); if (v !== undefined) return v;
    const d = new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)));
    v = d.toISOString().slice(0, 10) === s; // 2026-02-30 is no date
    if (realSeen.size >= 20000) realSeen = new Map();
    realSeen.set(s, v);
    return v;
  };
  const ds = (n) => new Date(n * DAY).toISOString().slice(0, 10);
  const addDays = (s, n) => ds(dn(s) + n);
  const between = (a, b) => dn(b) - dn(a);
  const median = (a) => { if (!a.length) return NaN; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  // how far from the usual still counts as "the same rhythm": a day, or a quarter of it
  const tol = (x) => Math.max(1, x * 0.25);
  // days of leeway before a nudge: 2 for a daily or two-daily task, else 40% of the rhythm (6 days: nudged on day 8)
  const graceOf = (every) => (every <= 2 ? 2 : Math.max(1, Math.round(every * 0.4)));

  // The rhythm of one task, or null when there is none to speak of. dates: "YYYY-MM-DD" strings in any order.
  // Returns {every, n (dates it rests on), last, since, next (last + every), lateFrom / stopAfter (days since the last
  // time between which it nudges), state: "ontrack" | "late" | "quiet" (past stopAfter: stopped nudging), changed}
  function learn(dates, today) {
    if (!real(today) || !Array.isArray(dates)) return null;
    const u = [...new Set(dates.filter((d) => real(d) && d <= today))].sort();
    if (u.length < MIN_GAPS + 1) return null;
    const gaps = [];
    for (let i = 1; i < u.length; i++) gaps.push(between(u[i - 1], u[i]));
    const recent = gaps.slice(-WINDOW);
    const m0 = median(recent);
    const kept = recent.filter((g) => g >= m0 / 2.5 && g <= m0 * 2.5); // one-off outliers out
    if (kept.length < MIN_GAPS) return null;
    let every = median(kept), changed = false, basis = kept;
    // a habit that changed: the newest three gaps agree with each other but not with the usual
    const tail = recent.slice(-3), tm = median(tail);
    if (recent.length > 3 && tail.every((g) => Math.abs(g - tm) <= tol(tm)) && Math.abs(tm - every) > tol(every)) { every = tm; changed = true; basis = tail; }
    every = Math.max(1, Math.round(every));
    if (every > MAX_EVERY) return null;
    // steady: most of the gaps it rests on sit near the usual
    const near = basis.filter((g) => Math.abs(g - every) <= tol(every)).length;
    if (near / basis.length < 0.6) return null;
    const last = u[u.length - 1], since = between(last, today);
    const lateFrom = every + graceOf(every), stopAfter = Math.max(every * 3, lateFrom + 7);
    const state = since >= lateFrom ? (since <= stopAfter ? "late" : "quiet") : "ontrack";
    return { every, n: changed ? 4 : kept.length + 1, last, since, next: addDays(last, every), lateFrom, stopAfter, state, changed };
  }

  // The days a phone nudge comes (Siphon Pro, through the daily reminder): the first late day, then every max(3, every)
  // days after it, three at most, never past stopAfter. Only days from `from` to `to` (inclusive).
  function nudgeDays(h, from, to) {
    if (!h || !real(from) || !real(to)) return [];
    const step = Math.max(3, h.every), out = [];
    for (let k = 0, off = h.lateFrom; k < 3 && off <= h.stopAfter; k++, off += step) {
      const d = addDays(h.last, off);
      if (d >= from && d <= to) out.push(d);
    }
    return out;
  }

  // Should a fixed schedule be offered the usual instead? When they differ by a day, or by 15% of the schedule.
  function differs(h, sched) {
    const s = +sched;
    if (!h || !(s > 0)) return false;
    return Math.abs(h.every - s) >= Math.max(1, Math.round(s * 0.15));
  }

  // ---- wording (AGENTS.md rule 4: labels in Title Case, sentences in sentence case with names kept as typed; warm,
  // short, no verdicts) ----
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const everyText = (n) => (n === 1 ? "Every Day" : `Every ${n} Days`);
  const everyShort = (n) => (n === 1 ? "Daily" : `Every ${n}d`);
  const poss = (name) => (/s$/i.test(name) ? `${name}'` : `${name}'s`);
  // task: {kind: wc|test|feed|dose|gear, what (the dose or the piece, as shown), verb (gear: "Clean")}
  const ICON = { wc: "💧", test: "📊", feed: "🍽️", dose: "🧪", gear: "🧽" };
  const noun = (task) => (task.kind === "wc" ? "Water Change" : task.kind === "test" ? "Water Test" : task.kind === "feed" ? "Feeding" : task.what || (task.kind === "gear" ? "Filter" : "Dose"));
  // in a sentence: "change Black Rose's water", "test the water", "clean FX4", "dose Easy Green", "feed"
  const verbPhrase = (task, tank) => {
    if (task.kind === "wc") return tank ? `change ${poss(tank)} water` : "change the water";
    if (task.kind === "test") return tank ? `test ${poss(tank)} water` : "test the water";
    if (task.kind === "feed") return tank ? `feed ${tank}` : "feed";
    if (task.kind === "dose") return `dose ${task.what || "it"}`;
    const w = task.what || "the filter";
    return `${String(task.verb || "Clean").toLowerCase()} ${w}`;
  };
  const everySentence = (n) => (n === 1 ? "every day" : `every ${n} days`);
  // the nudge (a sentence): "You usually change the water every 6 days. It's been 9."
  const nudgeText = (task, h, tank) => `You usually ${verbPhrase(task, tank)} ${everySentence(h.every)}. It's been ${h.every === 1 ? `${h.since} day${h.since === 1 ? "" : "s"}` : h.since}.`;
  // the tile's one line: "💧 Usually Every 6d · It's Been 9d"
  const tileText = (task, h) => `${ICON[task.kind] || "🔁"} ${task.kind === "wc" || task.kind === "test" || task.kind === "feed" ? "" : `${task.what || noun(task)}: `}Usually ${everyShort(h.every)} · It's Been ${h.since}d`;
  // one line of the phone reminder (a sentence after the tank's name): "Black Rose: Water Change usually every 6 days, it's been 9."
  const phoneText = (task, h, tank) => `${tank ? `${tank}: ` : ""}${noun(task)} usually ${everySentence(h.every)}, it's been ${h.since}.`;
  // a fixed schedule with a different usual: "Set To Every 7 Days · You Usually Go 6"
  const schedText = (h, sched) => `Set To ${everyText(+sched)} · You Usually Go ${h.every === 1 ? "Daily" : h.every}`;
  const useLabel = (h) => (h.every === 1 ? "Use My Usual: Every Day" : `Use My Usual ${h.every} Days`);

  const api = { learn, nudgeDays, differs, median, addDays, between, real, everyText, everySentence, everyShort, noun, verbPhrase, nudgeText, tileText, phoneText, schedText, useLabel, ICON, WINDOW, MIN_GAPS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.SiphonHabits = api;
})(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : null);
