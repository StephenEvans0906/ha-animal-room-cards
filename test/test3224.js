// D9 #22 (Leaflitter): a comma that isn't a thousands separator is refused in every box, with "Use A Period For Decimals
// (3.5)" and the box's name; "1,250" / "1,000" still read as thousands. Counts (Add Species, Edit Bin, Count Update, Add
// Several Bins), Cull Or Sell Out → Price, the Sale form's price, the Buyer Book waitlist, Arrived Dead and Refund, a supply's
// On Hand. Nothing is saved on a refusal. From Duet's d9L-fields.js and d9L-more.js.
const { app, tick, check, done } = require("./d9leaf.js");
const BASE = () => ({
  tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40, updated: 1, v: 1 } }, { summary: "Zebra", d: { id: "b2", added: "2026-12-01", count: 100, updated: 1, v: 1 } }],
  log: [{ summary: "Dec 21 · Zebra · Sold 10 · $40", d: { type: "event", id: "s1", date: "2026-12-21", sortKey: 1797886400000, species: "Zebra", event: "Sold", qty: 10, price: 40, buyer: "Kim", updated: 1, v: 1 } }],
  supplies: [{ summary: "Moss", d: { id: "m1", qty: 3 } }],
});
const COMMA = /Use A Period For Decimals \(3\.5\)/;
(async () => {
  const a = await app({ freeColonies: 100 });
  const same = async (label, fn, name) => { await a.seed(BASE()); const before = JSON.stringify(a.lists()); await fn(); const t = a.toast(); check(COMMA.test(t) && (!name || t.includes(name)) && JSON.stringify(a.lists()) === before, `${label}: ${t}`); };
  await same("Add Species Rough Count 1,5", async () => { await a.closeAll(); await a.click("#addbtn", 100); a.put("newname", "Rubber Ducky"); a.put("newcount", "1,5"); await a.click(a.doc("addgo"), 300); }, "Rough Count");
  await same("Edit Bin Count 1,5", async () => { await a.open("Dairy Cow"); await a.click("#editbtn", 100); a.type("#ed_count", "1,5"); await a.click("#edsave", 300); }, "Count");
  await same("Count Update 1,5", async () => { await a.open("Dairy Cow"); a.type("#ev", "Count Update"); await tick(60); a.type("#qty", "1,5"); await a.click("#logbtn", 300); }, "Count");
  await same("Cull Or Sell Out Price 1,5", async () => { await a.closeAll(); a.w.ARC.ISOBREED.open(a.card, "cull"); await tick(120); a.put("cu_bin", "Zebra"); await tick(60); a.put("cu_qty", "10"); a.put("cu_price", "1,5"); await a.click(a.doc("cu_go"), 300); }, "Price");
  await same("Sale Total Received 1,5", async () => { await a.closeAll(); await a.tab("money"); await a.click("#saleopen", 100); a.put("sfor", "Zebra"); await tick(30); a.put("swhat", "10ct Starter"); a.put("sqty", "10"); a.put("sprice", "1,5"); await a.click("#ssave", 300); }, "Total Received");
  await same("Supply On Hand 1,5", async () => { await a.closeAll(); await a.tab("more"); await a.click(a.$$("[data-supedit]")[0], 120); a.type("#su_qty", "1,5"); await a.click("#susave", 250); }, "On Hand");
  // the Buyer Book waitlist and a sale's Arrived Dead / Refund
  await a.seed(BASE()); await a.closeAll(); a.w.ARC.ISOBREED.open(a.card, "buyers"); await tick(120);
  a.put("bb_new", "Kim"); await a.click(a.doc("bb_add"), 250); a.put("bb_what", "Zebra"); a.put("bb_n", "1,5"); await a.click(a.doc("bb_want"), 250);
  check(COMMA.test(a.toast()), `waitlist How Many 1,5: ${a.toast()}`);
  a.put("bb_n", "1,000"); await a.click(a.doc("bb_want"), 250);
  check(/Waiting For Zebra \(1,000\)/.test(a.toast()), `waitlist How Many 1,000 is a thousand: ${a.toast()}`);
  const sale = a.lists().log.find((x) => /"s1"/.test(x.description));
  for (const [id, v, name] of [["sd_dead", "1,5", "Arrived Dead"], ["sd_ref", "1,5", "Refund"]]) {
    await a.closeAll(); a.w.ARC.ISOBREED.open(a.card, "saled", { isoSaleUid: sale.uid, isoSaleForm: "doa" }); await tick(120);
    if (id === "sd_ref") a.put("sd_dead", "2"); a.put(id, v); await a.click(a.doc("sd_doago"), 300);
    check(COMMA.test(a.toast()) && a.toast().includes(name) && !JSON.parse(a.lists().log.find((x) => /"s1"/.test(x.description)).description).doa, `${name} ${v}: ${a.toast()}`);
  }
  // Add Several Bins: Rough Count Each
  await a.seed(BASE()); await a.closeAll(); a.w.ARC.ISOBREED.open(a.card, "bulk"); await tick(120);
  const n0 = a.bins().length; a.put("bk_sp", "Rubber Ducky"); a.put("bk_n", "2"); a.put("bk_c", "1,5"); await a.click(a.doc("bk_go"), 300);
  check(COMMA.test(a.toast()) && a.bins().length === n0, `Add Several Bins Rough Count 1,5: ${a.toast()}`);
  done("test3224");
})().catch((e) => { console.error(e); process.exit(1); });
