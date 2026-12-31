// E3 findings (reef and free3 personas, Siphon Free):
//  A. a Planned tank (not set up yet) takes one of Free's 3 tank slots, while the Tanks screen counts 2 Tanks;
//  B. the words at the limit and in the tank form still say phone reminders are Siphon Pro (Free has the daily summary).
//   REPO=<checkout> node e3-free-words.js
const { Sim } = require("./e3-sim");
(async () => {
  const s = new Sim("fw", { start: "2027-01-04", build: { number: 1, store: "play" }, daily: async () => {} });
  s.day = "2027-01-04"; await s.open("18:30", true); const h = s.H;
  await s.addTankForm({ name: "Community 29", vol: 29, wc: 7 });
  await s.addTankForm({ name: "Shrimp 10", group: "Shrimp", vol: 10, wc: 14 });
  await s.addTankForm({ name: "Reef 40B", group: "Other", vol: 40, wc: 7, planned: true, preset: "marine" });
  await s.home(); const top = h.sq(s.screen()); console.log("Tanks screen:", top.slice(0, 200));
  s.keepPro = true;
  await s.home(); await s.tapSel("#addtankbtn", 300);
  const box = h.sq(h.vis(h.R("#ov") || h.root())); console.log("tapping Add A Tank:", box.slice(box.indexOf("Siphon Free"), box.indexOf("Siphon Free") + 330));
  console.log(`${/you have 3 active \(1 planned\)/.test(box) ? "✗" : "✓"} A: the Planned reef counts as one of the 3 (Tanks says ${(top.match(/Tanks(\d+)Tanks/) || [])[1]} Tanks)`);
  console.log(`${/Pro unlocks[^.]*phone reminders/.test(box) ? "✗" : "✓"} B1: the limit says Pro unlocks phone reminders`);
  // the hint in Edit Tank's schedule (Free)
  await s.interrupts(); s.keepPro = false; await s.interrupts(); await s.home();
  await s.openTank("Community 29"); await s.tapSel("#editbtn", 200);
  const hint = h.R("#ed_remhint"); console.log(`${hint && /come with Siphon Pro/.test(hint.textContent) ? "✗" : "✓"} B2: Edit Tank's schedule hint (Free): "${hint && h.sq(hint.textContent)}"`);
  process.exit(0);
})();
