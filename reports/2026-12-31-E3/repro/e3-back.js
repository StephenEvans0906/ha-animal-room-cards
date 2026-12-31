// E3: Android Back through a day's use (Back from a form to Log, Back on a tank page, Press Back Again To Leave).
//   REPO=<checkout> node e3-back.js
const { Sim } = require("./e3-sim");
(async () => {
  const s = new Sim("back", { start: "2027-01-04", build: { number: 1, store: "play" }, daily: async () => {} });
  s.day = "2027-01-04"; await s.open("08:00", true); const h = s.H;
  await s.addTankGuide({ name: "Finn", kind: "betta", vol: 5, wc: 7 }); await s.interrupts();
  const where = () => { const st = h.card()._state; return `open ${st.open ? "tank" : "-"} modal ${st.modal || "-"} · screen "${h.sq(s.screen()).slice(0, 70)}"`; };
  await s.openTank("Finn"); await s.tapSel("#tpfab", 150); await s.tapSel("[data-logkind=test]", 150); h.type(h.R("#f_p_ph"), "7.2");
  let stay = await h.back(); console.log(`1 Back on a typed Test form: stays ${stay} · ${where()} · toast "${s.toast()}"`);
  stay = await h.back(); console.log(`2 Back again: stays ${stay} · ${where()} · Log choices shown ${!!h.R("[data-logkind]")} · toast "${s.toast()}"`);
  stay = await h.back(); console.log(`3 Back: stays ${stay} · ${where()}`);
  stay = await h.back(); console.log(`4 Back: stays ${stay} · ${where()}`);
  stay = await h.back(); console.log(`5 Back on Tanks: stays ${stay} · toast "${s.toast()}"`);
  await h.tick(2300);
  stay = await h.back(); console.log(`6 Back 2.3 s later: stays ${stay} · toast "${s.toast()}"`);
  stay = await h.back(); console.log(`7 Back at once: stays ${stay} (false = the app left) · minimized ${h.left.n}`);
  process.exit(0);
})();
