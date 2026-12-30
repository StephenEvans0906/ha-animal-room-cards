// test5971 (Leaflitter seller sim D28, Dec 30 2026): a DOA refund is its own dated row (Refunds, the day it was reported),
// never folded into the sale's fees; Money, Breeder Money, the Sales Log and the Money CSV all say the same figure, and the
// CSV's money is to the cent (14.62, not 14.620000000000001).
const { app, tick, check, done } = require("./d9leaf.js");
const ev = (id, d) => ({ summary: `${d.event}`, d: { type: "event", id, sortKey: Date.parse(`${d.date}T12:00:00Z`), ...d } });
(async () => {
  const a = await app({ freeColonies: 99 });
  const C = a.card, W = a.w, M = W.ARC.MONEY;
  await a.seed({ tanks: [{ summary: "Milkback", d: { id: "b1", added: "2026-10-01", count: 200 } }], log: [
    ev("s1", { date: "2026-11-20", species: "Milkback", event: "Sold", qty: 20, price: 80, fee: 3.94, buyer: "Megan", cat: "Isopods", doa: { date: "2026-12-10", n: 3, refund: 10.68 } }),
    ev("s2", { date: "2026-12-02", species: "Milkback", event: "Sold", qty: 10, price: 40, fee: 0.1, cat: "Isopods" }),
    ev("s3", { date: "2026-12-03", species: "Milkback", event: "Sold", qty: 10, price: 40, fee: 0.2, cat: "Isopods" }),
  ] });
  const m = C._model().money, s1 = m.sales.find((e) => e.buyer === "Megan"), rf = m.spends.filter((e) => e.refund);
  check(s1 && s1.fee === 3.94, `the sale keeps its own fee (${s1 && s1.fee})`);
  check(rf.length === 1 && rf[0].date === "2026-12-10" && rf[0].price === 10.68 && rf[0].cat === "Refunds" && rf[0].entity === "Milkback" && /^Refund: /.test(rf[0].what), `one refund row on Dec 10 (${JSON.stringify(rf.map((e) => [e.date, e.price, e.cat, e.what]))})`);
  const nov = M.totals(m.sales, m.spends, { k: "month", a: "2026-11" }), dec = M.totals(m.sales, m.spends, { k: "month", a: "2026-12" });
  check(nov.spent === 3.94 && dec.spent === 10.98 && dec.nBuys === 0 && dec.nRefunds === 1, `November spent 3.94, December 10.68 refund + 0.30 fees (${nov.spent} / ${dec.spent} / ${dec.nBuys} / ${dec.nRefunds})`);
  // Breeder Money: Fees and Refunds apart, Out has both
  const bm = W.ARC.ISOCHARTS.breeder(m, "all"), row = bm.rows.find((r) => r.key === "Milkback");
  check(row && row.fees === 4.24 && row.refunds === 10.68 && row.out === 14.92 && row.profit === 145.08, `Breeder Money: fees 4.24, refunds 10.68 (${JSON.stringify(row && [row.fees, row.refunds, row.out, row.profit])})`);
  W.ARC.ISOBREED.open(C, "sales"); await tick(80);
  const sl = (a.$("#isotoolov") || {}).textContent || "";
  check(/Fees \$4\.24 · Refunds \$10\.68 · Kept \$145\.08/.test(sl), `the Sales Log: ${(sl.match(/Fees[^K]*Kept \$[\d.,]+/) || [""])[0]}`);
  // Money's row: a Refund to Megan, with no Edit (changed on the sale's page)
  const html = C._moneyItemHtml({ e: rf[0], sale: false }, "todo.isopod_log", "");
  check(/Refund: <\/span><b>Refund: /.test(html) && /To Megan/.test(html), `Money lists it as a Refund to Megan`);
  const eh = C._moneyEntryHtml({ e: rf[0], sale: false }, "todo.isopod_log", "Bin", m.sales);
  check(!/mentryedit/.test(eh) && /From the DOA report on the Nov 20 sale/.test(eh), "its entry sheet has no Edit and says where it comes from");
  // the CSV: its own Refund row on Dec 10, sale fees as typed, every amount to the cent
  const csv = C._exportData("money").text, lines = csv.split("\r\n");
  check(lines.some((l) => /^2026-12-10,Refund,Milkback,Refund: [^,]*,,10\.68,,Refunds,Megan/.test(l)), `CSV refund row: ${lines.find((l) => /Refund/.test(l))}`);
  check(lines.some((l) => /^2026-11-20,Sale,Milkback,.*,80,3\.94,/.test(l)) && !/\d\.\d{3,}/.test(csv), `CSV sale keeps its fee, no long decimals: ${lines.find((l) => /^2026-11-20/.test(l))}`);
  done("test5971");
})().catch((e) => { console.error(e); process.exit(1); });
