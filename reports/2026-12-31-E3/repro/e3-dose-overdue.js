// E3 finding: a Regular Dose (or a schedule) added today to a tank that started weeks ago reads "Overdue N days" at once,
// counted from the tank's start date, and goes on Today as overdue (planted persona, day 0).
//   REPO=<checkout> node e3-dose-overdue.js
const B = require("./e3-boot"); const { Sim } = require("./e3-sim");
(async () => {
  const s = new Sim("dose", { start: "2027-01-04", build: { number: 1, store: "play", proForAll: true }, daily: async () => {} });
  s.day = "2027-01-04"; await s.open("08:00", true); const h = s.H;
  await s.addTankForm({ name: "Dutch 75", vol: 75, wc: 7, started: "2026-11-01" });
  await s.logKind("Dutch 75", "wc", { f_pct: "50" });
  await s.openTank("Dutch 75"); await s.tapSel("#editbtn", 200);
  await s.tapSel("[data-addrow=dose]", 120);
  const r = h.RA("#rows_dose .erow").pop(); const put = (c, v) => { const e = r.querySelector("." + c); e.value = v; e.dispatchEvent(new h.w.Event("input", { bubbles: true })); e.dispatchEvent(new h.w.Event("change", { bubbles: true })); };
  put("r-name", "Excel"); put("r-amt", "2.5"); put("r-unit", "mL"); put("r-every", "1");
  await s.tapSel("#edsave", 400); console.log("save:", s.toast());
  await s.openTank("Dutch 75"); const pg = h.sq(s.screen()); const k = pg.indexOf("Regular Doses");
  console.log("tank page:", pg.slice(k, k + 120));
  const t = await s.dueNow(); console.log("Today:", t.slice(0, 200));
  const bad = /Overdue \d{2}d/.test(pg.slice(k, k + 120));
  console.log(bad ? "✗ a dose added a minute ago reads overdue by weeks (counted from the tank's start, Nov 1)" : "✓ a new dose starts today");
  process.exit(0);
})();
