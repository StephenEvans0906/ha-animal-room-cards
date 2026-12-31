// E2 Siphon: the free daily reminder summary (Siphon Free: one "N Jobs Due Today" a day) and the widget's later days over
// the year end, and Smart Reminders' learned rhythm over the year end (habits.js). For Rule 0 with Leaflitter's plan
// (l-dates.js section 1): does a job that comes due Jan 1 and isn't done still show on Jan 2?
// Run: REPO=<checkout> TZ=<zone> node s-free.js
const L = require("./lib.js"), J = L.J;
const TZ = process.env.TZ || "America/Phoenix"; L.setTZ(TZ);
const T = L.results();
const hm = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
(async () => {
  const h = await L.siphon({ now: "2026-12-31T23:59:00", pro: false });
  await L.siphonSeed(h, [["Reef", { group: "Fish", wcDays: 7, feedDays: 2, livestock: [] }]]);
  await L.siphonLogs(h, [["Reef", { type: "wc", pct: 30, date: "2026-12-25" }], ["Reef", { type: "feed", date: "2026-12-31" }]]);
  const p = h.w.SiphonRemFreePlan({ on: true, time: "09:00" }, Date.now());
  T.info(`${TZ} Free plan made Dec 31 23:59: ${J(p.days.slice(0, 3).map((d) => [d.date, new Date(d.at).toString().slice(0, 24), d.lines]))}`);
  T.ok(`${TZ} Free: one summary a day at 09:00 on its own day`, p.days.every((d) => hm(new Date(d.at)) === "09:00" && d.lines.length === 1), p.days.map((d) => [d.date, new Date(d.at).toString()]));
  const j1 = p.days.find((d) => d.date === "2027-01-01"), j2 = p.days.find((d) => d.date === "2027-01-02");
  T.ok(`${TZ} Free: Jan 1's summary has the water change`, j1 && /Water Change/.test(j1.lines[0]), j1);
  T.ok(`${TZ} Free: Jan 2's summary (made Dec 31) still has the water change due Jan 1`, j2 && /Water Change/.test(j2.lines[0]), j2);
  const rows2 = h.card().widgetRows("2027-01-02").map((r) => [r.title, r.late]);
  T.ok(`${TZ} widget rows for Jan 2 (made Dec 31): the water change, 1 day late`, rows2.some(([t, l]) => /Water Change/.test(t) && +l === 1), rows2);
  // Smart Reminders: weekly water changes across the year end
  const Hb = h.w.SiphonHabits;
  if (Hb) {
    const r = Hb.learn(["2026-12-03", "2026-12-10", "2026-12-17", "2026-12-24", "2026-12-31"], "2027-01-09");
    T.ok(`${TZ} Smart Reminders: weekly up to Dec 31 → next Jan 7, past it on Jan 9`, r && r.every === 7 && r.next === "2027-01-07", r);
    const r2 = Hb.learn(["2028-02-08", "2028-02-15", "2028-02-22", "2028-02-29"], "2028-03-07");
    T.ok(`${TZ} Smart Reminders: weekly through Feb 29 2028 → next Mar 7`, r2 && r2.every === 7 && r2.next === "2028-03-07", r2);
  }
  process.exit(T.print(`s-free ${TZ}`) ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
