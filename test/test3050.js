// Maintenance Days, R5 blocker 6 and finding 17 (test3050): the three apps' maintSnap, each from its own source, walked
// day by day for 60 days with nothing logged, for every mode, several day sets and intervals: the shown date never moves
// earlier, it is always a maintenance day, and Late never starts before both the real due date and the shown date have
// passed (a job that isn't late is never made late). The three agree on every case and on odd inputs (every 0 or not a
// number → no gap rule; a null ctx → {}; an impossible date → unchanged). Plus the trip case: a Corkbark feed due on
// time comes back on the first day home as Feed Due Today, not 8 days late (R5 partE trip-jumpback).
const path = require("path");
const { boot } = require("./suprun-rig.js");
const R = require(path.join(__dirname, "../apps/reptile/www/rmodel.js"));
const L = require(path.join(__dirname, "../app/www/isopodlogic.js"));
let bad = 0;
const check = (ok, msg) => { if (!ok) { bad++; console.log("FAIL - " + msg); } };
const DAY = 86400000, add = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
const iso = (d) => new Date(Date.parse(d + "T00:00:00Z")).getUTCDay() || 7;
(async () => {
  const b = await boot({ now: "2026-12-26T10:00:00", layout: "app" });
  const apps = { siphon: b.w.ARC.maintSnap, corkbark: R.maintSnap, leaflitter: L.maintSnap };
  // ---- day by day, nothing logged ----
  const SETS = [[1], [6], [1, 5], [2, 6], [1, 3, 5], [1, 2, 3, 4, 5, 6]], EVERY = [7, 10, 14, 30], STARTS = ["2026-12-21", "2026-12-24", "2026-12-26"];
  let cases = 0;
  for (const mode of ["earlier", "closest", "later"]) for (const days of SETS) for (const every of EVERY) for (const last of STARTS) {
    const set = { days, mode }, due = add(last, every);
    let prevShown = null;
    for (let i = 0; i <= 60; i++) {
      const today = add(last, i), ctx = { today, lastDone: last, every };
      const outs = Object.entries(apps).map(([k, f]) => [k, f(due, set, ctx)]);
      cases++;
      if (new Set(outs.map((x) => x[1])).size !== 1) { check(false, `${JSON.stringify(set)} every ${every} last ${last} on ${today}: the apps differ ${JSON.stringify(outs)}`); break; }
      const shown = outs[0][1];
      if (every >= R.maintGap(days)) check(days.includes(iso(shown)), `${today}: ${shown} is a maintenance day`);
      if (prevShown && shown < prevShown) { check(false, `${JSON.stringify(set)} every ${every} last ${last}: the shown date moved earlier on ${today} (${prevShown} → ${shown})`); break; }
      if (shown < today) check(due < today && shown >= due, `${JSON.stringify(set)} every ${every} last ${last} on ${today}: late from ${shown} only once the real date ${due} has passed too`);
      prevShown = shown;
    }
  }
  check(cases > 10000, `walked ${cases} days`);
  // ---- odd inputs: the three agree ----
  const C = { today: "2026-12-26", lastDone: "2026-12-21", every: 10 }, S = { days: [1], mode: "closest" };
  const odd = [
    ["every 0 → no gap rule", "2026-12-31", S, { ...C, every: 0 }, "2026-12-28"],
    ["every missing", "2026-12-31", S, { today: C.today, lastDone: C.lastDone }, "2026-12-28"],
    ["every true (not a number)", "2026-12-31", S, { ...C, every: true }, "2026-12-28"],
    ["every 'abc'", "2026-12-31", S, { ...C, every: "abc" }, "2026-12-28"],
    ["every '3' (text) < gap", "2026-12-31", S, { ...C, every: "3" }, "2026-12-31"],
    ["null ctx", "2026-12-31", S, null, "2026-12-28"],
    ["impossible date", "2026-02-30", S, C, "2026-02-30"],
    ["month 13", "2026-13-01", S, C, "2026-13-01"],
    ["lastDone not a date", "2026-12-31", S, { ...C, lastDone: "soon" }, "2026-12-28"],
    ["lastDone with a time", "2026-12-31", S, { ...C, lastDone: "2026-12-28T10:00:00" }, "2026-12-28"],
  ];
  for (const [name, due, set, ctx, want] of odd) {
    const got = Object.entries(apps).map(([k, f]) => { try { return `${k}=${f(due, set, ctx)}`; } catch (e) { return `${k} threw ${e.message}`; } });
    check(got.every((g) => g.endsWith(`=${want}`)), `odd input (${name}): ${got.join(" ")} (want ${want})`);
  }
  // ---- the rolled-on vectors (shared with 2900 / 2930 / 2960) ----
  for (const [k, f] of Object.entries(apps)) {
    check(f("2026-12-22", S, { today: "2026-12-24", lastDone: "2026-12-15", every: 7 }) === "2026-12-28", `${k}: real Tue Dec 22, Mon Dec 21 passed → Mon Dec 28`);
    check(f("2026-12-31", { days: [1], mode: "earlier" }, { today: "2026-12-29", lastDone: "2026-12-21", every: 10 }) === "2027-01-04", `${k}: Earlier, Mon Dec 28 missed → Mon Jan 4`);
    check(f("2026-12-31", { days: [1], mode: "earlier" }, { today: "2027-01-05", lastDone: "2026-12-21", every: 10 }) === "2027-01-04", `${k}: late from Mon Jan 4`);
  }
  // ---- the trip case (Corkbark model): Bo fed every 7 days, last Thu Dec 24; Sat, Earlier; Leave Dec 28, Back Jan 3 ----
  const J = JSON.stringify;
  const lists = { animals: [{ uid: "bo", summary: "Bo", description: J({ id: "bo", group: "snake", feedMode: "schedule", feedDays: 7 }) }],
    log: [{ uid: "f1", summary: "x", description: J({ id: "f1", type: "feed", animalId: "bo", date: "2026-12-24", sortKey: Date.parse("2026-12-24") }) }] };
  const st = (maint) => ({ feedDay: -1, sitter: { v: 1, from: "2026-12-28", to: "2027-01-03" }, ...(maint ? { maint } : {}) });
  const on = (d, maint) => { const m = R.build(lists, { today: d, settings: st(maint) }); return { a: m.byId.bo, row: m.todayRows.find((r) => r.kind === "feed") }; };
  const E = { days: [6], mode: "earlier" };
  check(on("2027-01-03").a.statusText === "Feed Due Today", "off: the day home says Feed Due Today");
  const home = on("2027-01-03", E);
  check(home.a.statusText === "Feed Due Today" && home.row && home.row.state === "due" && !home.row.late, `Sat Earlier: the day home says Feed Due Today, not late (${home.a.statusText})`);
  check(on("2027-01-04", E).a.statusText === "Feed Overdue Since Yesterday", `and the day after, late from the day home (${on("2027-01-04", E).a.statusText})`);
  check(on("2026-12-27", E).a.statusText === "Next Feed Jan 2, 2027", `before the trip: Next Feed Jan 2 (${on("2026-12-27", E).a.statusText})`);
  console.log(bad ? `test3050: ${bad} failed` : "test3050: all passed");
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
