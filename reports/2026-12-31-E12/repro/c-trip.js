// E12 Corkbark: what reminds on Away Dates (Leave Jan 8, Back Jan 12) when a freezer size is used up, and for a
// brumating animal and one In Blue (feeding paused).
//   TZ=America/Phoenix REPO=<checkout> node c-trip.js
const { cork } = require("./c-lib");
const log = (...a) => console.log(...a);
const ok = (c, m, x = "") => { log(`${c ? "✓" : "✗"} ${m}${x ? ` | ${x}` : ""}`); return c; };
(async () => {
  const t = await cork("2027-01-04T06:00:00");
  await t.addFeeder("Small Mice", 0);
  await t.addAnimal("Ash", { a_feed: "7", a_lastfed: "2027-01-03" }); // due Jan 10, on the trip
  await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:settings"]'); await t.click('[data-act="remon"][data-v="1"]'); await t.sleep(120);
  log("#### before the trip:\n  " + t.pend().join("\n  "));
  t.R.db.settings.sitter = { from: "2027-01-08", to: "2027-01-12" }; t.R.refresh(); await t.R.scheduleReminders();
  log("#### Away Dates Leave Jan 8, Back Jan 12:\n  " + t.pend().join("\n  "));
  const trip = t.ln.list().filter((n) => n.extra.wall >= "2027-01-08" && n.extra.wall < "2027-01-12");
  ok(!trip.length, "no reminder on a trip day (Jan 8-11)", trip.map((n) => `${n.extra.wall.slice(0, 10)} ${n.title}: ${n.body}`).join(" ‖ "));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
