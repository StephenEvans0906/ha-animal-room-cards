const L = require("./lib.js"), J = L.J;
const tz = process.env.TZ || "America/Phoenix"; L.setTZ(tz);
const bin = (name, last, every, extra = {}) => ({ uid: `u-${name}`, summary: name, status: "needs_action", description: J({ id: `bin-${name}`, added: "2024-02-29", last_care: last, protein: "2026-12-25", calcium: "2026-12-18", count: 20, v: 1, every: { mist: every, protein: 7, calcium: 14 }, ...extra }) });
(async () => {
  const files = { "fishroom/tanks.json": J([bin("Rubber Ducky", "2026-12-30", 2, { jobs: [{ id: "j-fri", name: "Fri Sort", weekdays: [5], every: 7, unit: "d", start: "2026-12-01" }] }), bin("Zebra", "2026-12-31", 3)]), "fishroom/log.json": J([{ uid: "s1", summary: "Sold", status: "needs_action", description: J({ id: "s1", binId: "bin-Zebra", event: "Sold", qty: 5, price: 50, date: "2026-12-20" }) }]) };
  const h = await L.leaflitter({ files, now: "2026-12-31T20:00:00", ls: { "isopod/pref.remind": "on", "isopod/pref.remindAt": "09:00" } });
  for (const t of ["2026-12-31T23:59:00", "2027-01-01T00:01:00"]) {
    await h.setNow(t);
    console.log("=====", t, tz, h.w.ARC.todayStr());
    console.log("TODAY:", (await h.tab("today")).slice(0, 900));
    console.log("COLONIES:", (await h.tab("colonies")).slice(0, 700));
    console.log("MONEY:", (await h.tab("money")).slice(0, 500));
    const pl = h.w.IsoApp.remPlan(); console.log("PLAN:", J(pl.slice(0, 4).map((n) => [n.extra && n.extra.wall, n.schedule.at.toString().slice(0, 24), n.title, n.body])));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
