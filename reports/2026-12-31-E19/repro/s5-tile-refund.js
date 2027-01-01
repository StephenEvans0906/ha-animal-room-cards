// E19 POLISH check: the Money tab's Spent tile counts a DOA refund as a Purchase ("2 Purchases" for 1 purchase + 1 refund).
// REPO=<checkout> node repro/s5-tile-refund.js   (out: out/s5-tile-refund.txt)
const L = require("./lib.js"); const { tick } = L;
(async () => {
  const a = await L.boot({ now: "2027-01-10T19:00:00" }); const out = [];
  await L.addColony(a, { name: "Zebra", count: 100 });
  await L.saleForm(a, { bin: "Zebra", qty: 10, price: 40, buyer: "Ann" });
  await L.buyForm(a, { cat: "Supplies", what: "Cork Bark", price: 12 });
  const s = a.logs().find((x) => x.d.event === "Sold"); out.push("DOA: " + await L.doa(a, s.uid, { dead: 2, refund: 8 }));
  await L.money(a);
  const st = a.$$(".k-stats.k-money .k-stat").map((x) => x.textContent.replace(/\s+/g, " ").trim()); out.push("tiles: " + st.join(" | "));
  out.push(/2 Purchases/.test(st[1]) ? "BAD  Spent tile says 2 Purchases: 1 purchase + 1 refund" : "ok");
  console.log(out.join("\n")); require("fs").writeFileSync(require("path").join(__dirname, "../out/s5-tile-refund.txt"), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
