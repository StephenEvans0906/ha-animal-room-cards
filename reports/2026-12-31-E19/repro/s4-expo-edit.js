// E19 part 4: an expo day in Leaflitter (Pro), and Edit Entry on a shipped sale.
// - 12 cash sales in one day after one online sale: the Platform box, taps per sale, and what Money shows for the day
// - a mixed lot (one buyer, two lines, one price), a trade with a value, a table fee
// - Edit Entry lowering a shipped sale's Total below its Shipping Charged
// REPO=<checkout> node repro/s4-expo-edit.js   (out: out/s4-expo-edit.txt)
const L = require("./lib.js"); const { tick } = L;
const lines = []; const log = (...a) => { const t = a.join(" "); lines.push(t); console.log(t); };
let bad = 0; const chk = (ok, msg) => { if (!ok) bad++; log(`${ok ? "ok  " : "BAD "} ${msg}`); };
(async () => {
  const a = await L.boot({ now: "2027-01-09T17:00:00" });
  for (const [name, count] of [["Dairy Cow", 300], ["Zebra", 200], ["Rubber Ducky", 150]]) await L.addColony(a, { name, count });
  // the week before: one eBay sale
  await L.saleWithShip(a, { bin: "Rubber Ducky", qty: 5, price: 80, buyer: "Online Olly", platform: "eBay", fee: 10.4 });
  // expo day: count every tap and box per sale
  let taps = 0, boxes = 0, platSeen = [];
  for (let i = 1; i <= 12; i++) {
    await L.money(a); taps++; // Money tab (already there after the first)
    L.find(a, "button", /^\s*Sale Or Trade\s*$/).click(); await tick(100); taps++;
    platSeen.push(a.$("#splatform") ? a.$("#splatform").value : "");
    a.put("#sfor", i % 2 ? "Dairy Cow" : "Zebra"); await tick(60); boxes++;
    a.put("#sqty", "10"); a.put("#sprice", i % 2 ? "25" : "30"); boxes += 2;
    await a.click("#ssave", 300); taps++; if (a.$("#ssave") && a.$("#ov")) { await a.click("#ssave", 300); taps++; }
    await L.closeAll(a);
  }
  log(`12 cash sales: ${taps} taps and ${boxes} boxes (${(taps / 12).toFixed(1)} taps + ${(boxes / 12).toFixed(1)} boxes a sale); the form closes after each Save (no Save And Add Another)`);
  log("the Platform box when each expo sale opened:", JSON.stringify(platSeen));
  const exSales = a.card()._model().money.sales.filter((e) => e.date === "2027-01-09");
  const plats = exSales.map((e) => e.platform || "");
  chk(plats.every((p) => p === ""), `expo cash sales are saved with no platform (saved: ${JSON.stringify([...new Set(plats)])} on ${plats.filter(Boolean).length} of ${plats.length})`);
  // clearing the Platform box once: is the next sale's box empty?
  await L.money(a); L.find(a, "button", /^\s*Sale Or Trade\s*$/).click(); await tick(100); a.put("#sfor", "Zebra"); await tick(50); a.put("#sqty", "10"); a.put("#sprice", "30"); a.put("#splatform", ""); await a.click("#ssave", 300); await L.closeAll(a);
  await L.money(a); L.find(a, "button", /^\s*Sale Or Trade\s*$/).click(); await tick(100); log("after clearing Platform on one sale, the next sale's Platform box:", JSON.stringify(a.$("#splatform").value)); await L.closeAll(a);
  // the day's money: In / Spent from Money's own totals for the day
  const M = a.w.ARC.MONEY, mo = a.card()._model().money;
  const T = M.totals(mo.sales, mo.spends, { k: "month", a: "2027-01" });
  log(`January so far: In ${T.in} · Spent ${T.spent} · ${T.nSales} sales · Sold ${T.items} · Avg ${T.avg}`);
  log("Money periods offered:", JSON.stringify(Object.keys(M).filter((k) => /preset|per/i.test(k))), "· a day can't be picked (quick periods: This Month, Last Month, This Year, Last Year, All Time)");
  // mixed lot: one buyer takes 10 Dairy Cow + 10 Zebra for $50: one form has one Bin
  await L.money(a); L.find(a, "button", /^\s*Sale Or Trade\s*$/).click(); await tick(100);
  log("Sale form boxes:", [...a.sr().querySelectorAll("#ov input, #ov select, #ov textarea")].map((e) => e.id).filter(Boolean).join(" "));
  log("Bin box is a single", a.$("#sfor").tagName, a.$("#sfor").multiple ? "(multiple)" : "(one bin)");
  await L.closeAll(a);
  // trade with a value: Traded, Total $30
  await L.money(a); L.find(a, "button", /^\s*Sale Or Trade\s*$/).click(); await tick(100); a.put("#stype", "Traded"); await tick(80);
  const prBox = a.$("#sprice"); log("Traded: Total box shown:", !!prBox && !prBox.closest(".hidden"), prBox ? `label "${(prBox.closest("label") || {}).textContent || ""}"`.replace(/\s+/g, " ").slice(0, 60) : "");
  a.put("#sfor", "Zebra"); await tick(60); a.put("#sqty", "10"); if (prBox) a.put("#sprice", "30"); a.put("#sbuyer", "Trader Tess");
  await a.click("#ssave", 300); if (a.$("#ssave") && a.$("#ov")) await a.click("#ssave", 300); log("trade saved:", a.toast().slice(0, 140)); await L.closeAll(a);
  const tr = a.card()._model().money.sales.find((e) => e.isTrade); log("the trade in Money:", tr ? `price ${tr.price} · counts In: ${M.totals([tr], [], { k: "all", a: "" }).in}` : "(none)");
  // table fee: a purchase; which category?
  await L.money(a); L.find(a, "button", /^\s*Purchase\s*$/).click(); await tick(100); log("Purchase categories:", [...a.$("#bcat").options].map((o) => o.textContent.trim()).join(", ")); await L.closeAll(a);
  // ---- Edit Entry on a shipped sale: lower the Total below Shipping Charged ----
  log("\n== Edit Entry on a shipped sale ==");
  await L.saleWithShip(a, { bin: "Dairy Cow", qty: 10, price: 40, buyer: "Ship Sam", ship: { carrier: "USPS", charged: 12, postage: 9 } });
  const it = a.logs().find((x) => x.d.buyer === "Ship Sam");
  await L.open(a, "Dairy Cow"); const eb = a.$$("button").find((x) => /Ship Sam/.test(x.getAttribute("aria-label") || "") && x.dataset.editlog); eb.click(); await tick(100); // (the colony page's Recent line: ✏️)
  const lp = a.$("#le_price"); log("Edit Entry opens:", !!lp, lp ? `price box ${lp.value}` : "", "· shipping boxes in Edit Entry:", [...a.sr().querySelectorAll("input,select")].some((e) => /ship|post|charged/i.test(e.id)));
  if (lp) { a.put("#le_price", "8"); await a.click("#lesave", 400); if (a.$("#lesave")) await a.click("#lesave", 400); log("saved:", a.toast().slice(0, 160)); }
  const e2 = a.card()._model().money.sales.find((e) => e.buyer === "Ship Sam");
  log(`after: Total ${e2.price} · Shipping Charged ${e2.shipIn} · Postage ${e2.postage} → the animals read as $${Math.round((e2.price - (e2.shipIn || 0)) * 100) / 100}`);
  chk(!(e2.shipIn > e2.price), "Edit Entry refuses a Total below the sale's Shipping Charged (the Sale form refuses it: \"Shipping Charged Can't Be More Than Total Received\")");
  log("errors:", JSON.stringify(a.errs));
  log(bad ? `${bad} BAD` : "all ok");
  require("fs").writeFileSync(require("path").join(__dirname, "../out/s4-expo-edit.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
