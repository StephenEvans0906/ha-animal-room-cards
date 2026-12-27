// D9 #21 (Leaflitter): a Count Update of 0 (the colony crashed) sets the count to 0 and its entry keeps the 0, through the
// Log form, Edit Bin and script.isopod_log's JS copy; a later Purchase counts on from 0. From Duet's d9L-count0.js.
const { app, tick, check, done } = require("./d9leaf.js");
const BASE = { tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40, updated: 1, v: 1 } }], log: [], supplies: [] };
(async () => {
  const a = await app();
  await a.seed(BASE); await a.open("Dairy Cow");
  a.type("#ev", "Count Update"); await tick(60); a.type("#qty", "0"); await a.click("#logbtn", 300);
  const e1 = a.logs().pop().d;
  check(/Count Now 0/.test(a.toast()) && a.bin("Dairy Cow").d.count === 0 && e1.qty === 0, `Log form Count Update 0: ${a.toast()} · count ${a.bin("Dairy Cow").d.count} · entry qty ${e1.qty}`);
  check(/Count Update 0/.test(a.lists().log[a.lists().log.length - 1].summary), "the line says Count Update 0");
  await a.seed(BASE); await a.open("Dairy Cow"); await a.click("#editbtn", 100);
  a.type("#ed_count", "0"); await a.click("#edsave", 300);
  check(a.bin("Dairy Cow").d.count === 0 && a.logs().pop().d.qty === 0, `Edit Bin Count 0: count ${a.bin("Dairy Cow").d.count} · entry qty ${a.logs().pop().d.qty}`);
  await a.seed(BASE);
  const r = await a.w.IsoScripts.runScript(a.A.store, "isopod_log", { species: "Dairy Cow", event: "Count Update", quantity: "0" }); a.A.local.notify(); await tick(100);
  check(r.ok && a.bin("Dairy Cow").d.count === 0 && a.logs().pop().d.qty === 0, `script Count Update "0": ${JSON.stringify(r)} · count ${a.bin("Dairy Cow").d.count}`);
  // the bin's count still follows its log after a later entry (the 0 isn't lost in the replay)
  await a.closeAll(); await a.tab("money"); await a.click("#buyopen", 100);
  a.type("#bwhat", "Starter Culture"); a.type("#bprice", "20"); a.type("#bqty", "5"); a.type("#bcat", "Isopods"); a.type("#bfor", "Dairy Cow"); await tick(40);
  await a.click("#bsave", 300);
  check(a.bin("Dairy Cow").d.count === 5, `after Count 0, a Purchase of 5 gives 5: ${a.bin("Dairy Cow").d.count} (${a.toast()})`);
  done("test3223");
})().catch((e) => { console.error(e); process.exit(1); });
