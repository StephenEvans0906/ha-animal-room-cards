// D9 #25 and #32 (Leaflitter): old text prices. Edit Entry shows "1,250.50" / "12.99 each" as typed (never "NaN"), a save
// that leaves the box keeps it and the line keeps the price; Money reads "$1,250.50" as $1,250.50, while "12.99 each" and a
// negative go under Need A Look (never $0 or −$5); a starter price "25 each" shows as typed in Details, not "$0". A Sale or
// Purchase of $0 (a gift) is Free in Money, not Missing Price. From Duet's d9L-editentry.js, d9L-old.js and d9L-more.js.
const { app, tick, check, done } = require("./d9leaf.js");
const BASE = () => ({
  tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40, starterPrice: "25 each", updated: 1, v: 1 } }, { summary: "Zebra", d: { id: "b2", added: "2026-12-01", count: 100 } }],
  log: [
    { summary: "Dec 9 · Dairy Cow · Sold 10 · $1,250.50 · → Kim", d: { type: "event", id: "e1", date: "2026-12-09", sortKey: 1796799600000, species: "Dairy Cow", event: "Sold", qty: "10", price: "1,250.50", buyer: "Kim" } },
    { summary: "Dec 10 · General · Bought · $12.99 each · Leaf Litter", d: { type: "event", id: "e2", date: "2026-12-10", sortKey: 1796886000000, species: "", event: "Bought", price: "12.99 each", what: "Leaf Litter", cat: "Supplies" } },
    { summary: "Dec 11 · Zebra · Sold 5 · $-5", d: { type: "event", id: "e3", date: "2026-12-11", sortKey: 1796972400000, species: "Zebra", event: "Sold", qty: 5, price: -5 } },
  ], supplies: [],
});
(async () => {
  const a = await app({ freeColonies: 100 });
  await a.seed(BASE());
  let m = a.card._model();
  check(m.money.sales.some((e) => e.price === 1250.5), "Money In has $1,250.50");
  check(m.money.unpriced.some((e) => e.what === "Leaf Litter") && m.money.unpriced.some((e) => e.entity === "Zebra"), `"12.99 each" and -5 go under Need A Look: ${JSON.stringify(m.money.unpriced.map((e) => e.entity || e.what))}`);
  check(!m.money.spends.some((e) => e.starter && e.entity === "Dairy Cow"), "a starter price \"25 each\" isn't counted as $0");
  // Edit Entry on the old prices
  const editOf = async (id) => { await a.closeAll(); await a.tab("log"); const it = a.lists().log.find((x) => JSON.parse(x.description).id === id); a.card._state.editLog = it.uid; a.card._state.editLogEid = "todo.isopod_log"; a.card._render(); await tick(60); return it; };
  for (const [id, shown] of [["e1", "1,250.50"], ["e2", "12.99 each"]]) {
    const it = await editOf(id);
    const box = a.doc("le_price");
    check(box && box.value === shown, `Edit Entry shows the price as typed: ${box && box.value}`);
    a.put("le_note", "checked"); await a.click(a.doc("lesave"), 300);
    const now = a.lists().log.find((x) => x.uid === it.uid);
    check(JSON.parse(now.description).price === JSON.parse(it.description).price && now.summary.includes(id === "e1" ? "$1,250.50" : "12.99 each"), `a Note save keeps the price and its line: ${now.summary}`);
  }
  // Details shows "25 each" as typed
  await a.open("Dairy Cow");
  const pop = a.sr().textContent.replace(/\s+/g, " ");
  check(/Starter Price ?25 each/.test(pop) && !/Starter Price ?\$0/.test(pop), "the popup shows Starter Price 25 each");
  // a $0 sale and a $0 purchase are Free, not Missing Price
  for (const kind of ["sale", "buy"]) {
    await a.seed(BASE()); await a.closeAll(); await a.tab("money");
    if (kind === "sale") { await a.click("#saleopen", 100); a.put("sfor", "Zebra"); await tick(30); a.put("swhat", "10ct Starter"); a.put("sqty", "10"); a.put("sprice", "0"); await a.click("#ssave", 300); }
    else { await a.click("#buyopen", 100); a.put("bfor", "Dairy Cow"); a.put("bcat", "Isopods"); a.put("bwhat", "Starter Culture"); a.put("bqty", "5"); a.put("bprice", "0"); await a.click("#bsave", 300); }
    m = a.card._model();
    const e = a.logs().pop().d;
    check(e.price === 0 && !m.money.unpriced.some((x) => x.date === "2026-12-24"), `${kind} of $0 keeps its 0 and isn't under Need A Look: ${JSON.stringify(e)}`);
  }
  done("test3227");
})().catch((e) => { console.error(e); process.exit(1); });
