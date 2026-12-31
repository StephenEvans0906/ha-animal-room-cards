// E3 finding: phone reminders stop by themselves 14 days after Siphon was last opened, while the tanks only get more
// overdue (weekend persona). The plan handed to the phone covers 14 days and nothing says it ends.
//   REPO=<checkout> node e3-rem-horizon.js
const B = require("./e3-boot"); const { Sim } = require("./e3-sim");
(async () => {
  for (const pro of [false, true]) {
    const s = new Sim("rem", { start: "2027-01-04", build: { number: 1, store: "play", ...(pro ? { proForAll: true } : {}) }, daily: async () => {} });
    s.day = "2027-01-04"; await s.open("10:00", true); const h = s.H;
    await s.addTankForm({ name: "Kids 10", vol: 10, wc: 7 });
    await s.logKind("Kids 10", "wc", { f_pct: "25", fdate: "2027-01-01" });
    const r = await s.reminders(true, "09:00");
    const p = s.lastPlan(); const days = p.days.map((d) => d.date);
    console.log(`${pro ? "Pro" : "Free"}: ${r.toast} · ${r.status}`);
    console.log(`  plan made ${new Date(p.made).toISOString().slice(0, 10)}: ${days.length} days, ${days[0]} … ${days[days.length - 1]}; reminders on ${p.days.filter((d) => d.remind).length} of them`);
    const last = days[days.length - 1];
    console.log(`  water change due Jan 8, still not done: a reminder each day Jan 8 … ${last}, then none (Jan 18 onward) until Siphon is opened again`);
    console.log(`  ${last < "2027-01-18" ? "✗" : "✓"} reminders after day 14 · the status line says: "${h.sq(h.$("remstatus").textContent)}"`);
    const words = h.sq(h.vis(h.$("remcard") || h.w.document.body));
    console.log(`  ${/14 days|two weeks|open Siphon/i.test(words) ? "✓" : "✗"} the Phone Reminders card says they need Siphon opened every 2 weeks: "${words.slice(0, 260)}"`);
    await s.quit();
  }
  process.exit(0);
})();
