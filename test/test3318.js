// R6 findings 39 and 41 (Leaflitter prices): Cull Or Sell Out's box says "Total Price $" with "= $x each" under it, as the
// Sale form does, and a $0 sale stays a Sold of $0 (Free), not a Traded "Gave Away"; a rebuilt log line shows a price as
// Money does ("$1,250.50", never "$1250.5") and a $0 sale says "$0". From Duet's d9L-more.js and r6L-recheck.js.
const { app, tick, check, done, filesOf, P } = require("./r6leaf.js");
const LISTS = { tanks: [{ summary: "Zebra", d: { id: "z1", added: "2026-12-01", count: 100 } }] };
(async () => {
  const a = await app({ files: filesOf(LISTS), freeColonies: 99 });
  const B = a.w.ARC.ISOBREED;
  const last = () => P(a.lists().log.slice().sort((x, y) => (P(y).sortKey || 0) - (P(x).sortKey || 0))[0] || {});
  const cull = async (qty, price) => { await a.closeAll(); await a.seed(LISTS); B.open(a.card, "cull"); await tick(120); a.put("cu_bin", "Zebra"); await tick(60); a.put("cu_qty", qty); if (price != null) a.put("cu_price", price); await tick(40); };
  await cull("10", "1.5");
  const lbl = a.doc("cu_price").closest("label").textContent;
  check(/^Total Price \$ \(Optional\)/.test(lbl), `the box says it's the total: ${lbl}`);
  check(a.doc("cu_each").textContent === "= $0.15 each", `"= $x each" under it: ${a.doc("cu_each").textContent}`);
  await a.click(a.doc("cu_go"), 300);
  check(last().event === "Sold" && last().price === 1.5 && last().qty === 10, `saved as the total: ${JSON.stringify(last())}`);
  await cull("10", "0"); await a.click(a.doc("cu_go"), 300);
  const e = last();
  check(e.event === "Sold" && e.price === 0 && /Sold 10 Zebra · \$0 \(Free\)/.test(a.toast()), `a $0 sale stays a Sold of $0 (Free): ${a.toast()} · ${JSON.stringify(e)}`);
  const m = a.card._model();
  check(m.money.sales.some((x) => x.price === 0) && !m.money.unpriced.length, "Money counts it as a $0 sale, not under Need A Look");
  // the rebuilt line
  const S = (d) => a.card._summaryFor({ type: "event", date: "2026-12-09", species: "Zebra", event: "Sold", qty: 10, ...d });
  check(/· \$1,250\.50$/.test(S({ price: "1,250.50" })) && /· \$25$/.test(S({ price: 25 })) && /· \$12\.50$/.test(S({ price: 12.5 })) && /· \$0$/.test(S({ price: 0 })) && /· 12\.99 each$/.test(S({ price: "12.99 each" })), `log lines: ${[S({ price: "1,250.50" }), S({ price: 0 })].join(" | ")}`);
  done("test3318");
})().catch((e) => { console.error(e); process.exit(1); });
