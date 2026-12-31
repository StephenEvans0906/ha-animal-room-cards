// E3: what the species guide offers a betta keeper as Good Tankmates (betta persona, day 20; the 1.0.11 "careful
// tankmates for bettas" change). Prints the search hits for "betta" and each Good Tankmate with its guide facts.
//   REPO=<checkout> node e3-betta-mates.js
const { Sim } = require("./e3-sim");
(async () => {
  const s = new Sim("bm", { start: "2027-01-04", build: { number: 1, store: "play" }, daily: async () => {} });
  s.day = "2027-01-04"; await s.open("08:00", true); const h = s.H;
  await s.addTankGuide({ name: "Finn", kind: "betta", vol: 5, wc: 7 }); await s.interrupts();
  await s.home(); await s.tapSel("#appmenu", 150); await s.tapName(/Species & Plant Guide/, 600); await h.tick(600);
  h.type(h.R("#sgdq"), "betta"); await h.tick(400);
  const hits = h.buttons(h.root()).filter((b) => /Betta/i.test(h.nameOf(b))).map((b) => h.nameOf(b));
  console.log("search 'betta':", hits.slice(0, 8).join(" ‖ "));
  const pick = h.buttons(h.root()).find((b) => /^(Betta|Siamese Fighting Fish)\b/i.test(h.nameOf(b)) && !/imbellis|smaragdina|wild|mahachai/i.test(h.nameOf(b))) || h.buttons(h.root()).find((b) => /Betta/i.test(h.nameOf(b)));
  console.log("tapped:", h.nameOf(pick)); await s.tapEl(pick, 400);
  const scr = h.sq(s.screen()); const a = scr.indexOf("Good Tankmates"), b = scr.indexOf("Bad Tankmates");
  console.log("care card head:", scr.slice(scr.indexOf(h.nameOf(pick).split(",")[0]), scr.indexOf(h.nameOf(pick).split(",")[0]) + 300));
  console.log("Good Tankmates:", scr.slice(a, b > a ? b : a + 1500));
  console.log("Bad Tankmates:", b > 0 ? scr.slice(b, b + 600) : "(none)");
  const S = h.w.SpeciesData || h.w.ARC.SPECIES; void S;
  process.exit(0);
})();
