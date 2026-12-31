// E5 finding (CONFUSING): a paid claim's 📦 Log Sale fills Total Received with the claim's price (2 × $30 = $60) and opens the
// Shipped row; typing Shipping Charged $10 there leaves Total Received at $60, and the form says "Shipping Charged is part of
// Total Received", so Money books $60 In of which $10 is shipping: the starters' $60 reads as $50.
const L = require("./lib.js"); const { tick } = L;
(async () => {
  const a = await L.boot({ now: "2027-01-05T19:00:00" });
  await L.addColony(a, { name: "Zebra", count: 80 });
  console.log("claim:", await L.addClaim(a, { line: "Zebra", who: "Alex", n: 2, price: 30, state: "paid" }));
  const c = L.claims(a)[0];
  await L.claimsSheet(a, null); a.$(`[data-clsale="${c.id}"]`).click(); await tick(150);
  console.log("Sale form from the claim: Total Received =", a.$("#sprice").value, "· How Many =", a.$("#sqty").value, "· Shipped row open:", a.$("#sship").open);
  console.log("hint:", (a.$("#sship").textContent.match(/Shipping Charged is part[^.]*\./) || [""])[0]);
  a.put("#sh_in", "10"); a.put("#sh_post", "8.50"); await tick(40);
  console.log("after typing Shipping Charged 10: Total Received =", a.$("#sprice").value);
  await a.click("#ssave", 400); console.log("saved:", a.toast());
  const mo = a.card()._model().money, T = a.w.ARC.MONEY.totals(mo.sales, mo.spends, { k: "all", a: "" });
  console.log(`Money: In $${T.in} (of it Shipping Charged $${T.shipIn}) · Spent $${T.spent} (postage $${T.postage}) · Net $${T.net}`);
  console.log(T.in === 60 && T.shipIn === 10 ? "BAD  the buyer paid $60 for the starters + $10 shipping = $70, but Money says $60 In incl. $10 shipping" : "ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
