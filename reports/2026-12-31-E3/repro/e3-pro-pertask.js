// E3 finding: Siphon Pro's reminder for each task (Log It, In 2 Hours, Tomorrow: the listing's Pro reminder line) turns
// into the plain daily summary on any day with more than 5 things due, with nothing on screen saying so. With 6 tanks fed
// daily (lapsed persona) or 30 (fish room), every day is over 5: Pro never sends one per task.
//   REPO=<checkout> node e3-pro-pertask.js
const { Sim } = require("./e3-sim");
(async () => {
  for (const n of [2, 3, 6]) {
    const s = new Sim("pt", { start: "2027-01-04", build: { number: 1, store: "play", proForAll: true }, daily: async () => {} });
    s.day = "2027-01-04"; await s.open("06:00", true); const h = s.H;
    for (let i = 1; i <= n; i++) await s.addTankForm({ name: `Tank ${i}`, vol: 20, wc: 7, feed: 1 });
    const r = await s.reminders(true, "07:00");
    const p = s.lastPlan();
    const days = p.days.map((d) => `${d.date.slice(5)}:${d.tasks.length}`).join(" ");
    const withTasks = p.days.filter((d) => d.tasks.length).length;
    console.log(`${n} tanks fed daily (Pro, One Per Task): ${withTasks} of ${p.days.length} days have per-task reminders · ${days}`);
    console.log(`  first day's summary: ${p.days[0] && p.days[0].lines.join(" / ")}`);
    if (n === 6) { const words = h.sq(h.vis(h.$("remcard"))); console.log(`  ${/more than 5|5 tasks|summary only/i.test(words) ? "✓" : "✗"} Phone Reminders says a busy day is one summary: "${words.slice(0, 400)}"`); }
    await s.quit();
  }
  process.exit(0);
})();
