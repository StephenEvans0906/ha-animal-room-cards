// E12 Siphon Pro: a Log It ticked on a notification is logged when Siphon next opens, even when the same job was logged
// meanwhile another way (Today's Done in the 7 s before Siphon takes the tick, or the dashboard / another phone through the
// Home Assistant sync). Corkbark's and Leaflitter's buttons check first ("✅ Nothing To Log: … Isn't Due …").
//   TZ=America/Phoenix REPO=<checkout> node s-dupe.js
const { Sim } = require("./s-sim"); const B = require("./s-boot");
(async () => {
  const s = new Sim("d", { start: "2027-01-07", build: { number: 1, store: "play", proForAll: true }, daily: async () => {} });
  s.day = "2027-01-07"; await s.open("06:00", true); const h = s.H;
  await s.addTankForm({ name: "Nano", vol: 5, wc: 7 });
  await s.logKind("Nano", "wc", { f_pct: "25", fdate: "2026-12-31" });
  await s.reminders(true, "07:30");
  const p = s.lastPlan(); const day = p.days.find((d) => d.date === "2027-01-07"); const row = day.tasks.find((t) => t.key === "wc|nano");
  console.log("today's task in the plan:", row.key, row.title, "due", row.due);
  // 7:34: Log It on the notification (Siphon open): the phone queues it; Siphon takes it 7 s later
  B.setNow("2027-01-07T07:34:00");
  const tick = { key: row.key, row, at: B.clockNow(), date: "2027-01-07", from: "reminder" };
  // meanwhile (before the take) the same water change is logged in Siphon itself
  const r = await s.quickWc("Nano", 30); console.log("logged in Siphon at 7:34:", r.ok, r.toast);
  s.phone.widgetQueue = [tick];
  B.setNow("2027-01-07T07:34:07"); await h.w.SiphonWidgetTake(); await h.tick(500);
  console.log("Siphon takes the tick at 7:34:07:", JSON.stringify(s.toast()));
  const wcs = h.list("log").filter((e) => /"type":"wc"|Water Change/.test(JSON.stringify(e)) && JSON.stringify(e).includes("2027-01-07"));
  console.log(`${wcs.length === 1 ? "✓" : "✗"} one water change on Jan 7 for Nano (found ${wcs.length})`);
  wcs.forEach((e) => console.log("   ", (e.summary || e.name || "").slice(0, 80), "|", String(e.description || "").slice(0, 120)));
  await s.quit(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
