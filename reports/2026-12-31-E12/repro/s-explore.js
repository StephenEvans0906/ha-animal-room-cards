// E12 exploration: what Siphon Free and Pro hand the native scheduler (SiphonReminders.set) for 3 tanks.
const { Sim } = require("./s-sim");
(async () => {
  for (const pro of [false, true]) {
    const s = new Sim("x", { start: "2027-01-04", build: { number: 1, store: "play", ...(pro ? { proForAll: true } : {}) }, daily: async () => {} });
    s.day = "2027-01-04"; await s.open("06:00", true); const h = s.H;
    await s.addTankForm({ name: "Reef", vol: 20, wc: 7, feed: 2 });
    await s.addTankForm({ name: "Nano", vol: 5, wc: 3 });
    await s.addTankForm({ name: "Betta", vol: 5, wc: 7, test: 5 });
    const r = await s.reminders(true, "07:30");
    console.log(pro ? "PRO" : "FREE", r);
    const p = s.lastPlan();
    console.log(JSON.stringify({ ...p, days: undefined }));
    for (const d of p.days) console.log(d.date, new Date(d.at).toString().slice(0, 24), d.remind, JSON.stringify(d.lines), d.tasks.map((t) => `${t.key}|${t.title}|${t.sub}|late${t.late}|due${t.due}|tank${t.tank}|open${t.open||""}`).join(" ; "));
    console.log("errors", s.phone.errors.slice(0, 5));
    await s.quit();
  }
  process.exit(0);
})();
