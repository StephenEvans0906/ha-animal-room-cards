// R5 part E (1): the three apps' maintSnap side by side.
//  a. every shared vector from test2900, test2930 and test2960, run against all three apps;
//  b. a seeded fuzz (random settings, due dates around month / year ends, Feb 29 and clock-change days, today, last done,
//     every, Keep Exact Date): the three answers must be equal, and the invariants must hold;
//  c. odd inputs (every 0 / negative / text, no ctx, impossible dates, a last-done with a time): where they differ;
//  d. how a job's shown date moves as the days go by without it being done (flip-flop), and
//  e. drift over two years when the keeper does the job on the shown day each time.
// Run: REPO=<checkout> [TZ=<zone>] [N=200000] node pure-diff.js     (prints a digest line last, for comparing zones)
const crypto = require("crypto");
const { load, addDays, between, iso } = require("./lib-pure.js");
const { apps } = load();
const NAMES = Object.keys(apps);
const J = JSON.stringify;
const out = []; let fails = 0;
const ok = (name, cond, detail = "") => { out.push(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : `  -> ${String(detail).slice(0, 900)}`}`); if (!cond) fails++; };
const info = (s) => out.push(`INFO  ${s}`);
const TZ = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;
info(`TZ ${TZ}`);
const digest = crypto.createHash("sha256");

// ---- a. the shared vectors (union of the three test files) ----
const C = { today: "2026-12-26", lastDone: "2026-12-21", every: 10 }, C2 = { today: "2026-12-30", lastDone: "2026-12-24", every: 8 };
const V = [
  ["2026-12-31", { days: [1], mode: "closest" }, C, "2026-12-28"], ["2027-01-01", { days: [1], mode: "closest" }, C, "2027-01-04"],
  ["2026-12-31", { days: [1, 5], mode: "earlier" }, C, "2026-12-28"], ["2026-12-29", { days: [1, 5], mode: "later" }, C, "2027-01-01"],
  ["2027-01-01", { days: [6], mode: "earlier" }, C2, "2027-01-02"], ["2027-01-01", { days: [6], mode: "earlier" }, { ...C2, every: 1 }, "2027-01-01"],
  ["2027-01-01", { days: [6], mode: "earlier" }, { ...C2, exact: true }, "2027-01-01"],
  ["2026-12-31", null, C, "2026-12-31"], ["2026-12-31", { days: [], mode: "closest" }, C, "2026-12-31"], ["2026-12-31", { days: [1, 2, 3, 4, 5, 6, 7], mode: "earlier" }, C, "2026-12-31"],
  ["2026-12-28", { days: [1], mode: "later" }, C, "2026-12-28"], ["2026-12-30", { days: [1, 5], mode: "closest" }, C, "2026-12-28"],
  ["2026-12-23", { days: [1], mode: "earlier" }, { today: "2026-12-22", lastDone: "2026-12-21", every: 7 }, "2026-12-28"],
  ["2026-12-17", { days: [1], mode: "closest" }, { today: "2026-12-26", lastDone: "2026-12-07", every: 10 }, "2026-12-14"],
  ["2026-12-31", { days: [1, 5], mode: "earlier" }, { ...C, every: 3 }, "2026-12-31"], ["2026-12-31", { days: [1, 5], mode: "earlier" }, { ...C, every: 4 }, "2026-12-28"],
  ["2026-12-31", { days: [1], mode: "earlier" }, { today: "2026-12-26" }, "2026-12-28"], ["", { days: [1] }, C, ""], [null, { days: [1] }, C, null],
  // test2930's own
  ["2027-01-07", { days: [1, 5], mode: "closest" }, { today: "2026-12-26", lastDone: "2026-12-21", every: 14 }, "2027-01-08"],
  ["2027-01-06", { days: [1, 5], mode: "closest" }, { today: "2026-12-26", lastDone: "2026-12-21", every: 14 }, "2027-01-04"],
  ["2026-12-23", { days: [1], mode: "earlier" }, { today: "2026-12-20", lastDone: "2026-12-21", every: 7 }, "2026-12-28"],
  ["2026-12-24", { days: [1], mode: "earlier" }, { today: "2026-12-26", lastDone: "2026-12-10", every: 14 }, "2026-12-21"],
  // test2960's own
  ["2026-12-27", { days: [1], mode: "earlier" }, { today: "2026-12-20", lastDone: "2026-12-21", every: 7 }, "2026-12-28"],
  ["2026-12-22", { days: [1], mode: "closest" }, { today: "2026-12-24", lastDone: "2026-12-15", every: 7 }, "2026-12-21"],
  ["2026-12-26", { days: [4], mode: "closest" }, { today: "2026-12-24", lastDone: "2026-12-19", every: 7 }, "2026-12-24"],
];
for (const [due, set, ctx, want] of V) {
  const got = NAMES.map((n) => apps[n].snap(due, set, ctx));
  ok(`vector ${due} ${J(set)} ${J(ctx)} → ${want}`, got.every((g) => g === want), NAMES.map((n, i) => `${n}=${got[i]}`).join(" "));
}
ok("gap Mon 7 / Mon+Fri 4 / Mon Wed Fri 3 / Sat+Sun 6 in all three", NAMES.every((n) => apps[n].gap([1]) === 7 && apps[n].gap([1, 5]) === 4 && apps[n].gap([1, 3, 5]) === 3 && apps[n].gap([6, 7]) === 6), NAMES.map((n) => apps[n].gap([6, 7])));

// ---- b. the fuzz ----
let seed = Number(process.env.SEED || 2026);
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (a) => a[Math.floor(rnd() * a.length)];
// dates people hit: month and year ends, Feb 28 / 29 / Mar 1, the US and EU clock-change days, plus anything 2024-2030
const SPECIAL = ["2024-02-28", "2024-02-29", "2024-03-01", "2028-02-29", "2027-02-28", "2027-03-01", "2026-12-31", "2027-01-01", "2026-03-08", "2026-11-01", "2027-03-14", "2027-11-07",
  "2026-03-29", "2026-10-25", "2027-03-28", "2027-10-31", "2026-04-30", "2026-05-01", "2026-06-30", "2025-12-31", "2026-01-01", "2029-12-31", "2030-01-01"];
const anyDate = () => (rnd() < 0.35 ? addDays(pick(SPECIAL), ri(-3, 3)) : addDays("2024-01-01", ri(0, 2556)));
const N = Number(process.env.N || 200000);
const viol = { differ: [], offMoved: [], notOnDay: [], madeLate: [], onOrBeforeDone: [], far: [], earlierAfter: [], laterBefore: [] };
const add = (k, x) => { if (viol[k].length < 5) viol[k].push(x); viol[k].n = (viol[k].n || 0) + 1; };
for (let i = 0; i < N; i++) {
  const nd = pick([0, 1, 1, 1, 2, 2, 3, 4, 5, 6, 7]);
  const days = [...new Set(Array.from({ length: nd }, () => ri(1, 7)))];
  const set = rnd() < 0.03 ? null : { days, mode: pick(["earlier", "closest", "later"]) };
  const every = rnd() < 0.1 ? undefined : pick([1, 2, 3, 4, 5, 6, 7, 7, 7, 8, 10, 10, 14, 14, 21, 28, 30, 30, 45, 60, 90, 180, 365]);
  const lastDone = rnd() < 0.85 ? anyDate() : rnd() < 0.5 ? "" : undefined;
  const due = lastDone && every && rnd() < 0.8 ? addDays(lastDone, every) : anyDate();
  const today = addDays(due, ri(-25, 25));
  const ctx = { today, lastDone, every, exact: rnd() < 0.05 };
  const got = NAMES.map((n) => apps[n].snap(due, set, ctx));
  digest.update(J([due, set, ctx, got]));
  if (!got.every((g) => g === got[0])) { add("differ", { due, set, ctx, got: Object.fromEntries(NAMES.map((n, j) => [n, got[j]])) }); continue; }
  const r = got[0], s = apps.siphon.clean(set), on = s.days.length > 0 && s.days.length < 7;
  const offBy = !on || ctx.exact || (every != null && every < apps.siphon.gap(s.days));
  if (offBy) { if (r !== due) add("offMoved", { due, set, ctx, r }); continue; }
  if (!s.days.includes(iso(r))) add("notOnDay", { due, set, ctx, r });
  if (due >= today && r < today) add("madeLate", { due, set, ctx, r });
  if (lastDone && due > lastDone && r <= lastDone) add("onOrBeforeDone", { due, set, ctx, r });
  if (Math.abs(between(due, r)) > 6) add("far", { due, set, ctx, r });
  if (s.mode === "later" && r < due) add("laterBefore", { due, set, ctx, r });
  if (s.mode === "earlier" && r > due && !(r > due && ((lastDone && addDays(r, -7) <= lastDone) || addDays(r, -7) < today))) add("earlierAfter", { due, set, ctx, r });
}
ok(`fuzz ${N}: the three apps give the same answer`, !viol.differ.n, `${viol.differ.n} differ, e.g. ${J(viol.differ)}`);
ok(`fuzz: nothing moves when off, Keep Exact Date, or every < the gap`, !viol.offMoved.n, J(viol.offMoved));
ok(`fuzz: a moved date is always a maintenance day`, !viol.notOnDay.n, J(viol.notOnDay));
ok(`fuzz: a job that isn't late is never made late`, !viol.madeLate.n, J(viol.madeLate));
ok(`fuzz: never on or before the day it was done (when due is after it)`, !viol.onOrBeforeDone.n, J(viol.onOrBeforeDone));
ok(`fuzz: never more than 6 days from the real due date`, !viol.far.n, J(viol.far));
ok(`fuzz: Later never moves a date earlier`, !viol.laterBefore.n, J(viol.laterBefore));
ok(`fuzz: Earlier only moves a date later through the two guards`, !viol.earlierAfter.n, J(viol.earlierAfter));

// ---- c. odd inputs ----
const ODD = [
  ["every 0", "2026-12-31", { days: [1], mode: "closest" }, { ...C, every: 0 }],
  ["every -3", "2026-12-31", { days: [1], mode: "closest" }, { ...C, every: -3 }],
  ["every '3' (text)", "2026-12-31", { days: [1, 5], mode: "earlier" }, { ...C, every: "3" }],
  ["every 'abc'", "2026-12-31", { days: [1], mode: "closest" }, { ...C, every: "abc" }],
  ["every true", "2026-12-31", { days: [1], mode: "closest" }, { ...C, every: true }],
  ["every 6.5 with Mon only", "2026-12-31", { days: [1], mode: "closest" }, { ...C, every: 6.5 }],
  ["no ctx (null)", "2026-12-31", { days: [1], mode: "closest" }, null],
  ["no ctx (undefined)", "2026-12-31", { days: [1], mode: "closest" }, undefined],
  ["due Feb 30 (not a day)", "2026-02-30", { days: [1], mode: "closest" }, { today: "2026-02-20" }],
  ["due month 13", "2026-13-01", { days: [1], mode: "closest" }, { today: "2026-02-20" }],
  ["due with a time", "2026-12-31T00:00", { days: [1], mode: "closest" }, { today: "2026-12-26" }],
  ["lastDone with a time, Mon Dec 28 = day done", "2026-12-31", { days: [1], mode: "closest" }, { today: "2026-12-26", lastDone: "2026-12-28T10:00:00", every: 3 * 0 + 10 }],
  ["lastDone not a date", "2026-12-31", { days: [1], mode: "closest" }, { today: "2026-12-26", lastDone: "soon", every: 10 }],
  ["today not a date", "2026-12-31", { days: [1], mode: "closest" }, { today: "x", lastDone: "2026-12-21", every: 10 }],
  ["set days as text '1'", "2026-12-31", { days: ["1"], mode: "closest" }, C],
  ["set days 1.5", "2026-12-31", { days: [1.5, 5], mode: "closest" }, C],
  ["set as an array", "2026-12-31", [1, 5], C],
  ["set mode upper case", "2026-12-31", { days: [1], mode: "Later" }, C],
];
for (const [label, due, set, ctx] of ODD) {
  const got = NAMES.map((n) => { try { return J(apps[n].snap(due, set, ctx)); } catch (e) { return `throws ${e.constructor.name}: ${e.message}`; } });
  const same = got.every((g) => g === got[0]);
  out.push(`${same ? "SAME" : "DIFF"}  odd input: ${label}: ${NAMES.map((n, i) => `${n}=${got[i]}`).join("  ")}`);
}

// ---- d. one job not done: how its shown date and Late move day by day ----
// for each setting, every and last-done day: the job's real due = last + every; today runs from the day after last done to
// 10 days past due. A "jump back" is a day whose shown date is earlier than yesterday's while yesterday it wasn't late;
// "late leap" is the late count rising by more than 1 overnight.
const SETS = [[1], [6], [1, 5], [2, 6], [1, 3, 5], [1, 4], [7]];
const summary = {};
let example = null;
for (const mode of ["earlier", "closest", "later"]) {
  let jobs = 0, back = 0, leap = 0, maxLeap = 0;
  for (const days of SETS) for (const every of [7, 8, 10, 12, 14, 21, 30]) for (let k = 0; k < 7; k++) {
    const set = { days, mode }, last = addDays("2026-12-21", k), due = addDays(last, every);
    if (every < apps.siphon.gap(days)) continue;
    jobs++;
    let prevShown = null, prevLate = 0, b = false, l = false;
    const trace = [];
    for (let t = addDays(last, 1); t <= addDays(due, 10); t = addDays(t, 1)) {
      const shown = apps.siphon.snap(due, set, { today: t, lastDone: last, every });
      const late = Math.max(0, between(shown, t));
      trace.push(`${t}:${shown}${late ? `(${late}d late)` : ""}`);
      if (prevShown && shown < prevShown && between(prevShown, addDays(t, -1)) <= 0) b = true;
      if (late - prevLate > 1) { l = true; maxLeap = Math.max(maxLeap, late - prevLate); }
      prevShown = shown; prevLate = late;
    }
    if (b) back++; if (l) leap++;
    if (b && l && mode === "closest" && !example && days.length === 1 && days[0] === 1 && every === 10) example = { set, last, every, due, trace };
  }
  summary[mode] = { jobs, jumpBack: back, lateLeap: leap, maxLeap };
}
info(`not done, day by day (7 settings × 7 intervals × 7 start days): ${J(summary)}`);
if (example) info(`example (Mon only, Closest, every 10 from ${example.last}, real due ${example.due}): ${example.trace.join(" ")}`);
ok("day by day: a job's shown date never jumps back from the future into Late", !Object.values(summary).some((x) => x.jumpBack), J(summary));

// ---- e. drift: the keeper does the job on the shown day every time, for two years ----
const rows = [];
let drifted = 0;
for (const mode of ["earlier", "closest", "later"]) for (const days of [[1], [6], [1, 5], [2, 6], [1, 3, 5]]) for (const every of [7, 10, 14, 30]) {
  if (every < apps.siphon.gap(days)) continue;
  let last = "2027-01-04", n = 0; const start = last;
  for (let i = 0; i < 400 && last < "2029-01-04"; i++) {
    const due = addDays(last, every), shown = apps.siphon.snap(due, { days, mode }, { today: last, lastDone: last, every });
    if (Math.abs(between(due, shown)) > 6) drifted++;
    last = shown; n++;
  }
  const avg = between(start, last) / n;
  rows.push(`${mode.padEnd(7)} ${days.join("+").padEnd(6)} every ${String(every).padStart(2)} → done every ${avg.toFixed(2)} days on average (${((avg / every - 1) * 100).toFixed(0)}%)`);
}
ok("drift: every shown date stays within 6 days of last done + every", !drifted, drifted);
info("effective interval when done on the shown day each time, 2 years:\n      " + rows.join("\n      "));

const d = digest.digest("hex").slice(0, 16);
out.push(`${fails ? "FAILS " + fails : "ALL PASS"}  (fuzz digest ${d})`);
console.log(out.join("\n"));
