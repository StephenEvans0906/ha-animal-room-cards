// test5970 (Leaflitter seller sim, Dec 30 2026): a trade's Total Received is never filled in from the bin's list price (a
// cashless trade isn't income), and a sale of animals with no bin picked is never saved as General without asking: What
// that names one bin picks it (Save again logs it and lowers the count); otherwise the keeper is asked which bin, and a
// second Save keeps General, which Money's Need A Look then flags ("Missing: Bin").
const { boot, tick, check, done } = require("./iso-boot");
(async () => {
  const a = await boot();
  const C = a.card, s = C._state;
  await C._script("isopod_add", { species: "Calico", count: "80" }); await tick(60);
  await C._script("isopod_add", { species: "Rubber Ducky", count: "60" }); await tick(60);
  const it = a.lists().tanks.find((x) => x.summary === "Calico");
  await C._hass.callService("todo", "update_item", { entity_id: "todo.isopods", item: it.uid, description: JSON.stringify({ ...JSON.parse(it.description), sell: { size: 10, price: 35 } }) });
  const openSale = async () => { Object.assign(s, { modal: "sale", saleType: "Sold", saleFor: "", saleCat: null, salePre: null }); C._render(); await tick(60); };
  const ev = () => a.lists().log.map((x) => JSON.parse(x.description)).filter((d) => d.event === "Sold" || d.event === "Traded");
  const count = (n) => +a.bins().find((b) => b.name === n).d.count;
  // a trade: picking the bin fills How Many, never Total Received
  await openSale(); a.type("#stype", "Traded"); await tick(60);
  a.type("#sfor", "Calico"); await tick(40);
  check(a.$("#sqty").value === "10" && a.$("#sprice").value === "", `a trade: How Many 10, Total Received blank (${a.$("#sqty").value} / "${a.$("#sprice").value}")`);
  // a sale still gets the list price
  await openSale(); a.type("#sfor", "Calico"); await tick(40);
  check(a.$("#sprice").value === "35", `a sale: the list price (${a.$("#sprice").value})`);
  // no bin, What names one: the bin is picked and nothing is saved yet
  await openSale(); a.type("#swhat", "calico vulgare"); a.type("#sqty", "10"); a.type("#sprice", "30"); await a.click("#ssave", 200);
  check(!ev().length && a.$("#sfor").value === "Calico" && /Bin Picked From What: Tap Save again to sell these from Calico/.test(a.toast()), `What picks Calico (${a.toast()})`);
  await a.click("#ssave", 400);
  check(ev().length === 1 && ev()[0].species === "Calico" && count("Calico") === 70, `Save again logs it from Calico: count 70 (${JSON.stringify(ev())} ${count("Calico")})`);
  // no bin, What names none: asked once, a second Save keeps General, and Need A Look flags it
  await openSale(); a.type("#swhat", "Starter Mix"); a.type("#sqty", "5"); a.type("#sprice", "20"); await a.click("#ssave", 200);
  check(ev().length === 1 && /Which Bin\? Pick the bin they came from/.test(a.toast()), `asked which bin (${a.toast()})`);
  await a.click("#ssave", 400);
  const g = ev().find((d) => d.what === "Starter Mix");
  check(g && !g.species, `a second Save keeps General (${JSON.stringify(g)})`);
  const M = a.w.ARC.MONEY, row = C._model().money.sales.find((e) => e.what === "Starter Mix");
  check(row && M.needs(row, true).includes("Bin") && M.needsText(M.needs(row, true)) === "Missing: Bin", `Need A Look: Missing: Bin (${row && M.needs(row, true)})`);
  const cal = C._model().money.sales.find((e) => e.species === "Calico" || e.entity === "Calico");
  check(cal && !M.needs(cal, true).length, "a sale from a bin needs no look");
  // a sale of Other (not animals) with no bin is saved at once
  await openSale(); a.type("#swhat", "Cork Bark"); a.type("#sprice", "8"); a.type("#scat", "Other"); await a.click("#ssave", 400);
  check(ev().some((d) => d.what === "Cork Bark"), `Other with no bin saves at once (${a.toast()})`);
  done("test5970");
})().catch((e) => { console.error(e); process.exit(1); });
