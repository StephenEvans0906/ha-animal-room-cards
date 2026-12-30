// test5974 (Leaflitter seller sim D4/D10, Stephen Dec 30 2026, Pro): a sale's 📦 Shipped row takes Shipping Charged and
// Postage Paid; Money counts the charge in In (it is part of Total Received) and the postage in Spent, and says both; the
// net is the profit. A heat pack shipped takes one off the Heat Packs supply (one Undo puts it back). The Sale form starts
// with the last platform, carrier and pack. Free: the boxes are a prompt that opens the Pro sheet.
const { app, tick, check, done } = require("./d9leaf.js");
const SEED = { tanks: [{ summary: "Calico", d: { id: "c1", added: "2026-12-01", count: 200 } }], supplies: [{ summary: "Heat Packs", d: { id: "h1", qty: 10, unit: "" } }] };
(async () => {
  const a = await app({ freeColonies: 99 });
  const C = a.card, s = C._state, W = a.w, M = W.ARC.MONEY;
  await a.seed(SEED);
  const openSale = async () => { Object.assign(s, { modal: "sale", saleType: "Sold", saleFor: "", saleCat: null, salePre: null, saleShip: null }); C._render(); await tick(60); };
  const sold = () => a.logs().map((x) => x.d).filter((d) => d.event === "Sold");
  await openSale();
  check(a.$("#sh_in") && a.$("#sh_post") && !a.$("#sh_pro"), "Pro: Shipping Charged and Postage Paid boxes in the Shipped row");
  a.type("#sfor", "Calico"); a.type("#sqty", "20"); a.type("#sprice", "50"); a.type("#splatform", "Facebook");
  a.$("#sship").open = true; a.type("#sh_pack", "heat"); a.type("#sh_car", "USPS"); a.type("#sh_in", "60"); await a.click("#ssave", 300);
  check(/Shipping Charged Can't Be More Than Total Received \(\$50(\.00)?\)/.test(a.toast()) && !sold().length, `a charge over the total is refused (${a.toast()})`);
  a.type("#sh_in", "9.5"); a.type("#sh_post", "8.95"); await a.click("#ssave", 500);
  const e = sold()[0];
  check(e && e.ship && e.ship.charged === 9.5 && e.ship.postage === 8.95 && e.ship.pack === "heat" && e.ship.carrier === "USPS", `saved on the sale (${JSON.stringify(e && e.ship)})`);
  check(/\$9\.50 Shipping Charged · \$8\.95 Postage/.test(a.toast()) && /Heat Packs Now 9/.test(a.toast()), `the toast says so and the heat pack came off (${a.toast()})`);
  const hp = () => +JSON.parse(a.lists().supplies.find((x) => x.summary === "Heat Packs").description).qty;
  check(hp() === 9, `Heat Packs 10 → 9 (${hp()})`);
  // Money: In has the charge (inside the $50), Spent the postage, Net the profit
  const m = C._model().money, row = m.sales[0], T = M.totals(m.sales, m.spends, { k: "month", a: "2026-12" });
  check(row.shipIn === 9.5 && row.postage === 8.95 && T.in === 50 && T.spent === 8.95 && T.net === 41.05 && T.shipIn === 9.5 && T.postage === 8.95, `Money: In 50, Spent 8.95, Net 41.05 (${JSON.stringify([T.in, T.spent, T.net, T.shipIn, T.postage])})`);
  Object.assign(s, { modal: "money" }); C._render(); await tick(80);
  const mt = a.$("#ov").textContent.replace(/\s+/g, " ");
  check(/incl\. \$9\.50 Shipping/.test(mt) && /incl\. \$8\.95 Postage/.test(mt), `the Money summary names both: ${(mt.match(/In.{0,160}Net/) || [""])[0]}`);
  const bm = W.ARC.ISOCHARTS.breeder(m, "all").rows.find((r) => r.key === "Calico");
  check(bm && bm.postage === 8.95 && bm.profit === 41.05, `Breeder Money: postage in Out, profit 41.05 (${bm && [bm.postage, bm.profit]})`);
  const csv = C._exportData("money").text.split("\r\n");
  check(/Shipping Charged,Postage Paid,Carrier,Tracking$/.test(csv[0].replace(/^\uFEFF/, "")) && /,9\.5,8\.95,USPS,$/.test(csv.find((l) => /,Sale,/.test(l)) || ""), `CSV columns: ${csv.find((l) => /,Sale,/.test(l))}`);
  // the next sale starts with the last platform, carrier and pack
  await a.closeAll(); await openSale();
  check(a.$("#splatform").value === "Facebook" && a.$("#sh_car").value === "USPS" && a.$("#sh_pack").value === "heat" && !a.$("#sship").open, `remembered: ${a.$("#splatform").value} / ${a.$("#sh_car").value} / ${a.$("#sh_pack").value}`);
  // a second heat-pack sale, then its Undo puts the pack back
  a.type("#sfor", "Calico"); a.type("#sqty", "10"); a.type("#sprice", "30"); a.$("#sship").open = true; await a.click("#ssave", 500);
  check(hp() === 8 && /✅ Logged/.test(a.toast()), `another heat pack off (${hp()})`);
  W.document.getElementById("toastact").click(); await tick(400);
  check(hp() === 9 && sold().length === 1, `Undo: the sale goes and the heat pack is back (${hp()}, ${sold().length})`);
  // Free: a prompt that opens the Pro sheet
  const f = await app({ freeColonies: 99, previewFree: true }); await f.seed(SEED);
  Object.assign(f.card._state, { modal: "sale", saleType: "Sold" }); f.card._render(); await tick(60);
  check(f.$("#sh_pro") && !f.$("#sh_in") && /⭐ Shipping Charged And Postage Paid \(Pro\)/.test(f.$("#sh_pro").textContent), "free: the boxes are a Pro prompt");
  await f.click("#sh_pro", 120);
  const sb = f.w.document.getElementById("sheetbody");
  check(!f.w.document.getElementById("appsheet").classList.contains("hidden") && /Shipping Charged And Postage Paid Are In Leaflitter Pro/.test(sb.textContent), "free: it opens the Pro sheet, saying why");
  done("test5974");
})().catch((e) => { console.error(e); process.exit(1); });
