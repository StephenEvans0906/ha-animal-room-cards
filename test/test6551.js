// test6551 (Duet campaign 4, E2 #1 release blocker): Leaflitter's later reminders and widget days carry every job that comes
// due on a day the app isn't opened, with its days late counted from that day (an On These Days job from its latest picked
// day missed, as Today counts it), and a day's reminder reads the same whichever day it was planned on. Planned Thu Dec 31
// 2026 23:59 with Rubber Ducky's misting, protein and calcium coming due Fri Jan 1: Jan 2's reminder and widget day list
// them (1 day late), Jan 1 lists the Fri Sort job as due that day, not 6 days late. Siphon and Corkbark already did (E2).
const L = require("./e5leaf.js"), { tick } = L;
const { check, done } = require("./iso-boot.js");
const J = JSON.stringify;
const bin = (name, last, every, extra = {}) => ({ uid: `u-${name}`, summary: name, status: "needs_action", description: J({ id: `bin-${name}`, added: "2024-02-29", last_care: last, protein: "2026-12-25", calcium: "2026-12-18", topup: "2026-12-20", count: 20, v: 1, every: { mist: every, protein: 7, calcium: 14, topup: 60 }, ...extra }) });
const LS = { "isopod/pref.remind": "on", "isopod/remind": "on", "isopod/remindAt": "09:00" };
const plan = (a) => a.w.IsoApp.remPlan().map((n) => ({ day: n.extra.wall.slice(0, 10), title: n.title, body: n.body }));
(async () => {
  const files = { "fishroom/tanks.json": J([bin("Rubber Ducky", "2026-12-30", 2, { jobs: [{ id: "j-fri", name: "Fri Sort", weekdays: [5], every: 7, unit: "d", start: "2026-12-01" }] }), bin("Zebra", "2026-12-31", 3)]), "fishroom/log.json": "[]" };
  const a = await L.boot({ files, now: "2026-12-31T23:59:00", ls: LS });
  a.w.dispatchEvent(new a.w.Event("focus")); await tick(900);
  const p1 = plan(a), jan2 = p1.find((x) => x.day === "2027-01-02");
  check(jan2 && /Misting: [^·]*Rubber Ducky/.test(jan2.body) && /Protein: [^·]*Rubber Ducky/.test(jan2.body) && /Calcium: [^·]*Rubber Ducky/.test(jan2.body), `planned Dec 31, Jan 2's reminder still lists Rubber Ducky's misting, protein and calcium (due Jan 1) (${jan2 && jan2.body})`);
  const later = p1.filter((x) => x.day > "2027-01-02" && x.day <= "2027-01-08");
  check(later.length && later.every((x) => /Rubber Ducky/.test(x.body) && /Protein/.test(x.body)), "and so does every later day until it's logged");
  const wj = a.widget[a.widget.length - 1], wd = (wj && wj.days) || {};
  const row = (d, n) => ((wd[d] && wd[d].rows) || []).find((x) => x.name === n);
  check(row("2027-01-02", "Rubber Ducky") && /Misting/.test(row("2027-01-02", "Rubber Ducky").what) && row("2027-01-02", "Rubber Ducky").late === 1, `the widget's Jan 2: Rubber Ducky's misting, 1 day late (${J(row("2027-01-02", "Rubber Ducky"))})`);
  check(row("2027-01-05", "Rubber Ducky") && row("2027-01-05", "Rubber Ducky").late === 4, `the widget's Jan 5: 4 days late (${J(row("2027-01-05", "Rubber Ducky"))})`);
  check(row("2027-01-01", "Rubber Ducky") && /Fri Sort/.test(row("2027-01-01", "Rubber Ducky").what) && row("2027-01-01", "Rubber Ducky").late === 0, `the widget's Jan 1 (a Friday): Fri Sort due that day, not 6 days late (${J(row("2027-01-01", "Rubber Ducky"))})`);
  check(row("2026-12-31", "Rubber Ducky") && row("2026-12-31", "Rubber Ducky").late === 6, "Dec 31: Fri Sort 6 days late, as Today says");
  // the same Jan 2 reminder after midnight, nothing logged
  a.setNow("2027-01-01T00:00:30"); await tick(50);
  const p2 = plan(a), jan2b = p2.find((x) => x.day === "2027-01-02");
  check(jan2b && jan2.title === jan2b.title && jan2.body === jan2b.body, `planned at 00:00:30, Jan 2's reminder is the same (${jan2.title} / ${jan2b && jan2b.title})`);
  // logged: it leaves the later days
  const r = await a.card()._script("isopod_log", { species: "Rubber Ducky", event: "Protein", date: "2027-01-01" }); await tick(300);
  check(r && r.ok !== false, "Protein logged Jan 1");
  const jan3 = plan(a).find((x) => x.day === "2027-01-03");
  check(jan3 && !/Protein: [^·]*Rubber Ducky/.test(jan3.body), `once logged, Jan 3 has no Protein for Rubber Ducky (${jan3 && jan3.body})`);
  check(!a.errs.length, `no script errors (${a.errs.slice(0, 2).join(" | ")})`);
  done("test6551");
})().catch((e) => { console.error(e); process.exit(1); });
