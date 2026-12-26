// R5 part E (6): a job moved Earlier onto a maintenance day before a trip: what Corkbark (rmodel.js build, the model
// Today / Welcome Back / Late come from) says before, during and after the trip. Rule only; no app boot.
// Bo is fed every 7 days, last fed Thu Dec 24 (real due Thu Dec 31, a trip day); Maintenance Days: Sat, Earlier; trip
// Leave Mon Dec 28, Back Sun Jan 3 (settings.sitter {from, to = Back}).
// Run: REPO=<checkout> [TZ=<zone>] node trip-jumpback.js
const path = require("path");
const ROOT = process.env.REPO || "/root/w/r5wE";
const M = require(path.join(ROOT, "apps/reptile/www/rmodel.js"));
const J = JSON.stringify;
const lists = { animals: [{ uid: "bo", summary: "Bo", description: J({ id: "bo", group: "snake", feedMode: "schedule", feedDays: 7 }) }],
  log: [{ uid: "f1", summary: "x", description: J({ id: "f1", type: "feed", animalId: "bo", date: "2026-12-24", sortKey: Date.parse("2026-12-24") }) }] };
for (const maint of [undefined, { days: [6], mode: "earlier" }]) {
  console.log(`Maintenance Days ${maint ? J(maint) : "off"}:`);
  for (const d of ["2026-12-26", "2026-12-27", "2026-12-28", "2026-12-31", "2027-01-02", "2027-01-03", "2027-01-04"]) {
    const m = M.build(lists, { today: d, settings: { feedDay: -1, sitter: { v: 1, from: "2026-12-28", to: "2027-01-03" }, ...(maint ? { maint } : {}) } });
    const a = m.byId.bo, row = m.todayRows.find((r) => r.kind === "feed");
    console.log(`  ${d}: ${a.statusText} (due ${a.due}${row ? `, Today row ${row.state}${row.late ? ` ${row.late}d` : ""}` : ""})${m.away && m.away.inTrip ? " [on the trip]" : ""}`);
  }
}
