// D9 step 1, Leaflitter: the forms d9L-fields.js doesn't drive (Arrived, the guide's temperature targets with both boxes,
// a $0 sale or purchase, Cull Or Sell Out, Add Several Bins, Split Into New Bins, a sale's DOA / refund, the Available List's
// size / price / ready boxes, the Buyer Book waitlist count), with the D9 junk list.
// Run: REPO=<checkout> node d9L-more.js   → out/d9L-more.txt
const { app, tick, show, JUNK } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const BASE = () => ({
  tanks: [
    { summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40, guide: "laevis-dairy-cow", updated: 1, v: 1 } },
    { summary: "Zebra", d: { id: "b2", added: "2026-12-01", count: 100, updated: 1, v: 1 } },
  ],
  log: [
    { summary: "Dec 20 · Dairy Cow · Bought 10 · $30", d: { type: "event", id: "o1", date: "2026-12-20", sortKey: 1797800000000, species: "Dairy Cow", event: "Bought", qty: "10", price: 30, what: "Starter Culture", cat: "Isopods", order: "open", updated: 1, v: 1 } },
    { summary: "Dec 21 · Zebra · Sold 10 · $40", d: { type: "event", id: "s1", date: "2026-12-21", sortKey: 1797886400000, species: "Zebra", event: "Sold", qty: 10, price: 40, buyer: "Kim", updated: 1, v: 1 } },
  ], supplies: [],
});
const J = [...JUNK, "1.5", "$12", "1,250"];
const docEl = (a, id) => a.$(`#${id}`) || a.w.document.getElementById(id);
const put = (a, id, v) => { const el = typeof id === "string" ? docEl(a, id) : id; el.value = v; el.dispatchEvent(new a.w.Event("input", { bubbles: true })); el.dispatchEvent(new a.w.Event("change", { bubbles: true })); return el.value; };

(async () => {
  const a = await app({ freeColonies: 100 });
  const cnt = (n) => (a.bin(n) || { d: {} }).d.count;
  const last = () => a.logs().filter((x) => x.d.type === "event").pop().d;
  // 1. Arrived (an open online order on Dairy Cow)
  for (const [id, label] of [["oalive", "Arrived Alive"], ["odoa", "Dead On Arrival"]]) for (const v of J) {
    await a.seed(BASE()); await a.open("Dairy Cow");
    const b = a.$$("[data-arrive]")[0]; if (!b) { say(`Arrived: no button`); break; }
    await a.click(b, 120); if (id === "odoa") put(a, "oalive", "8");
    const typed = put(a, id, v); await a.click("#oarrsave", 300);
    say(`Arrived · ${label} · ${show(v)}${typed !== v ? ` (box took ${show(typed)})` : ""} → ${show(a.toast())} · count ${show(cnt("Dairy Cow"))} · last ${show({ ev: last().event, qty: last().qty, note: last().note })}`);
  }
  // 2. the guide's temperature targets in Edit Bin, with the other box filled
  for (const [id, other, ov] of [["gt_lo", "gt_hi", "80"], ["gt_hi", "gt_lo", "70"]]) for (const v of J) {
    await a.seed(BASE()); await a.open("Dairy Cow"); await a.click("#editbtn", 100);
    if (!a.$(`#${id}`)) { say(`Edit Bin ${id}: no box`); break; }
    put(a, other, ov); const typed = put(a, id, v); await a.click("#edsave", 250);
    say(`Edit Bin · ${id === "gt_lo" ? "Temp Low" : "Temp High"} (other ${ov}) · ${show(v)}${typed !== v ? ` (box took ${show(typed)})` : ""} → ${show(a.toast())} · tgt ${show((a.bin("Dairy Cow") || { d: {} }).d.tgt)}`);
  }
  // 3. a $0 sale and a $0 purchase (a gift; free cuttings): where Money puts them
  for (const kind of ["sale", "buy"]) {
    await a.seed(BASE()); await a.closeAll(); await a.tab("money");
    if (kind === "sale") { await a.click("#saleopen", 100); put(a, "sfor", "Zebra"); await tick(30); put(a, "swhat", "10ct Starter"); put(a, "sqty", "10"); put(a, "sprice", "0"); await a.click("#ssave", 300); }
    else { await a.click("#buyopen", 100); put(a, "bfor", "Dairy Cow"); put(a, "bcat", "Isopods"); put(a, "bwhat", "Starter Culture"); put(a, "bqty", "5"); put(a, "bprice", "0"); await a.click("#bsave", 300); }
    const m = a.card._model();
    say(`${kind === "sale" ? "Sale" : "Purchase"} with Price 0 → ${show(a.toast())} · entry price ${show(last().price)} · Money: ${kind === "sale" ? `In ${show(m.money.sales.filter((e) => e.date === "2026-12-24").map((e) => e.price))}` : `Spent ${show(m.money.spends.filter((e) => e.date === "2026-12-24").map((e) => e.price))}`} · Need A Look ${show(m.money.unpriced.map((e) => `${e.entity} ${e.sale ? "sale" : "purchase"}`))}`);
  }
  // 4. Cull Or Sell Out (tools): How Many and Price
  const B = a.w.ARC.ISOBREED;
  for (const [id, label] of [["cu_qty", "How Many"], ["cu_price", "Price"]]) for (const v of J) {
    await a.seed(BASE()); await a.closeAll(); B.open(a.card, "cull"); await tick(120);
    if (docEl(a, "cu_bin")) put(a, "cu_bin", "Zebra"); await tick(60);
    if (id === "cu_price") put(a, "cu_qty", "10");
    if (!docEl(a, id)) { say(`Cull: no #${id} (${show(a.$$("#isotoolov input, #isotoolov select").map((x) => x.id))})`); break; }
    const typed = put(a, id, v); await a.click(docEl(a, "cu_go"), 300);
    const e = last();
    say(`Cull Or Sell Out · ${label} · ${show(v)}${typed !== v ? ` (box took ${show(typed)})` : ""} → ${show(a.toast())} · Zebra ${show(cnt("Zebra"))} · last ${show({ ev: e.event, qty: e.qty, price: e.price })}`);
  }
  // 5. Add Several Bins: how many bins, rough count each
  for (const [id, label] of [["bk_n", "How Many Bins"], ["bk_c", "Rough Count Each"]]) for (const v of J) {
    await a.seed(BASE()); await a.closeAll(); B.open(a.card, "bulk"); await tick(120);
    put(a, "bk_sp", "Rubber Ducky"); if (id === "bk_c") put(a, "bk_n", "2");
    const typed = put(a, id, v); await a.click(docEl(a, "bk_go"), 400);
    const nb = a.bins().filter((x) => /Rubber/.test(x.name)).map((x) => `${x.name}=${show(x.d.count)}`);
    say(`Add Several Bins · ${label} · ${show(v)}${typed !== v ? ` (box took ${show(typed)})` : ""} → ${show(a.toast())} · new ${show(nb.slice(0, 4))}${nb.length > 4 ? ` +${nb.length - 4}` : ""}`);
  }
  // 6. Split Into New Bins: new bins, how many in each
  for (const [id, label] of [["sp_n", "New Bins"], ["sp_each", "How Many In Each"]]) for (const v of J) {
    await a.seed(BASE()); await a.closeAll(); B.open(a.card, "split"); await tick(120);
    put(a, "sp_from", "Zebra"); await tick(40); if (id === "sp_each") put(a, "sp_n", "2"); else put(a, "sp_each", "10");
    const typed = put(a, id, v); await a.click(docEl(a, "sp_go"), 400);
    const nb = a.bins().filter((x) => /^Zebra ./.test(x.name)).map((x) => `${x.name}=${show(x.d.count)}`);
    say(`Split Into New Bins · ${label} · ${show(v)}${typed !== v ? ` (box took ${show(typed)})` : ""} → ${show(a.toast())} · Zebra ${show(cnt("Zebra"))} · new ${show(nb.slice(0, 3))}${nb.length > 3 ? ` +${nb.length - 3}` : ""}`);
  }
  // 7. a sale's details (Sales Log → the sale): Dead On Arrival and Refund
  const S = a.w.ARC.ISOSELL;
  for (const [id, label] of [["sd_dead", "Arrived Dead"], ["sd_ref", "Refund $"]]) for (const v of J) {
    await a.seed(BASE()); await a.closeAll();
    const sale = a.lists().log.find((x) => /"s1"/.test(x.description));
    B.open(a.card, "saled", { isoSaleUid: sale.uid, isoSaleForm: "doa" }); await tick(120);
    if (!docEl(a, id)) { say(`Sale DOA: no #${id} (${show(a.$$("input").map((x) => x.id))})`); break; }
    if (id === "sd_ref") put(a, "sd_dead", "2");
    const typed = put(a, id, v); await a.click(docEl(a, "sd_doago"), 300);
    const d = JSON.parse(a.lists().log.find((x) => /"s1"/.test(x.description)).description);
    const m = a.card._model();
    say(`Sale DOA · ${label} · ${show(v)}${typed !== v ? ` (box took ${show(typed)})` : ""} → ${show(a.toast())} · doa ${show(d.doa)} · Money Spent ${show(m.money.spends.map((e) => e.price))}`);
  }
  // 8. the Available List (tools): Starter Size, Price, Ready for a line, then Copy
  for (const [attr, label] of [["avsize", "Starter Size"], ["avprice", "Price $"], ["avready", "Ready"]]) for (const v of J) {
    await a.seed(BASE()); await a.closeAll(); a.card._state.isoAvail = null; B.open(a.card, "avail"); await tick(150);
    const els = a.$$(`[data-${attr}]`); if (!els.length) { say(`Available List: no [data-${attr}]`); break; }
    const typed = put(a, els[0], v); await tick(60);
    let copied = ""; a.w.navigator.clipboard = { writeText: async (t) => { copied = t; } };
    a.w.ARC.copyText = async (t) => { copied = t; };
    await a.click(docEl(a, "av_copy"), 250);
    const line = (S.availText(a.card, { parsed: a.card._model().parsed, live: a.card._model().bins }) || copied || "").split("\n").filter((l) => /Zebra|Dairy/.test(l)).join(" | ");
    const kept = a.bins().map((x) => x.d.sell ? `${x.name}:${show(x.d.sell)}` : "").filter(Boolean);
    say(`Available List · ${label} · ${show(v)}${typed !== v ? ` (box took ${show(typed)})` : ""} → ${show(a.toast())} · list ${show(line)} · kept ${show(kept)}`);
  }
  // 9. the Buyer Book waitlist count with a decimal
  for (const v of ["1.5", "2.4", "10.0", "1,000"]) {
    await a.seed(BASE()); await a.A.buyersSave({ v: 1, b: {} }); await a.closeAll(); B.open(a.card, "buyers"); await tick(120);
    put(a, "bb_new", "Kim"); await a.click(docEl(a, "bb_add"), 250); put(a, "bb_what", "Zebra"); put(a, "bb_n", v); await a.click(docEl(a, "bb_want"), 250);
    say(`Buyer Book · Waitlist How Many · ${show(v)} → ${show(a.toast())} · stored ${show(Object.values(S.book().b).map((x) => (x.wants || []).map((w) => w.n)))}`);
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "d9L-more.txt"), lines.join("\n") + "\n");
  process.exit(0);
})();
