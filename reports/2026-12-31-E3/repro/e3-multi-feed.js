// E3 check: Log For Several Tanks › Fed for 5 racks says "✅ Logged Feeding For 5 Tanks": what was written? (shrimp persona)
//   REPO=<checkout> node e3-multi-feed.js
const { Sim } = require("./e3-sim");
(async () => {
  const s = new Sim("mf", { start: "2027-01-04", build: { number: 1, store: "play", proForAll: true }, daily: async () => {} });
  s.day = "2027-01-04"; await s.open("21:00", true); const h = s.H;
  for (const n of ["R1", "R2", "R3"]) await s.addTankForm({ name: n, group: "Shrimp", vol: 10, wc: 7, feed: 2 });
  const n0 = s.nlog();
  await s.home(); await s.tapSel("#appfab", 150); await s.tapSel("#logmulti", 120);
  if (h.R("#lognone") && !h.R("#lognone").disabled) await s.tapSel("#lognone", 60);
  for (const n of ["R1", "R2", "R3"]) { const b = h.RA("[data-logsel]").find((e) => h.sq(e.textContent) === n); await s.tapEl(b, 40); }
  await s.tapSel("[data-logkind=feed]", 150);
  console.log("feed step:", h.sq(h.vis(h.R("#sheetov"))).slice(0, 300), "· fields", h.RA("#sheetov input, #sheetov select").map((e) => e.id).join(","));
  await s.tapSel("#lmgo", 0); for (let i = 0; i < 20 && s.nlog() === n0; i++) await h.tick(100);
  console.log("toast:", s.toast(), `· log entries ${n0} → ${s.nlog()} (after up to 2 s)`);
  console.log("feed entries:", h.recs("log").filter((x) => x.d.type === "feed").map((x) => x.summary).join(" ‖ "));
  process.exit(0);
})();
