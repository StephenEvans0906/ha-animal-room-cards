// D9 step 1, Leaflitter: a Count Update of 0 (the colony crashed) through the Log form, Edit Bin and the voice script.
// Run: REPO=<checkout> node d9L-count0.js   → out/d9L-count0.txt
const { app, tick, show } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const BASE = { tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40, updated: 1, v: 1 } }], log: [], supplies: [] };
(async () => {
  const a = await app();
  // 1. Log Something → Count Update → 0
  await a.seed(BASE); await a.open("Dairy Cow");
  a.type("#ev", "Count Update"); await tick(60); a.type("#qty", "0"); await a.click("#logbtn", 300);
  const e1 = a.logs().pop().d;
  say(`Log form, Count Update 0: toast ${show(a.toast())} · entry qty ${show(e1.qty)} · bin count ${show(a.bin("Dairy Cow").d.count)} (expected 0)`);
  await a.closeAll(); await a.tab("colonies");
  const tile = a.$$("[data-open]").find((x) => x.dataset.open === "Dairy Cow");
  say(`  tile: ${show(tile.textContent.replace(/\s+/g, " ").trim())}`);
  // 2. Edit Bin → Count 0
  await a.seed(BASE); await a.open("Dairy Cow"); await a.click("#editbtn", 100);
  a.type("#ed_count", "0"); await a.click("#edsave", 300);
  say(`Edit Bin, Count 0: toast ${show(a.toast())} · bin count ${show(a.bin("Dairy Cow").d.count)} · last entry qty ${show(a.logs().pop().d.qty)}`);
  // 3. the voice script (script.isopod_log's JS copy)
  await a.seed(BASE);
  const r = await a.w.IsoScripts.runScript(a.A.store, "isopod_log", { species: "Dairy Cow", event: "Count Update", quantity: "0" }); a.A.local.notify(); await tick(100);
  say(`script.isopod_log Count Update quantity "0": ${show(r)} · bin count ${show(a.bin("Dairy Cow").d.count)} (expected 0)`);
  // 4. after Edit Bin's Count 0, a later entry that recounts the bin (a Purchase of 5 into it)
  await a.seed(BASE); await a.open("Dairy Cow"); await a.click("#editbtn", 100);
  a.type("#ed_count", "0"); await a.click("#edsave", 300);
  const c0 = a.bin("Dairy Cow").d.count;
  await a.closeAll(); await a.tab("money"); await a.click("#buyopen", 100);
  a.type("#bwhat", "Starter Culture"); a.type("#bprice", "20"); a.type("#bqty", "5"); a.type("#bcat", "Isopods"); a.type("#bfor", "Dairy Cow"); await tick(40);
  await a.click("#bsave", 300);
  say(`Edit Bin Count 0 (bin ${show(c0)}), then Purchase 5 into it: toast ${show(a.toast())} · bin count ${show(a.bin("Dairy Cow").d.count)} (expected 5)`);
  // 5. the same after the Log form's Count Update 0
  await a.seed(BASE); await a.open("Dairy Cow");
  a.type("#ev", "Loss"); await tick(60); a.type("#qty", "40"); await a.click("#logbtn", 300);
  say(`Loss 40 (all of them): toast ${show(a.toast())} · bin count ${show(a.bin("Dairy Cow").d.count)}`);
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "d9L-count0.txt"), lines.join("\n") + "\n");
  process.exit(0);
})();
