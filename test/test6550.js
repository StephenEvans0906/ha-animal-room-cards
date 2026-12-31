// test6550 (Duet campaign 4, E5 #1 release blocker and #3): lines are by morph. Two morphs that share one guide entry
// ("Orange Dairy Cow" linked to the guide's Dairy Cow, or two imports linked to Porcellio laevis) are never one line: the
// Split › Into list leaves the other out, a split is refused, IsopodLogic.sameLine (script.isopod_log's Split In check)
// says different, and IsoApp.lineIssues flags a split that went between them. "Dairy Cows" and "Dairy Cow #2" are still
// Dairy Cow. A colony linked in the guide to a morph its name doesn't spell (Zebra → Chocolate Zebra) splits into a new bin
// with the name left blank.
const L = require("./e5leaf.js"), { tick } = L;
const B = require("./iso-boot.js"), { check, done } = B;
(async () => {
  const a = await L.boot({ now: "2027-01-05T19:00:00" });
  await L.addColony(a, { name: "Dairy Cow", count: 40 });
  // the guide's only chip for Orange Dairy Cow is Dairy Cow: a beginner taps it
  await L.closeAll(a); await a.tab("colonies"); a.$("#addbtn").click(); await tick(100);
  a.put("#newname", "Orange Dairy Cow"); a.put("#newcount", "30"); await tick(200);
  const chip = [...a.$$("[data-gadd]")].find((b) => b.dataset.gadd !== "none");
  check(!!chip, "Add A Colony offers a guide chip for Orange Dairy Cow");
  chip.click(); await tick(150); await a.click("#addgo", 500); await L.closeAll(a);
  const g = (n) => a.bins().find((b) => b.name === n).d.guide;
  check(g("Orange Dairy Cow") && g("Orange Dairy Cow") === g("Dairy Cow"), `both colonies are linked to one guide entry (${g("Orange Dairy Cow")})`);
  await L.open(a, "Dairy Cow"); a.put("#ev", "Split"); await tick(80);
  const into = [...a.$("#fsplit").options].map((x) => x.value).filter((v) => !/^\u0001/.test(v));
  check(!into.includes("Orange Dairy Cow"), `Dairy Cow's Split › Into leaves Orange Dairy Cow out (${into.join(", ") || "New Bin only"})`);
  const lc = a.card()._lineCheck("Dairy Cow", "Orange Dairy Cow");
  check(lc.block && /different morphs/.test(lc.why), `the line check refuses it, saying why (${lc.why})`);
  check(!!a.card()._lineCheck("Orange Dairy Cow", "Dairy Cow").block, "and back");
  const LG = a.w.IsopodLogic, k = (n) => LG.binKey(n, a.bins().find((x) => x.name === n).d);
  check(LG.sameLine(k("Dairy Cow"), k("Orange Dairy Cow")) === false, "IsopodLogic.sameLine: Dairy Cow and Orange Dairy Cow are different lines");
  // what still is one line: a plural, a "#n", plain words, the guide's own words
  const dc = a.bins().find((x) => x.name === "Dairy Cow").d;
  check(LG.sameLine(LG.binKey("Dairy Cow", dc), LG.binKey("Dairy Cows #2", dc)), "Dairy Cows #2 (same guide) is still Dairy Cow");
  check(LG.sameLine(LG.binKey("Dairy Cow", dc), LG.binKey("Dairy Cow Breeders", dc)), "Dairy Cow Breeders (plain words) is still Dairy Cow");
  check(LG.morphDiff(LG.spWords("High White Dairy Cow"), LG.spWords("Dairy Cow")).join(",") === "high,white", "morphDiff names the words that make a morph");
  // the import: two morphs linked to Porcellio laevis by the Species column
  const csv = "Name,Species,Count\nHigh White Dairy Cow,Porcellio laevis,40\nLava Dairy Cow,Porcellio laevis,40\n";
  await a.w.IsoApp.importBytes("m.csv", new TextEncoder().encode(csv)); await tick(150); a.w.document.getElementById("imgo").click(); await tick(1000);
  check(g("High White Dairy Cow") && g("High White Dairy Cow") === g("Lava Dairy Cow"), `the import linked both to one entry (${g("Lava Dairy Cow")})`);
  const t = await L.logEv(a, "High White Dairy Cow", "Split", { qty: 5, into: "Lava Dairy Cow" });
  check(!/Into Lava Dairy Cow/.test(t) && +a.bins().find((b) => b.name === "Lava Dairy Cow").d.count === 40, `a split into the other morph never goes (${t})`);
  // a split that went between them in an older build (a restore or a sync): lineIssues flags it
  const mk = (sp, ev, pair) => ({ uid: `x-${ev}`, summary: `${ev} ${sp}`, status: "needs_action", description: JSON.stringify({ type: "event", id: `e-${ev}`, date: "2027-01-04", species: sp, event: ev, qty: 5, pair }) });
  const bins = a.lists().tanks, issues = a.w.IsoApp.lineIssues(bins, [mk("Dairy Cow", "Split", "p1"), mk("Orange Dairy Cow", "Split In", "p1")]);
  check(issues.some((x) => x.kind === "split" && x.bin === "Orange Dairy Cow"), `IsoApp.lineIssues flags the older split (${JSON.stringify(issues)})`);
  const ok = a.w.IsoApp.lineIssues(bins, [mk("Dairy Cow", "Split", "p2"), { ...mk("Dairy Cow", "Split In", "p2"), description: JSON.stringify({ type: "event", id: "e-in2", date: "2027-01-04", species: "Dairy Cow #9", event: "Split In", qty: 5, pair: "p2" }) }]);
  check(!ok.some((x) => x.kind === "split"), "a split into Dairy Cow #9 is not flagged");
  // E5 #3: Zebra linked to Chocolate Zebra, Split › ➕ New Bin with the name blank
  await L.addColony(a, { name: "Zebra", count: 40 });
  const zb = a.lists().tanks.find((x) => x.summary === "Zebra"), zd = JSON.parse(zb.description);
  await a.w.IsoApp.store.applyOps([{ op: "update", list: "tanks", uid: zb.uid, description: JSON.stringify({ ...zd, guide: "maculatum-chocolate" }) }]); a.w.IsoApp.local.notify(); await tick(150);
  check(a.bins().find((b) => b.name === "Zebra").d.guide === "maculatum-chocolate", "Zebra is linked to Chocolate Zebra");
  const ts = await L.logEv(a, "Zebra", "Split", { qty: 5 });
  check(/Split 5 From Zebra Into Zebra #2 \(New Bin\)/.test(ts), `Split › ➕ New Bin, name blank, goes (${ts})`);
  check(/Lines Stay Separate/.test(a.card()._splitNameCheck(a.card()._model().bins.find((b) => b.summary === "Zebra"), "Dairy Cow")), "a new bin named another species is still refused");
  check(!a.errs.length, `no script errors (${a.errs.slice(0, 2).join(" | ")})`);
  done("test6550");
})().catch((e) => { console.error(e); process.exit(1); });
