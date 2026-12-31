// E3: what one Add A Tank / Edit Tank Save costs in jsdom as the room grows (redraws and time), measured, not estimated.
//   REPO=<checkout> node e3-save-cost.js
const { Sim } = require("./e3-sim"); const ND = Date;
(async () => {
  const s = new Sim("sc", { start: "2027-01-04", build: { number: 1, store: "play", proForAll: true }, daily: async () => {} });
  s.day = "2027-01-04"; await s.open("08:00", true); const h = s.H, c = h.card();
  let renders = 0; const r0 = c._render.bind(c); c._render = (...a) => { renders++; return r0(...a); };
  const measure = async (label, fn) => { renders = 0; const t = Date.now(); await fn(); await h.tick(0); const sync = Date.now() - t; await h.tick(600); console.log(`${label}: ${sync} ms to return from the tap, ${renders} redraws (in 600 ms after)`); };
  for (let i = 1; i <= 12; i++) {
    await s.home(); await s.tapSel("#addtankbtn", 0) || await s.tapSel("#firsttank", 0); await h.tick(150);
    s.set("ed_name", `T${i}`); s.set("ed_volume", "20"); s.set("ed_wcDays", "7");
    if ([1, 6, 12].includes(i)) await measure(`Add A Tank Save, tank ${i}`, () => s.tapSel("#edsave", 0)); else { await s.tapSel("#edsave", 400); }
  }
  await s.openTank("T3"); await s.tapSel("#editbtn", 200);
  await measure("Edit Tank Save (nothing changed), 12 tanks", () => s.tapSel("#edsave", 0));
  await s.openTank("T3"); await s.tapSel("#editbtn", 200); await s.tapSel("[data-addrow=dose]", 100);
  const r = h.RA("#rows_dose .erow").pop(); r.querySelector(".r-name").value = "Excel"; r.querySelector(".r-amt").value = "2";
  await measure("Edit Tank Save (a dose added), 12 tanks", () => s.tapSel("#edsave", 0));
  process.exit(0);
})();
