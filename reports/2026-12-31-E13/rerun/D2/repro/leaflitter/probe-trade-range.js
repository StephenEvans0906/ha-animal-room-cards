// D2 Leaflitter probe: a Traded (or Sold) with no How Many, from a bin counted as a range ("20-30"): does the count change?
// And Buyer Reports DOA on a trade with no price and no How Many: is a refund / a dead number checked against anything?
// REPO=<checkout> node probe-trade-range.js
const L = require("./lib.js");
(async () => {
  for (const ev of ["Traded", "Sold"]) {
    const env = { files: {}, now: Date.parse("2026-05-08T15:00:00"), freeColonies: 50 };
    const h = await L.boot(env); const { w, card } = h; const R = card.shadowRoot, $ = (s) => R.querySelector(s) || w.document.querySelector(s);
    const click = async (el) => { if (typeof el === "string") el = $(el); if (!el) throw new Error("none"); env.now += 700; el.click(); await L.tick(120); };
    const type = (sel, v) => { const el = $(sel); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
    const count = () => JSON.parse(w.IsoApp.store.lists.tanks[0].description).count;
    await click("#addbtn"); type("#newname", "Dairy Cow"); type("#newcount", "20-30"); await click("#addgo");
    console.log(`${ev}: the bin's count before: ${JSON.stringify(count())}`);
    await click('[data-tab="money"]'); await click("#saleopen");
    type("#stype", ev); await L.tick(60); type("#sfor", "Dairy Cow"); type("#sqty", ""); if (ev === "Sold") type("#sprice", "10");
    await click("#ssave"); if (/Again/.test(h.toasts.slice(-1)[0] || "")) await click("#ssave");
    console.log(`  saved: ${h.toasts.slice(-1)[0]} · count now ${JSON.stringify(count())}`);
    const e = w.IsoApp.store.lists.log.map((x) => JSON.parse(x.description)).find((d) => d.event === ev);
    console.log(`  the entry: qty ${JSON.stringify(e && e.qty)} · price ${JSON.stringify(e && e.price)} · fx.count ${JSON.stringify(e && e.fx && e.fx.count)}`);
    // the sale's page: Buyer Reports DOA
    await click('[data-tab="colonies"]'); await click('[data-isotool="tools"]'); await click('#isotoolov [data-isotool="sales"]');
    const row = R.querySelector("#isotoolov [data-isosale]"); if (!row) { console.log("  no sale row"); h.close(); continue; }
    await click(row); await click('[data-isosaleform="doa"]');
    type("#sd_dead", "7"); type("#sd_ref", "18"); await click("#sd_doago");
    console.log(`  DOA 7 dead, $18 refund: ${h.toasts.slice(-1)[0]}`);
    if (ev === "Sold") { type("#sd_dead", "7"); type("#sd_ref", "0"); await click("#sd_doago"); console.log(`  DOA 7 dead, no refund: ${h.toasts.slice(-1)[0]}`); }
    const m = card._model().money, T = w.ARC.MONEY.totals(m.sales, m.spends, w.ARC.MONEY.preset("all", "2026-05-08"));
    console.log(`  Money All Time: In ${T.in} · Spent ${T.spent} · Net ${T.net}`);
    h.close();
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
