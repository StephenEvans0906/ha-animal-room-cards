// E19: Edit Entry lowers a sale's Total below its DOA refund (the DOA form refuses "The Refund Can't Be More Than The Sale").
// REPO=<checkout> node repro/s4b-edit-refund.js   (out: out/s4b-edit-refund.txt)
const L = require("./lib.js"); const { tick } = L;
(async () => {
  const a = await L.boot({ now: "2027-01-10T19:00:00" }); const out = [];
  await L.addColony(a, { name: "Zebra", count: 100 });
  await L.saleForm(a, { bin: "Zebra", qty: 10, price: 40, buyer: "Ann" });
  const s = a.logs().find((x) => x.d.event === "Sold"); out.push("DOA: " + await L.doa(a, s.uid, { dead: 10, refund: 40 }));
  await L.open(a, "Zebra"); const eb = a.$$("button").find((x) => x.dataset.editlog && /Ann/.test(x.getAttribute("aria-label") || "")); eb.click(); await tick(100);
  a.put("#le_price", "15"); await a.click("#lesave", 400); if (a.$("#lesave")) await a.click("#lesave", 400); out.push("Edit Entry Total 40 → 15: " + a.toast());
  const mo = a.card()._model().money, T = a.w.ARC.MONEY.totals(mo.sales, mo.spends, { k: "all", a: "" });
  out.push(`Money: In ${T.in} · Spent ${T.spent} (refund ${mo.spends.find((e) => e.refund).price}) · Net ${T.net}`);
  out.push(mo.spends.find((e) => e.refund).price > mo.sales[0].price ? "BAD  the refund ($40) is now more than the sale ($15); the DOA form would refuse this" : "ok");
  console.log(out.join("\n")); require("fs").writeFileSync(require("path").join(__dirname, "../out/s4b-edit-refund.txt"), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
