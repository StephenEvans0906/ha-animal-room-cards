// D3 Siphon, the pure date rules: Seasonal Schedules (SEASON), Automatic Doses (AUTODOSE + the bottle's forecast), the
// Cycling Tracker's stage (CYCLE.stage), Room Equipment months (Feb 29), Away Dates lateDays over a year end, and Time Of
// Day ordering (timeKey / the HA script's sort keys). Each check has its expected answer worked out by hand.
// Run: REPO=<checkout> [TZ=...] node siphon-pure.js
const fs = require("fs");
const path = require("path");
const ROOT = process.env.REPO || "/root/w/r5wB";
const { JSDOM } = require(path.join(ROOT, "node_modules/jsdom"));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const J = JSON.stringify;
const res = []; let fails = 0;
const ok = (name, cond, detail = "") => { res.push(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : `  -> ${String(detail).slice(0, 500)}`}`); if (!cond) fails++; };
const info = (s) => res.push(`INFO  ${s}`);
const TZ = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;

const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
const w = dom.window; w.ARC_DEVICE_DATES = true;
// (the card's file is one closure: a line before its end hands the harness the few inner helpers it checks, read-only)
const cardSrc = read("cards/animal-room-cards.js").replace(/\}\)\(\);\s*$/, "window.__D3 = { timeKey, cleanLog, RG };\n})();");
for (const [f, src] of [["cards/shared.js"], ["cards/animal-room-cards.js", cardSrc], ["app/www/away.js"], ["app/www/cycling.js"]]) w.eval(src || read(f));
const { SEASON: S, AUTODOSE: A, SUPRUN: R, CYCLE: C, AWAY: AW } = w.ARC;
const FL = require(path.join(ROOT, "app/www/fishlogic.js"));

// ---- Seasonal Schedules ----
const apr_oct = { on: [4, 5, 6, 7, 8, 9, 10] };
ok("season: Nov is off for Apr-Oct", !S.runs(apr_oct, "2027-11-01") && S.runs(apr_oct, "2027-10-31"));
ok("season: off now, due on the first day back (Apr 1)", S.next(apr_oct, 7, "2027-10-28", null, "2027-12-10") === "2028-04-01", S.next(apr_oct, 7, "2027-10-28", null, "2027-12-10"));
ok("season: back on Apr 5, last done in October: due Apr 1 (4 days late), not overdue all winter", S.next(apr_oct, 7, "2027-10-28", null, "2028-04-05") === "2028-04-01");
ok("season: Dec-Feb wraps the year (runs Jan 15)", S.runs({ on: [12, 1, 2] }, "2028-01-15") && !S.runs({ on: [12, 1, 2] }, "2028-03-01"));
ok("season: runStart of a Dec-Feb run seen in Feb is Dec 1", S.runStart({ on: [12, 1, 2] }, "2028-02-29") === "2027-12-01", S.runStart({ on: [12, 1, 2] }, "2028-02-29"));
ok("season: Feb only, from Feb 29 2028 every 1 day: next Mar 1 is off -> Feb 1 2029", S.next({ on: [2] }, 1, "2028-02-29", null, "2028-02-29") === "2029-02-01", S.next({ on: [2] }, 1, "2028-02-29", null, "2028-02-29"));
ok("season: Feb only, every 28 days from Feb 1 2028: Feb 29 2028 (leap)", S.next({ on: [2] }, 28, "2028-02-01", null, "2028-02-10") === "2028-02-29");
ok("season: Feb only, every 28 days from Feb 1 2027: Mar 1 is off -> Feb 1 2028", S.next({ on: [2] }, 28, "2027-02-01", null, "2027-02-10") === "2028-02-01", S.next({ on: [2] }, 28, "2027-02-01", null, "2027-02-10"));
ok("season: monthsTxt Dec, Jan, Feb", S.monthsTxt([12, 1, 2]) === "Dec–Feb" && S.monthsTxt([1, 3]) === "Jan, Mar" && /Nov–Mar/.test(S.monthsTxt([1, 2, 3, 5, 11, 12])), S.monthsTxt([1, 2, 3, 5, 11, 12]));
ok("season: offTxt says the month it is back", S.offTxt(apr_oct, "2027-12-10") === "Off Season · Back In April", S.offTxt(apr_oct, "2027-12-10"));
// a month with another interval: the interval of the month it is TODAY applies from the last time done
const alt = { alt: { m: [11, 12, 1, 2, 3], every: 30 } };
const n31 = S.next(alt, 14, "2027-10-16", null, "2027-10-31"), n1 = S.next(alt, 14, "2027-10-16", null, "2027-11-01");
info(`season alt: test every 14 (every 30 Nov-Mar), last Oct 16: due ${n31} as seen Oct 31 (1 day late), ${n1} as seen Nov 1`);
ok("season alt: what was overdue on Oct 31 stays due on Nov 1 (not moved 2 weeks out overnight)", n1 <= "2027-11-01", `Oct 31: due ${n31}; Nov 1: due ${n1}`);
const m31 = S.next(alt, 14, "2028-03-15", null, "2028-03-31"), a1 = S.next(alt, 14, "2028-03-15", null, "2028-04-01");
info(`season alt: last Mar 15: due ${m31} seen Mar 31, ${a1} seen Apr 1`);
ok("season alt: something not due on Mar 31 (due Apr 14) isn't 3 days late on Apr 1", a1 >= "2028-04-01", `Mar 31: due ${m31}; Apr 1: due ${a1} (late ${Math.round((Date.parse("2028-04-01") - Date.parse(a1)) / 864e5)}d)`);

// ---- Room Equipment calendar months ----
const RGm = w.__D3 && w.__D3.RG;
if (RGm) {
  ok("room: Jan 31 2028 + 1 month = Feb 29 2028", RGm.addMonths("2028-01-31", 1) === "2028-02-29", RGm.addMonths("2028-01-31", 1));
  ok("room: Jan 31 2027 + 1 month = Feb 28 2027", RGm.addMonths("2027-01-31", 1) === "2027-02-28");
  ok("room: Feb 29 2028 + 12 months = Feb 28 2029", RGm.addMonths("2028-02-29", 12) === "2029-02-28", RGm.addMonths("2028-02-29", 12));
  ok("room: Dec 31 + 2 months = Feb 29 (leap)", RGm.addMonths("2027-12-31", 2) === "2028-02-29");
} else info("RG not reachable from the page (block scope)");

// ---- Automatic Doses: counts per day and the forecast ----
const x = (o) => A.clean({ id: "a", sid: "a", what: "Easy Green", ml: 2, per: 1, from: "2026-12-14", ...o });
ok("autodose: every day Dec 14-20: 7 days", A.days(x({}), "2026-12-20").length === 7);
ok("autodose: over the year end Dec 28 - Jan 3: 7 days", A.days(x({ from: "2026-12-28" }), "2027-01-03").length === 7);
ok("autodose: Feb 2028 every day: 29 days", A.days(x({ from: "2028-02-01", to: "2028-02-29" }), "2028-03-10").length === 29);
ok("autodose: Mon/Wed/Fri over Feb 2028 (Feb 1 is a Tuesday): 12 days", A.days(x({ from: "2028-02-01", to: "2028-02-29", wd: [1, 3, 5] }), "2028-03-10").length === 12, A.days(x({ from: "2028-02-01", to: "2028-02-29", wd: [1, 3, 5] }), "2028-03-10").length);
ok("autodose: 2 mL x 3 a day = 6 mL entries", A.uses({ autoDoses: [{ id: "a", sid: "a", what: "X", ml: 2, per: 3, from: "2026-12-20" }] }, "2026-12-20")[0].amount === 6);
// the forecast: a pump at a steady rate; the run-out day should be mL left / that rate
const fcOf = (line, today, left) => { const uses = A.uses({ autoDoses: [line] }, today).map((u) => ({ date: u.date, amt: u.amount })); return R.forecast(left, uses, today); };
const ev = fcOf({ id: "a", sid: "a", what: "X", ml: 4, per: 1, from: "2026-12-14" }, "2026-12-20", 100);
ok("autodose forecast: 4 mL every day, 100 mL left: 25 days (Jan 14)", ev && ev.days === 25 && ev.date === "2027-01-14", J(ev));
const mwf = A.clean({ id: "b", sid: "b", what: "X", ml: 7, per: 1, from: "2026-12-14", wd: [1, 3, 5] });
const fm = fcOf(mwf, "2026-12-20", 120);
info(`autodose forecast: 7 mL Mon/Wed/Fri (perDay ${A.perDay(mwf)} mL, the Supplies row's "Auto 3 mL A Day"), 120 mL left on Sun Dec 20: ${J(fm)}`);
ok("autodose forecast: Mon/Wed/Fri at 3 mL a day, 120 mL left: about 40 days (the pump's own rate)", fm && Math.abs(fm.perDay - 3) < 0.01, J(fm));
const fut = fcOf({ id: "c", sid: "c", what: "X", ml: 4, per: 1, from: "2026-12-22" }, "2026-12-20", 100);
ok("autodose forecast: a pump that starts in 2 days has a forecast (its rate is known)", !!fut, J(fut));

// ---- Cycling Tracker stages ----
const T = (date, nh3, no2, no3) => ({ date, nh3, no2, no3 });
ok("cycle: no tests: Getting Started", C.stage([], "2026-12-01", "2026-12-20").title === "Getting Started");
ok("cycle: ammonia 2: Ammonia Spike", C.stage([T("2026-12-03", 2, 0, 0)], "2026-12-01", "2026-12-20").key === "ammonia");
ok("cycle: nitrite seen: Nitrite Spike", C.stage([T("2026-12-03", 2, 0, 0), T("2026-12-08", 1, 2, 5)], "2026-12-01", "2026-12-20").key === "nitrite");
const cyc = [T("2026-12-03", 2, 0, 0), T("2026-12-08", 1, 2, 5), T("2026-12-12", 0, 0, 20), T("2026-12-19", 0, 0, 30)];
const s1 = C.stage(cyc, "2026-12-01", "2026-12-20");
ok("cycle: zero on Dec 12 and Dec 19 (7 days apart): Looks Cycled", s1.key === "nitrate" && s1.looks && s1.zeroDays === 7, J(s1));
const s2 = C.stage(cyc.slice(0, 3).concat([T("2026-12-18", 0, 0, 30)]), "2026-12-01", "2026-12-20");
ok("cycle: zero on Dec 12 and Dec 18 (6 days): Nitrate Only, not yet Looks Cycled", s2.key === "nitrate" && !s2.looks, J(s2));
// the week counted to a test that read nitrate only (no ammonia or nitrite tested)
const s3 = C.stage([T("2026-12-03", 2, 0, 0), T("2026-12-08", 1, 2, 5), T("2026-12-10", 0, 0, 20), T("2026-12-12", 0, 0, 20), T("2026-12-19", null, null, 30)], "2026-12-01", "2026-12-20");
ok("cycle: zero reads only Dec 10 and Dec 12 (2 days apart) + a nitrate-only test Dec 19: not Looks Cycled", !s3.looks, `looks ${s3.looks}, zeroDays ${s3.zeroDays} (counted to the nitrate-only test), zeroTests ${s3.zeroTests}`);
// a spike again after zero
const s4 = C.stage(cyc.concat([T("2026-12-20", 0.5, 0, 30)]), "2026-12-01", "2026-12-21");
ok("cycle: ammonia back at 0.5 after zero: not Looks Cycled", !s4.looks && s4.key !== "nitrate", J({ key: s4.key, looks: s4.looks }));
// same-day tests: the newest one (by time) is the latest
const s5 = C.stage([T("2026-12-03", 2, 0, 0), T("2026-12-08", 1, 2, 5), T("2026-12-12", 0, 0, 20), T("2026-12-19", 0, 0, 30), T("2026-12-19", 0.25, 0, 30)], "2026-12-01", "2026-12-20");
info(`cycle: two tests on Dec 19 (0 then 0.25 ammonia, in that order): ${J({ key: s5.key, looks: s5.looks, latest: s5.latest })}`);
ok("cycle: tests before Since don't count", C.stage([T("2026-11-20", 4, 4, 0)], "2026-12-01", "2026-12-20").key === "start");
ok("cycle: 0.1 counts as not zero (ZERO 0.1, under it is zero)", C.stage([T("2026-12-03", 2, 0, 0), T("2026-12-10", 0.1, 0, 10), T("2026-12-17", 0.1, 0, 10)], "2026-12-01", "2026-12-20").key !== "nitrate");
ok("cycle: over the year end (Dec 28 and Jan 4 zero): Looks Cycled", C.stage([T("2026-12-20", 2, 0, 0), T("2026-12-24", 0, 2, 5), T("2026-12-28", 0, 0, 10), T("2027-01-04", 0, 0, 15)], "2026-12-15", "2027-01-05").looks);

// ---- Away Dates: lateDays over a year end ----
const rs = [["2026-12-28", "2027-01-03"]];
ok("away: due Dec 27, seen Jan 4 after Dec 28 - Jan 3: 1 day late", AW.lateDays("2026-12-27", "2027-01-04", rs) === 1, AW.lateDays("2026-12-27", "2027-01-04", rs));
ok("away: on Jan 1 (a trip day): 0", AW.lateDays("2026-12-20", "2027-01-01", rs) === 0);
ok("away: Feb 28 - Mar 1 2028 trip is 3 days", AW.awayIn([["2028-02-28", "2028-03-01"]], "2028-02-01", "2028-03-31") === 3);
ok("away: check refuses Back over 120 days, accepts Dec 31 - Jan 1", !AW.check("2026-12-31", "2027-04-30", "", "2026-12-20").ok && AW.check("2026-12-31", "2027-01-01", "", "2026-12-20").ok);

// ---- Time Of Day: the order of a day's tests, with and without a time ----
const { timeKey, cleanLog } = w.__D3;
const lists = { tanks: [{ uid: "t1", summary: "Reef", description: J({ id: "reef", name: "Reef" }) }], log: [] };
const at = (s) => new Date(s).getTime();
const day = "2026-12-20";
// the app: a test typed with 07:45 (logged at 09:00), one with no time logged at 12:00; the HA script (Phoenix, tz -420): one without a time at 18:00 Phoenix, one with 06:30
const e = (r) => JSON.parse(r.ops.find((o) => o.list === "log").description);
const app745 = e(FL.fishLog(lists, { tank: "Reef", type: "test", date: day, extra: { p_ph: 7, time: "07:45" } }, { now: at(`${day}T09:00:00`) }));
const app12 = e(FL.fishLog(lists, { tank: "Reef", type: "test", date: day, extra: { p_ph: 7.1 } }, { now: at(`${day}T12:00:00`) }));
const ha18 = e(FL.fishLog(lists, { tank: "Reef", type: "test", date: day, extra: { p_ph: 7.2 } }, { now: Date.UTC(2026, 11, 21, 1, 0), tz: -420, source: "ha" }));
const ha630 = e(FL.fishLog(lists, { tank: "Reef", type: "test", date: day, extra: { p_ph: 7.3, time: "06:30" } }, { now: Date.UTC(2026, 11, 21, 1, 30), tz: -420, source: "ha" }));
const order = [app745, app12, ha18, ha630].map((x) => cleanLog(x)).sort((a, b) => a.sortKey - b.sortKey).map((x) => x.p_ph);
info(`time of day ${TZ}: sort keys app07:45 ${app745.sortKey} app12:00(no time) ${app12.sortKey} HA18:00 AZ(no time) ${ha18.sortKey} HA06:30 ${ha630.sortKey}; order by pH ${J(order)}`);
if (TZ === "America/Phoenix") ok("time of day (Phoenix): 06:30 HA, 07:45, 12:00 (no time), 18:00 HA (no time)", J(order) === J([7.3, 7, 7.1, 7.2]), J(order));
else info(`time of day outside Phoenix: the HA entries are stamped in Arizona time (by design); order ${J(order)}`);
// an older entry with no sortKey at all (as an old import): it sorts at UTC midnight of its date
const old = cleanLog({ type: "test", date: day, p_ph: 6.9 });
const t0700 = timeKey(day, "07:00"), t2300 = timeKey(day, "23:00");
info(`time of day ${TZ}: an old entry with no sortKey sorts at ${new Date(old.sortKey).toString()} (UTC midnight); timed 07:00 = ${new Date(t0700).toString()}`);
ok(`time of day ${TZ}: an old no-time, no-sortKey test sorts before every timed test that day (start of the day)`, old.sortKey < t0700 && old.sortKey < t2300 && old.sortKey >= at(`${day}T00:00:00`) - 864e5, `old ${old.sortKey} vs 07:00 ${t0700}`);
// the DST days: 01:30 on Nov 1 2026 (US clocks back) and 02:30 on Mar 8 2026 (not on a US clock)
const kb = timeKey("2026-11-01", "01:30"), ka = timeKey("2026-11-01", "01:45"), kf = timeKey("2026-03-08", "02:30"), kf2 = timeKey("2026-03-08", "03:10");
ok(`time of day ${TZ}: 01:30 before 01:45 on the clocks-back day`, kb < ka);
ok(`time of day ${TZ}: 02:30 (a time that doesn't exist on the clocks-forward day) still before 03:10`, kf < kf2, `${kf} ${kf2}`);

console.log(res.join("\n"));
console.log(`\n${TZ}: ${res.filter((x) => x.startsWith("PASS")).length} passed, ${fails} failed`);
