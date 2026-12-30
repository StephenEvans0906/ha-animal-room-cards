// R6 findings 5, 29 and 35 (Leaflitter Available List): Copy with nothing typed writes nothing and never puts one bin's
// price on another (Zebra #2 keeps $30); a typed price is kept on that line's bins only, with each bin's own size; a Ready
// over what the bins hold is refused (the text goes to buyers; a typed Ready may dig into the breeding group, test5972); a Starter Size of 0 and one too big are refused with
// the same words. From Duet's r6L-junk.js section 4 and d9L-more.js.
const { app, tick, check, done, filesOf, snap, diff } = require("./r6leaf.js");
const AV = { tanks: [
  { summary: "Dairy Cow", d: { id: "a1", added: "2026-12-01", count: 100 } },
  { summary: "Zebra", d: { id: "a2", added: "2026-12-01", count: 60, sell: { size: 10, price: 15 } } },
  { summary: "Zebra #2", d: { id: "a3", added: "2026-12-01", count: 60, sell: { size: 20, price: 30 } } },
] };
(async () => {
  const a = await app({ files: filesOf(AV) });
  const W = a.w, SELL = W.ARC.ISOSELL; let copied = []; W.navigator.clipboard = { writeText: async (t) => { copied.push(t); } };
  const openAv = async () => { await a.closeAll(); await a.seed(AV); SELL.go(a.card, "avail", { isoAvail: null }); await tick(200); };
  const copy = async () => { await a.click("#av_copy", 400); return a.toast(); };
  const idx = (line) => SELL.rowsNow(a.card, a.card._model()).findIndex((x) => x.line === line);
  const sell = (n) => (a.bins().find((b) => b.name === n) || { d: {} }).d.sell;
  // nothing typed: copied, nothing written
  await openAv(); let s0 = snap(a); let t = await copy();
  check(/✅ Copied The Available List/.test(t) && !/Prices Kept/.test(t) && !diff(s0, snap(a)).length, `nothing typed writes nothing: ${t} ${diff(s0, snap(a)).join(" | ").slice(0, 300)}`);
  check(JSON.stringify(sell("Zebra #2")) === '{"size":20,"price":30}' && sell("Dairy Cow") == null, "Zebra #2 keeps its own size and price");
  // a price typed for Dairy Cow: kept on Dairy Cow only, and only the price
  await openAv(); a.type(`[data-avprice="${idx("Dairy Cow")}"]`, "18"); t = await copy();
  check(/Prices Kept For Next Time/.test(t) && JSON.stringify(sell("Dairy Cow")) === '{"price":18}' && JSON.stringify(sell("Zebra #2")) === '{"size":20,"price":30}', `a typed price is kept on its line only: ${JSON.stringify([sell("Dairy Cow"), sell("Zebra"), sell("Zebra #2")])}`);
  // a Ready over what the bins can spare
  await openAv(); s0 = snap(a); copied = [];
  a.type(`[data-avready="${idx("Dairy Cow")}"]`, "500"); await tick(60); t = await copy();
  check(/⚠️ Dairy Cow: Ready Can Be At Most 10: The Bins Hold About 100/.test(t) && !copied.length && !diff(s0, snap(a)).length, `Ready 500 for a colony of 100 is refused: ${t}`);
  await openAv(); a.type(`[data-avready="${idx("Dairy Cow")}"]`, "8"); await tick(60); t = await copy();
  check(/✅ Copied/.test(t) && /Dairy Cow · 10 ct · Ask · 8 Ready/.test(copied.slice(-1)[0] || ""), `Ready 8 is fine: ${t}`);
  // Starter Size: one range in both refusals
  for (const v of ["0", "999999999"]) {
    await openAv(); a.type(`[data-avsize="${idx("Dairy Cow")}"]`, v); await tick(60); t = await copy();
    check(/⚠️ Dairy Cow: Starter Size Must Be 1 To 100,000/.test(t), `Starter Size ${v}: ${t}`);
  }
  done("test3312");
})().catch((e) => { console.error(e); process.exit(1); });
