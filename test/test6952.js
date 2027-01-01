// test6952 (Duet E19 #2 #3 #4 #5 #8 #9, Leaflitter's selling side): a cleared Platform box stays cleared next sale and a
// trade never takes the last platform (the shared Sale form: Siphon too); Avg Each and Breeder Money's Avg leave out the
// Shipping Charged; Edit Entry refuses a Total under its Shipping Charged or its DOA refund; a DOA refund has a Refunded On
// day; Fees says "Platform or auction cut" beside Pro's Postage Paid; the Money tab's Spent tile counts a refund as a Refund.
const L = require("./e5leaf.js"), { tick } = L;
const { check, done } = require("./iso-boot.js");
(async () => {
  const a = await L.boot({ now: "2027-01-08T19:00:00" });
  const card = () => a.card(), mo = () => card()._model().money;
  await L.addColony(a, { name: "Rubber Ducky", count: 200 });
  // #2 the Platform box
  await L.saleForm(a, { bin: "Rubber Ducky", qty: 5, price: 20, platform: "eBay", date: "2027-01-02" });
  const openSale = async (type) => { await L.money(a); L.find(a, "button", /^\s*Sale Or Trade\s*$/).click(); await tick(120); if (type) { a.put("#stype", type); await tick(80); } return a.$("#splatform") ? a.$("#splatform").value : null; };
  check(await openSale() === "eBay", "the next sale opens with the last platform");
  await L.closeAll(a);
  check(await openSale("Traded") === "", "a trade doesn't take the last sale's platform");
  await L.closeAll(a);
  await openSale(); a.put("#splatform", ""); a.put("#sfor", "Rubber Ducky"); await tick(80); a.put("#sqty", "2"); a.put("#sprice", "10"); await a.click("#ssave", 400); if (a.$("#ssave") && a.$("#ov")) await a.click("#ssave", 400); await L.closeAll(a);
  check(mo().sales.some((e) => +e.price === 10 && !e.platform), "the sale with the box cleared is saved with no platform");
  check(await openSale() === "", "a cleared box stays cleared on the next sale");
  // #8 the Fees box beside Pro's Postage Paid
  check(a.$("#sfee") && a.$("#sfee").placeholder === "Platform or auction cut", `Fees says "Platform or auction cut" (${a.$("#sfee") && a.$("#sfee").placeholder})`);
  await L.closeAll(a);
  // #3 Avg Each leaves out the Shipping Charged: 5 for $75 with $12 shipping is $12.60 each
  await L.saleWithShip(a, { bin: "Rubber Ducky", qty: 5, price: 75, ship: { charged: 12 } });
  const sale = mo().sales.find((e) => +e.price === 75);
  check(sale && sale.shipIn === 12, "setup: a $75 sale with $12 Shipping Charged");
  const tot = a.w.ARC.MONEY.totals([sale], [], { k: "all" });
  check(Math.abs(tot.avg - 12.6) < 0.001, `Avg Each is $12.60, not $15 (${tot.avg})`);
  const bm = a.w.ARC.ISOCHARTS.breeder({ sales: [sale], spends: [] }, "all", card()._model().bins).rows[0];
  check(Math.abs(bm.avg - 12.6) < 0.001 && bm.in === 75, `Breeder Money's Avg is $12.60 and In still $75 (${bm.avg}, ${bm.in})`);
  // #4 Edit Entry: a Total under the Shipping Charged is refused
  const uid = sale.item.uid;
  const editTotal = async (u, v) => { await L.open(a, "Rubber Ducky"); const eb = a.$(`[data-editlog="${u}"]`); if (!eb) return "no ✏️ on the Recent row"; eb.click(); await tick(120); a.put("#le_price", String(v)); await a.click("#lesave", 300); return a.toast(); };
  const t1 = await editTotal(uid, 8);
  check(/Shipping Charged Can't Be More Than Total Received/.test(t1) && +mo().sales.find((e) => e.item.uid === uid).price === 75, `Total 8 under $12 shipping is refused (${t1})`);
  await L.closeAll(a);
  // #5 the DOA form's Refunded On day, and #4 its refund against Edit Entry
  await L.saleForm(a, { bin: "Rubber Ducky", qty: 10, price: 40, date: "2026-12-15" });
  const s40 = mo().sales.find((e) => +e.price === 40);
  await L.closeAll(a); a.w.ARC.ISOSELL.go(card(), "saled", { isoSaleUid: s40.item.uid }); await tick(120);
  a.$('[data-isosaleform="doa"]').click(); await tick(120);
  check(a.$("#sd_ddate") && a.$("#sd_ddate").value === "2027-01-08", `the DOA form has Refunded On, today at first (${a.$("#sd_ddate") && a.$("#sd_ddate").value})`);
  a.put("#sd_dead", "10"); a.put("#sd_ref", "40"); a.put("#sd_ddate", "2026-12-30"); await a.click("#sd_doago", 300); const td = a.toast(); await L.closeAll(a);
  const ref = mo().spends.find((e) => e.refund);
  check(ref && ref.date === "2026-12-30", `the refund is dated Dec 30, in 2026 (${ref && ref.date}; ${td})`);
  const t2 = await editTotal(s40.item.uid, 15);
  check(/The Refund Can't Be More Than The Sale/.test(t2), `Total 15 under its $40 refund is refused (${t2})`);
  await L.closeAll(a);
  // #9 the Money tab's Spent tile: a refund isn't a Purchase
  await L.buyForm(a, { what: "Tub", price: 7, cat: "Supplies", date: "2027-01-03" });
  await L.money(a); card()._state.isoMoneyYm = "2026-12"; card()._render(); await tick(100);
  const tiles = a.$$(".k-tile, .k-stat").map((x) => x.textContent.replace(/\s+/g, " ").trim()).join(" | ");
  check(/1 Refund/.test(tiles) && !/Purchase/.test(tiles), `December's Spent tile says 1 Refund, not a Purchase (${tiles})`);
  check(!a.errs.length, `no script errors (${a.errs.slice(0, 2).join(" | ")})`);
  done("test6952");
})().catch((e) => { console.error(e); process.exit(1); });
