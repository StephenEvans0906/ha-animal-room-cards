// (copied from reports/2026-12-26-D3/repro for R5 part E; MAINT='{"days":[1],"mode":"closest"}' turns Maintenance Days on)
// D3 Siphon: do the phone reminders (the plan made today) and Today's Upcoming agree with what Today shows on that day?
// For each start day S: the plan and Upcoming made on S, then the clock moved to S+1 … S+13 with nothing logged, and each
// day's Today rows (widgetRows) compared with what was promised for it. Fixtures use Seasonal Schedules (off-season,
// coming back, a month with a different interval, Feb 29), Room Equipment by calendar months, feeding with a fast day,
// gear and doses. Run: REPO=<checkout> [TZ=...] node siphon-schedule.js
const { boot, rec, J } = require("./lib-siphon.js");
const res = []; let fails = 0;
const ok = (name, cond, detail = "") => { res.push(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : `  -> ${String(detail).slice(0, 700)}`}`); if (!cond) fails++; };
const info = (s) => res.push(`INFO  ${s}`);
const TZ = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;
const dn = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
const ds = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
const plus = (s, k) => ds(dn(s) + k);
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const wdOf = (s) => WD[new Date(dn(s) * 864e5).getUTCDay()];

async function run(S, label, extraSeason = {}) {
  const files = {};
  files["fishroom/supplies.json"] = J([rec("Pump Lube", { id: "rg-m", kind: "gear", gk: "pump", every: 1, everyU: "mo", last: plus(S, -26), added: plus(S, -60) })]);
  const h = await boot({ files, now: `${S}T08:00:00`, remTime: "07:00" });
  const ok1 = (r) => { if (!r || r.ok === false) throw new Error(J(r)); };
  const tank = (name, changes) => h.send("fish_tank_update", { add: true, tank: name, changes });
  ok1(await tank("Pond", { group: "Fish", size: "300 gal", wcDays: 7, feedDays: 2, food: "Koi Sticks", testDays: 14, fastDays: [wdOf(plus(S, 3))], livestock: [], equipmentList: [{ name: "Pump", kind: "pump", every: 30 }], doses: [{ what: "Ferts", every: 2 }],
    seasons: { wc: { on: [4, 5, 6, 7, 8, 9, 10], alt: { m: [4, 10], every: 14 } }, feed: { on: [4, 5, 6, 7, 8, 9, 10] }, test: { alt: { m: [11, 12, 1, 2, 3], every: 30 } }, "gear:pump": { on: [4, 5, 6, 7, 8, 9, 10] }, "dose:ferts": { alt: { m: [3], every: 5 } }, ...extraSeason } }));
  ok1(await tank("Leap", { group: "Fish", size: "20 gal", wcDays: 7, testDays: 7, livestock: [], seasons: { wc: { alt: { m: [3], every: 3 } }, test: { on: [1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12] } } }));
  ok1(await tank("Plain", { group: "Fish", size: "40 gal", wcDays: 7, feedDays: 1, testDays: 7, livestock: [], equipmentList: [{ name: "Canister", kind: "canister", every: 14 }] }));
  const log = async (t, a) => ok1(await h.send("fish_log", { tank: t, ...a }));
  for (const t of ["Pond", "Leap", "Plain"]) { await log(t, { type: "wc", pct: 20, date: plus(S, -5) }); await log(t, { type: "test", date: plus(S, -10), extra: { p_ph: 7 } }); }
  await log("Pond", { type: "feed", date: plus(S, -1) }); await log("Plain", { type: "feed", date: plus(S, -1) });
  await log("Pond", { type: "filter", what: "Pump", date: plus(S, -20), extra: { act: "Cleaned" } }); await log("Plain", { type: "filter", what: "Canister", date: plus(S, -9), extra: { act: "Cleaned" } });
  await log("Pond", { type: "dose", what: "Ferts", date: plus(S, -1) });
  await h.tick(80);
  const c = h.card();
  const plan = await h.plan();
  const promised = {}, upc = {};
  for (let k = 0; k < 14; k++) { const d = plus(S, k); const pd = (plan.days || []).find((x) => x.date === d); promised[d] = pd ? pd.tasks.map((r) => `${r.key}@${r.late}`).sort() : []; }
  for (let k = 1; k <= 7; k++) { const d = plus(S, k); upc[d] = c.widgetRows(d, { kit: true }).map((r) => `${r.key}@${r.late}`).sort(); }
  const sched = c.dueSchedule(14);
  // every reminder at 07:00 on the phone's clock, the clock-change days too
  const offHour = (plan.days || []).filter((d) => { const t = new Date(d.at); return t.getHours() !== 7 || t.getMinutes() !== 0; }).map((d) => [d.date, new Date(d.at).toString()]);
  ok(`${TZ} ${label} (from ${S}): every reminder is at 07:00 local`, !offHour.length, J(offHour));
  const bad = [];
  for (let k = 0; k < 14; k++) {
    const d = plus(S, k);
    await h.setNow(`${d}T08:00:00`);
    const actual = h.card().widgetRows().map((r) => `${r.key}@${r.late}`).sort();
    const sd = sched.find((x) => x.date === d);
    if (J(actual) !== J(promised[d])) bad.push({ day: d, today: actual, reminderPlan: promised[d], lines: sd ? sd.named : [] });
    if (k >= 1 && k <= 7 && J(actual) !== J(upc[d])) bad.push({ day: d, today: actual, upcomingOnS: upc[d] });
  }
  require("fs").writeFileSync(require("path").join(__dirname, "../out", `schedule-bad-${TZ.replace(/\//g, "_")}-${S}.json`), J(bad, null, 1));
  ok(`${TZ} ${label} (from ${S}): each day's Today rows = the reminder plan's tasks and Upcoming made on ${S}`, !bad.length, J(bad.slice(0, 4)));
  return bad;
}

(async () => {
  // off-season coming (Pond: Nov-Mar off), a month with another interval (Oct every 14), Feb 29, coming back (Apr 1), Mar every 3 (Leap)
  for (const [S, label] of [["2027-10-26", "into the off-season"], ["2028-02-22", "Feb 29 and into March (every 3)"], ["2028-03-25", "coming back Apr 1"], ["2027-01-25", "Jan 31 + 1 month (room equipment)"], ["2027-03-08", "over the spring clock change (US Mar 14, EU Mar 28 is later)"], ["2027-10-28", "over the autumn clock changes (EU Oct 31, US Nov 7)"]]) await run(S, label);
  console.log(res.join("\n"));
  console.log(`\n${TZ}: ${res.filter((x) => x.startsWith("PASS")).length} passed, ${fails} failed`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
