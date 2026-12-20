// ZR part C: re-time Z7 finding 1 (Search per keystroke) on the indexed Search (c5404d9).
// Sizes (tanks/entries): 5/1,000, 20/5,000, 50/20,000, 200/50,000. 3 runs per size (each a fresh app boot), median.
// Per run: open 🔍 Search, type n, ne, neo, neon (one input event each, as a keyboard does). The first keystroke after the
// model is built pays for the search index; the rest only filter. Then: close and reopen Search and type "neon" (warm),
// log a 💧 quick water change (the model is rebuilt, so the index is too) and type "neon" again (cold after a save).
// App JS alone: ARC.searchModel timed on a fresh copy of the model (cold, builds the index) and again (warm).
// Run: REPO=<checkout> node search-time.js   (SIZES="5x200,20x250" to pick; FACTOR=4 is the mid-phone factor)
const os = require("os");
const L = require("./lib.js");
L.ensureFlags(__filename);
const { tick } = L;
const SIZES = (process.env.SIZES || "5x200,20x250,50x400,200x250").split(",").map((s) => s.split("x").map(Number));
const RUNS = +(process.env.RUNS || 3);
const f = (ms) => `${ms.toFixed(0)} ms (≈${(ms * L.FACTOR / 1000).toFixed(2)} s ×${L.FACTOR})`;
(async () => {
  const gc = global.gc || (() => {});
  console.log(`Machine: ${os.cpus()[0].model}, ${os.cpus().length} cores, Node ${process.version}; load ${L.load()}; factor ×${L.FACTOR}`);
  for (const [nt, per] of SIZES) {
    const data = L.bigData({ tanks: nt, per, years: 10 });
    const runs = [];
    for (let r = 0; r < RUNS; r++) {
      gc();
      const h = await L.bootApp(data); await tick(1500);
      const R = h.R, card = h.card();
      const type = (word) => { const q = R().getElementById("sq"); const t = performance.now(); q.value = word; q.dispatchEvent(new h.w.Event("input", { bubbles: true })); return performance.now() - t; };
      const open = async () => { R().getElementById("searchbtn").click(); await tick(20); };
      await open();
      const keys = ["n", "ne", "neo", "neon"].map(type);
      const hits = (R().getElementById("sres") || {}).textContent || "";
      h.close(); await tick(20);
      await open(); const warm = type("neon"); h.close(); await tick(20);
      // a quick water change on a tank: the model (and so the index) is rebuilt
      h.openTank(data.tanks[0].summary); await tick(50);
      const wc = R().querySelector('[data-wc="50"]'); if (wc) wc.click(); await tick(800); h.close(); await tick(50);
      await open(); const afterSave = type("neon"); h.close(); await tick(20);
      // app JS only
      const m = card._model(), fmt = (l) => card._formatLog(l, { tanksById: m.tanksById });
      const c0 = performance.now(); h.w.ARC.searchModel({ ...m }, "neon", fmt); const cold = performance.now() - c0;
      const m2 = { ...m }; h.w.ARC.searchModel(m2, "n", fmt);
      const w0 = performance.now(); const res = h.w.ARC.searchModel(m2, "neon", fmt); const warmJs = performance.now() - w0;
      runs.push({ keys, warm, afterSave, cold, warmJs, total: res.total, sample: hits.slice(0, 80), saved: !!wc, load: L.load() });
      h.w.close();
    }
    const med = (k, i) => L.med(runs.map((x) => (i == null ? x[k] : x[k][i])));
    console.log(`\n${nt} tanks, ${data.log.length} entries (${RUNS} runs, median; loads ${runs.map((x) => x.load).join(" | ")})`);
    ["n", "ne", "neo", "neon"].forEach((w, i) => console.log(`  keystroke "${w}"${i ? "" : " (first: builds the index)"}: ${f(med("keys", i))}   runs ${runs.map((x) => x.keys[i].toFixed(0)).join(", ")}`));
    console.log(`  reopen Search, "neon" (index kept): ${f(med("warm"))}`);
    console.log(`  after a quick water change, "neon" (index rebuilt): ${f(med("afterSave"))}   (water change tapped: ${runs.every((x) => x.saved)})`);
    console.log(`  app JS only: searchModel cold (index build + filter) ${f(med("cold"))}; warm (filter only) ${f(med("warmJs"))}`);
    console.log(`  "neon" matches ${runs[0].total}; results start: ${JSON.stringify(runs[0].sample)}`);
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
