// test6760 (Stephen, Dec 31 2026, from Duet R13a): in Leaflitter, lines never mix. Edit Bin renaming "Dairy Cow (Line C)"
// to "Dairy Cow (Line A) #9" is refused on every Save, not done on a second one; nothing is renamed. A plain name with no
// line label ("Colony X") still renames, and a rename that keeps the line goes at once. A split from Line C into the Line A
// bin is refused (Into), and so is a new bin named for Line A.
const L = require("./e5leaf.js"), { tick } = L;
const { check, done } = require("./iso-boot.js");
(async () => {
  const a = await L.boot({});
  await L.addColony(a, { name: "Dairy Cow (Line A)", count: 60 });
  await L.addColony(a, { name: "Dairy Cow (Line C)", count: 40 });
  const t1 = await L.editBin(a, "Dairy Cow (Line C)", { name: "Dairy Cow (Line A) #9" });
  check(/^⚠️ Lines Never Mix: Dairy Cow \(Line C\) Is Line C And Can't Become Line A$/.test(t1), `the rename is refused (${t1})`);
  await L.open(a, "Dairy Cow (Line C)"); a.$("#editbtn").click(); await tick(100); a.put("#ed_name", "Dairy Cow (Line A) #9");
  for (let i = 0; i < 3; i++) await a.click("#edsave", 300);
  const t2 = a.toast(); await L.closeAll(a);
  check(/Lines Never Mix/.test(t2) && a.bins().some((b) => b.name === "Dairy Cow (Line C)") && !a.bins().some((b) => /#9/.test(b.name)), `three Saves still rename nothing (${t2}; ${a.bins().map((b) => b.name)})`);
  const t3 = await L.editBin(a, "Dairy Cow (Line C)", { name: "Dairy Cow Tubs (Line C)" });
  check(/Renamed From Dairy Cow \(Line C\)/.test(t3), `a rename that keeps Line C goes at once (${t3})`);
  const t4 = await L.editBin(a, "Dairy Cow Tubs (Line C)", { name: "Colony X" });
  const t4b = /Another Line/.test(t4) ? await (async () => { await L.open(a, "Dairy Cow Tubs (Line C)"); a.$("#editbtn").click(); await tick(100); a.put("#ed_name", "Colony X"); await a.click("#edsave", 300); await a.click("#edsave", 300); const t = a.toast(); await L.closeAll(a); return t; })() : t4;
  check(a.bins().some((b) => b.name === "Colony X") && !/Lines Never Mix/.test(t4 + t4b), `a plain name with no line (Colony X) is still allowed (${t4} / ${t4b})`);
  // splits: Into the other line's bin, and a new bin named for it
  await L.addColony(a, { name: "Dairy Cow (Line D)", count: 30 });
  const c = a.card(), bin = (n) => c._model().bins.find((b) => b.summary === n);
  check(!!c._lineCheck("Dairy Cow (Line D)", "Dairy Cow (Line A)").block, "the line check refuses Line D into Line A");
  const before = a.bins().find((b) => b.name === "Dairy Cow (Line A)").d.count;
  const r = await c._split(bin("Dairy Cow (Line D)"), 5, "Dairy Cow (Line A)", "", "", ""); await tick(200);
  check(!r && a.bins().find((b) => b.name === "Dairy Cow (Line A)").d.count === before, `a split Into the Line A bin is refused (${a.toast()})`);
  await c._split(bin("Dairy Cow (Line D)"), 5, "\u0001new", "Dairy Cow (Line A) #2", "", ""); await tick(300);
  check(!a.bins().some((b) => b.name === "Dairy Cow (Line A) #2"), `a new bin named for Line A is refused too (${a.toast()})`);
  check(!a.errs.length, `no script errors (${a.errs.slice(0, 2).join(" | ")})`);
  done("test6760");
})().catch((e) => { console.error(e); process.exit(1); });
