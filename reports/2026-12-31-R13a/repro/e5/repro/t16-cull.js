// Colony Tools › Cull Or Sell Out: sell out a whole bin in one step (the listing's "Cull or sell out a bin in one step"),
// cull some, and check the counts, Money and the archive. Run: REPO=<checkout> node t16-cull.js
const L = require("./lib.js"); const { tick } = L;
const tool = async (a, o) => {
  await L.closeAll(a); await a.tab("colonies"); a.$('[data-isotool="tools"]').click(); await tick(100); a.$('[data-isotool="cull"]').click(); await tick(120);
  a.put("#cu_bin", o.bin); await tick(80); if (o.why) { a.$(`[data-cuwhy="${o.why}"]`).click(); await tick(80); }
  if (o.all) { a.$("#cu_all").click(); await tick(80); } else a.put("#cu_qty", String(o.qty));
  if (o.price && a.$("#cu_price")) a.put("#cu_price", String(o.price)); if (o.who && a.$("#cu_who")) a.put("#cu_who", o.who);
  const arch = a.$("#cu_arch"); const archOn = arch ? arch.checked : null;
  await a.click("#cu_go", 600); const t = a.toast(); await L.closeAll(a); return { t, archOn };
};
(async () => {
  const a = await L.boot({ now: "2027-01-05T19:00:00" });
  await L.addColony(a, { name: "Dairy Cow", count: 40 }); await L.addColony(a, { name: "Zebra", count: 25 });
  console.log("cull 5 of Dairy Cow:", JSON.stringify(await tool(a, { bin: "Dairy Cow", why: "Culled", qty: 5 })));
  console.log("sell out Zebra (All):", JSON.stringify(await tool(a, { bin: "Zebra", all: true, price: 90, who: "Expo" })));
  const mo = a.card()._model().money, T = a.w.ARC.MONEY.totals(mo.sales, mo.spends, { k: "all", a: "" });
  console.log("counts:", a.bins().map((b) => `${b.name}=${b.d.count}${b.d.archived ? " (archived)" : ""}`).join(", "), `· Money In $${T.in} from ${T.nSales} sale`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
