const L = require("./lib.js"), J = L.J;
const tz = process.env.TZ || "America/Phoenix"; L.setTZ(tz);
(async () => {
  const h = await L.siphon({ now: "2026-12-31T20:00:00" });
  await L.siphonSeed(h, [
    ["Reef", { group: "Fish", started: "2024-02-29", size: "40 gal", volume: 40, volumeUnit: "gal", wcDays: 7, feedDays: 1, testDays: 7, livestock: [{ name: "Clownfish", count: 2 }], equipmentList: [{ name: "Canister Filter", kind: "canister", every: 30 }] }],
    ["Pond", { group: "Fish", started: "2025-12-31", wcDays: 14, seasons: { wc: { on: [11, 12, 1, 2] } }, livestock: [] }],
    ["Summer", { group: "Fish", started: "2026-01-01", wcDays: 7, seasons: { wc: { on: [3, 4, 5, 6, 7, 8, 9, 10] }, feed: { alt: { m: [12, 1], every: 3 } } }, feedDays: 1, livestock: [] }],
  ]);
  await L.siphonLogs(h, [["Reef", { type: "wc", pct: 30, date: "2026-12-25" }], ["Reef", { type: "test", date: "2026-12-27", extra: { p_ph: 8.1 } }], ["Reef", { type: "test", date: "2027-01-01".replace("2027-01-01", "2026-12-20"), extra: { p_ph: 8.0 } }],
    ["Reef", { type: "feed", date: "2026-12-31" }], ["Pond", { type: "wc", pct: 20, date: "2026-12-20" }], ["Summer", { type: "feed", date: "2026-12-30" }],
    ["Reef", { type: "sale", what: "Clownfish", price: 40, date: "2026-12-15" }], ["Reef", { type: "expense", what: "Salt", price: 25, date: "2026-12-02" }]]);
  const c = h.card();
  for (const t of ["2026-12-31T23:59:00", "2027-01-01T00:01:00"]) {
    await h.setNow(t);
    console.log("=====", t, tz, "todayStr", h.w.ARC.todayStr());
    console.log("TODAY:", (await h.tab("today")).slice(0, 1500));
    console.log("TANKS:", (await h.tab("tanks")).slice(0, 1500));
    console.log("ROWS:", J(c.widgetRows().map((r) => [r.sub, r.title, r.late, r.due])));
    console.log("SCHED:", J(c.dueSchedule(5).map((d) => [d.date, d.named || d.text])));
    for (const tk of c._model().tanks) { c._state.open = tk.uid; await h.render(); console.log(`PAGE ${tk.name}:`, L.vtext(h.R("#ov")).slice(0, 1200)); c._state.open = null; }
    await h.render();
    console.log("MONEY:", (await h.tab("money")).slice(0, 600));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
