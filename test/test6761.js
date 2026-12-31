// test6761 (Stephen, Dec 31 2026; Duet E15 #1, release blocker): bins of one morph with everyday names are one line in
// Leaflitter. "Dairy Cow Main" and "Dairy Cow Backup", both on the guide's Dairy Cow: a split from one into the other saves,
// a rename to "Dairy Cow Shelf 2" goes at once, the line check passes "Tote", "Sale Stock", "Garage", "Big Tub", "Rack 3",
// and the Keep Lines Pure check finds nothing wrong with that split. A name that names another morph ("Orange Dairy Cow",
// on the same guide entry) is still another line, and so is another Line label (Line A vs Line C).
const L = require("./e5leaf.js"), { tick } = L;
const { check, done } = require("./iso-boot.js");
(async () => {
  const a = await L.boot({});
  const S = a.w.IsoScripts, st = a.w.IsoApp.store, LG = a.w.IsopodLogic;
  const g = { guide: "laevis-dairy-cow", care: { name: "Dairy Cow (Porcellio laevis)" } };
  for (const n of ["Dairy Cow Main", "Dairy Cow Backup", "Orange Dairy Cow"]) await S.runScript(st, "isopod_add", { species: n, count: "30", ...g });
  a.w.IsoApp.local.notify(); await tick(100);
  check(a.bins().every((b) => b.d.guide === "laevis-dairy-cow"), "setup: three bins on the guide's Dairy Cow");
  const c = a.card(), bin = (n) => c._model().bins.find((b) => b.summary === n);
  const r = await c._split(bin("Dairy Cow Main"), 5, "Dairy Cow Backup", "", "", ""); await tick(300);
  const cnt = (n) => String(a.bins().find((b) => b.name === n).d.count);
  check(cnt("Dairy Cow Main") === "25" && cnt("Dairy Cow Backup") === "35", `a split Main → Backup saves (${a.toast()}; ${cnt("Dairy Cow Main")} / ${cnt("Dairy Cow Backup")})`);
  const issues = a.w.IsoApp.lineIssues(st.lists.tanks, st.lists.log);
  check(!issues.length, `Keep Lines Pure finds nothing wrong (${JSON.stringify(issues)})`);
  for (const n of ["Dairy Cow Tote", "Dairy Cow Sale Stock", "Dairy Cow Garage", "Dairy Cow Big Tub", "Dairy Cow Rack 3", "Dairy Cow Overflow", "Dairy Cow Sterilite"])
    check(LG.sameLine(LG.binKey("Dairy Cow Main", g), LG.binKey(n, g)), `"${n}" is the same line as "Dairy Cow Main"`);
  check(!LG.sameLine(LG.binKey("Dairy Cow Main", g), LG.binKey("Orange Dairy Cow", g)), "\"Orange Dairy Cow\" on the same guide entry is another line");
  check(!LG.sameLine(LG.binKey("Dairy Cow (Line A)", g), LG.binKey("Dairy Cow (Line C)", g)), "Line A and Line C are two lines");
  check(!!c._lineCheck("Dairy Cow Main", "Orange Dairy Cow").block, "the line check refuses Main into Orange Dairy Cow");
  const t = await L.editBin(a, "Dairy Cow Backup", { name: "Dairy Cow Shelf 2" });
  check(/Renamed From Dairy Cow Backup/.test(t) && !/Another Line Or Morph/.test(t), `the rename to Dairy Cow Shelf 2 goes at once (${t})`);
  const t2 = await L.editBin(a, "Dairy Cow Shelf 2", { name: "Orange Dairy Cow Shelf 2" });
  check(/Another Line Or Morph/.test(t2), `a rename that names another morph still asks (${t2})`);
  check(!a.errs.length, `no script errors (${a.errs.slice(0, 2).join(" | ")})`);
  done("test6761");
})().catch((e) => { console.error(e); process.exit(1); });
