// test7000 (Stephen, Jan 1 2027, decision 1): Leaflitter Edit Bin, changing only the Line box (no rename). A typo fix
// ("Line C" → "Line A") is allowed when no other bin of that morph, active or archived, already carries Line A; it is
// refused with "Lines Never Mix" when it would join a line that exists (active, or archived). Another morph's Line A is
// no reason to refuse.
const L = require("./e5leaf.js"), { tick } = L;
const { check, done } = require("./iso-boot.js");
(async () => {
  const a = await L.boot({});
  const lineOf = (n) => { const b = a.bins().find((x) => x.name === n); return b && b.d.line; };
  await L.addColony(a, { name: "Dairy Cow", count: 40 });
  let t = await L.editBin(a, "Dairy Cow", { line: "Line C" });
  check(lineOf("Dairy Cow") === "Line C", `a first line label saves (${t})`);
  // a typo fix: no other Dairy Cow bin is Line A
  await L.addColony(a, { name: "Rubber Ducky", count: 30 });
  await L.editBin(a, "Rubber Ducky", { line: "Line A" });
  check(lineOf("Rubber Ducky") === "Line A", "another morph's bin is Line A");
  t = await L.editBin(a, "Dairy Cow", { line: "Line A" });
  check(lineOf("Dairy Cow") === "Line A" && !/Lines Never Mix/.test(t), `Line C → Line A is allowed as a typo fix (${t})`);
  // joining a line another Dairy Cow bin carries is refused
  await L.addColony(a, { name: "Dairy Cow Tubs", count: 20 });
  await L.editBin(a, "Dairy Cow Tubs", { line: "Line B" });
  t = await L.editBin(a, "Dairy Cow Tubs", { line: "Line A" });
  check(/^⚠️ Lines Never Mix: Dairy Cow Tubs Is Line B And Can't Join Line A/.test(t) && lineOf("Dairy Cow Tubs") === "Line B", `joining an active Line A is refused (${t})`);
  // an archived Dairy Cow bin still holds its line
  await L.open(a, "Dairy Cow"); const c = a.card(); const bin = c._model().bins.find((b) => b.summary === "Dairy Cow");
  await c._archiveBin(bin); await tick(700); await c._archiveBin(c._model().bins.find((b) => b.summary === "Dairy Cow")); await tick(300); await L.closeAll(a);
  check(a.bins().find((x) => x.name === "Dairy Cow").d.archived, "the Line A bin is archived");
  t = await L.editBin(a, "Dairy Cow Tubs", { line: "line a" });
  check(/Lines Never Mix/.test(t) && lineOf("Dairy Cow Tubs") === "Line B", `joining an archived bin's Line A is refused too (${t})`);
  t = await L.editBin(a, "Dairy Cow Tubs", { line: "Line D" });
  check(lineOf("Dairy Cow Tubs") === "Line D", `a label no bin carries is fine (${t})`);
  check(!a.errs.length, `no script errors (${a.errs.slice(0, 2).join(" | ")})`);
  done("test7000");
})().catch((e) => { console.error(e); process.exit(1); });
