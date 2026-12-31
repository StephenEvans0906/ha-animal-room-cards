// E5 finding (CONFUSING): Undo Last Import, days later, takes away every entry logged on the imported colonies, sales and
// their money included, and its sheet says only "with N log entries on them (what you logged since included)". A split from
// one of your own colonies into an imported one leaves your colony's half (its count already lower) pointing at a bin that
// is gone. Run: REPO=<checkout> node f6-undo-import.js
const L = require("./lib.js"); const { tick } = L;
(async () => {
  const ls = (a) => { const o = {}; for (let i = 0; i < a.w.localStorage.length; i++) { const k = a.w.localStorage.key(i); o[k] = a.w.localStorage.getItem(k); } return o; };
  let a = await L.boot({ now: "2027-01-04T19:00:00" });
  await L.addColony(a, { name: "Dairy Cow", count: 60 });
  const csv = "Name,Species,Count,Line,Generation,From\nDairy Cow Line K,Porcellio laevis,40,K,F2,Kim\nRubber Ducky A,Cubaris sp.,30,A,F1,Bugs4U\nZebra B,Armadillidium maculatum,50,B,F3,Pod Palace\n";
  await a.w.IsoApp.importBytes("mine.csv", new TextEncoder().encode(csv)); await tick(150); a.w.document.getElementById("imgo").click(); await tick(1200);
  console.log("import:", a.toast());
  console.log("imported:", a.bins().filter((b) => b.name !== "Dairy Cow").map((b) => `${b.name} [line ${b.d.line}, gen ${b.d.gen}, from ${b.d.lineFrom}]`).join("; "));
  // a week of keeping: two sales from imported colonies
  a = await L.boot({ files: a.files, ls: ls(a), now: "2027-01-08T19:00:00" });
  console.log("sale 1:", (await L.saleForm(a, { bin: "Zebra B", qty: 10, price: 45, buyer: "Rae", platform: "Facebook" })).t);
  console.log("sale 2:", (await L.saleForm(a, { bin: "Rubber Ducky A", qty: 5, price: 60, buyer: "Lee" })).t);
  const M = a.w.ARC.MONEY, tot = () => { const mo = a.card()._model().money; return M.totals(mo.sales, mo.spends, { k: "all", a: "" }); };
  console.log(`Money before: In $${tot().in} from ${tot().nSales} sales`);
  a = await L.boot({ files: a.files, ls: ls(a), now: "2027-01-12T19:00:00" });
  await L.closeAll(a); await a.tab("more"); const row = a.$('[data-app="undoimport"]'); console.log("More row:", row && row.textContent.trim());
  row.click(); await tick(150); console.log("sheet:", a.sheet());
  a.w.document.getElementById("unimgo").click(); await tick(500); console.log("undo:", a.toast());
  console.log(`Money after: In $${tot().in} from ${tot().nSales} sales`);
  console.log(tot().nSales < 2 ? "BAD  two real sales ($105) left Money, and the sheet said nothing about sales or money" : "ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
