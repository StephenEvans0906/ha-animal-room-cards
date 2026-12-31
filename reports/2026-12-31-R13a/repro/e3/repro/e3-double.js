// E3 findings from the betta persona:
//  A. Livestock › Added 1 Betta, then a Purchase of that Betta (to log what it cost): the betta counts 2.
//  B. A quick button tapped twice: the second tap says "Already Saved … Tap Again To Save Another" with an Undo; Undo then
//     takes back the only water change (the keeper meant to take back the "second" one).
//   REPO=<checkout> node e3-double.js
const { Sim } = require("./e3-sim");
(async () => {
  const s = new Sim("dbl", { start: "2027-01-04", build: { number: 1, store: "play" }, daily: async () => {} });
  s.day = "2027-01-04"; await s.open("08:00", true); const h = s.H;
  await s.addTankGuide({ name: "Finn's Tank", kind: "betta", vol: 5, wc: 7 }); await s.interrupts();
  let r = await s.logKind("Finn's Tank", "added", { f_what: "Betta", f_count: "1" }); console.log("A1 Livestock › Added:", r.toast, "· count", s.lsCount("Finn's Tank", "Betta"));
  await s.logKind("Finn's Tank", "expense", {}, { save: false });
  console.log("A2 the Purchase form says:", h.sq(h.vis(h.R("#ov") || h.root())).match(/Purchase For animals[^.]*\.|Adds to this tank's livestock count\./g));
  await s.home();
  r = await s.logKind("Finn's Tank", "expense", { bwhat: "Betta", bqty: "1", bprice: "12.99" }); console.log("A3 Purchase:", r.toast, "· count", s.lsCount("Finn's Tank", "Betta"));
  console.log(`${s.lsCount("Finn's Tank", "Betta") === 1 ? "✓" : "✗"} A: one betta (an Added and its Purchase on the same day, same name, aren't checked against each other)`);
  // B
  const a = await s.quickWc("Finn's Tank", 30), b = await s.quickWc("Finn's Tank", 30);
  console.log("B1 first tap:", a.toast); console.log("B2 second tap:", b.toast, "· Undo on it:", h.nameOf(h.$("toastact")));
  const wc0 = h.recs("log").filter((x) => x.d.type === "wc").length; const u = await s.undo(); const wc1 = h.recs("log").filter((x) => x.d.type === "wc").length;
  console.log("B3 Undo:", u.toast, `· water changes ${wc0} → ${wc1}`);
  console.log(`${wc1 === 1 ? "✓" : "✗"} B: Undo on "Already Saved" leaves the one water change (it took it back: the keeper now has none)`);
  process.exit(0);
})();
