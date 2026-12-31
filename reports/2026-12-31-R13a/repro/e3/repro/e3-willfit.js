// E3 (reef persona): Will It Fit? for an Ocellaris Clownfish in a freshwater 29 gal community tank.
//   REPO=<checkout> node e3-willfit.js
const { Sim } = require("./e3-sim");
(async () => {
  const s = new Sim("wf", { start: "2027-01-04", build: { number: 1, store: "play" }, daily: async () => {} });
  s.day = "2027-01-04"; await s.open("18:30", true); const h = s.H;
  await s.addTankGuide({ name: "Community 29", kind: "community", vol: 29, wc: 7 }); await s.interrupts();
  await s.logKind("Community 29", "added", { f_what: "Neon Tetra", f_count: "10" });
  for (const q of ["ocellaris"]) {
    await s.openTank("Community 29"); await s.tapSel("[data-ttab=livestock]", 150);
    const w = h.R("#fitbtn") || h.byName(/Will It Fit/); if (!w) { console.log("✗ no Will It Fit? on the tank page"); break; }
    await s.tapEl(w, 400); await h.tick(400);
    const f = h.R("#fitq"); h.type(f, q); await h.tick(400);
    const hit = h.RA("#fitres button").find((e) => !h.hidden(e)); if (!hit) { console.log(`✗ ${q}: no result`, h.sq(h.vis(h.R("#ov"))).slice(0, 200)); continue; }
    console.log(`${q}: tapped "${h.nameOf(hit)}"`); await s.tapEl(hit, 400);
    const t = h.sq(h.vis(h.R("#ov") || h.root())); console.log("  verdict:", t.slice(t.indexOf("Will It Fit"), t.indexOf("Will It Fit") + 500));
    await s.home();
  }
  process.exit(0);
})();
