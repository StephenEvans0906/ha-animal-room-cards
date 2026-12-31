// E3 finding: the new fish-in cycling advice ("Ammonia 1 ppm with fish in: change 25–50% of the water today") only shows
// once Track Cycling is turned on, and Set Up My First Tank never offers it: a beginner with a betta in a new 5 gal and
// ammonia at 1 ppm sees "Out Of Range" and nothing about what to do (betta persona, day 0).
//   REPO=<checkout> node e3-cycling-hidden.js
const { Sim } = require("./e3-sim");
(async () => {
  const s = new Sim("cyc", { start: "2027-01-04", build: { number: 1, store: "play" }, daily: async () => {} });
  s.day = "2027-01-04"; await s.open("08:00", true); const h = s.H;
  await s.addTankGuide({ name: "Finn's Tank", kind: "betta", vol: 5, wc: 7 }); await s.interrupts();
  const guideWords = "(the guide's 3 steps: name, what lives in it, size and water changes; no Track Cycling)";
  await s.logKind("Finn's Tank", "added", { f_what: "Betta", f_count: "1" });
  const r = await s.logKind("Finn's Tank", "test", { f_p_nh3: "1", f_p_no2: "0" });
  console.log("toast:", r.toast);
  await s.openTank("Finn's Tank"); let pg = h.sq(s.screen());
  const advice = (t) => /change 25–50%|retest tomorrow|with fish in/i.test(t);
  console.log(`${advice(pg + r.toast) ? "✓" : "✗"} the tank page or toast says what to do about ammonia 1 ppm with a fish in ${guideWords}`);
  console.log("  Overview:", pg.slice(pg.indexOf("Overview"), pg.indexOf("Overview") + 200));
  await s.tab("today"); const td = h.sq(s.screen()); console.log(`${advice(td) ? "✓" : "✗"} Today says what to do:`, td.slice(0, 200));
  // where it is: the tank's ⋮ › Track Cycling
  await s.openTank("Finn's Tank"); await s.tapSel("#tpmenu", 150);
  const tc = h.byName("Track Cycling"); console.log(`Track Cycling is in the tank's ⋮ menu: ${!!tc}`);
  if (tc) { await s.tapEl(tc, 300); await s.openTank("Finn's Tank"); pg = h.sq(s.screen()); const k = pg.search(/Cycl/); console.log(`after turning it on: ${advice(pg) ? "✓ advice shows" : "✗ still none"}:`, pg.slice(k, k + 300)); }
  process.exit(0);
})();
