// Z7 memory: 1,000 popup opens on the big data (200 tanks, 50,000 entries, 500 photos), heap after gc every 100.
// Run: REPO=<checkout> node --expose-gc --max-old-space-size=8000 mem.js   (N=1000 by default)
const L = require("./lib.js");
L.ensureFlags(__filename);
const { tick } = L;
const N = +(process.env.N || 1000);
(async () => {
  if (!global.gc) throw new Error("run with node --expose-gc");
  const data = L.bigData(), photos = L.photoRows(data, +(process.env.PHOTOS || 500));
  const h = await L.bootApp(data, { photos });
  await tick(3000);
  const card = h.card(), R = h.R;
  const tanks = [...R().querySelectorAll("[data-open]")].map((b) => b.dataset.open);
  const snap = () => { global.gc(); global.gc(); const m = process.memoryUsage(); return { heap: m.heapUsed / 1e6, rss: m.rss / 1e6, ext: m.external / 1e6 }; };
  const cacheMB = () => Object.values(card._phNewest || {}).reduce((n, x) => n + (x && x.data ? x.data.length : 0), 0) / 1e6;
  const nodes = () => h.w.document.querySelectorAll("*").length + R().querySelectorAll("*").length;
  const base = snap(); const line = (i, s, extra = "") => console.log(`${String(i).padStart(5)} opens: heap ${s.heap.toFixed(1)} MB (${(s.heap - base.heap >= 0 ? "+" : "")}${(s.heap - base.heap).toFixed(1)}), rss ${s.rss.toFixed(0)} MB, DOM nodes ${nodes()}, photo cache ${cacheMB().toFixed(1)} MB in ${Object.keys(card._phNewest || {}).length} keys ${extra}`);
  line(0, base);
  const t0 = performance.now(); const kinds = ["tank", "money", "search", "edit", "tank"];
  const series = [];
  for (let i = 1; i <= N; i++) {
    const k = kinds[i % kinds.length];
    if (k === "tank" || k === "edit") { const id = tanks[(i * 7) % tanks.length]; [...R().querySelectorAll("[data-open]")].find((b) => b.dataset.open === id).click(); /* (a selector string per tank would fill jsdom's own selector cache, not the app's memory) */ await tick(0); if (k === "edit") { R().getElementById("editbtn").click(); } }
    else if (k === "money") R().getElementById("moneyopen").click();
    else { R().getElementById("searchbtn").click(); } // (typing a word would take ~85 s a keystroke at this size: see perf)
    await tick(1);
    h.close(); if (R().getElementById("close")) h.close();
    if (i % 100 === 0) { await tick(50); const s = snap(); series.push(s); line(i, s, `(${((performance.now() - t0) / 1000).toFixed(0)} s)`); }
  }
  const first = series[0], last = series[series.length - 1];
  console.log(`\nheap after 100 opens ${first.heap.toFixed(1)} MB, after ${N} ${last.heap.toFixed(1)} MB: ${(last.heap - first.heap).toFixed(1)} MB over the last ${N - 100} opens (${(((last.heap - first.heap) * 1000) / (N - 100)).toFixed(1)} KB per open)`);
  console.log(`photo thumbnails kept in memory (card._phNewest): ${cacheMB().toFixed(1)} MB of data: URLs for ${Object.keys(card._phNewest || {}).length} keys. Here they are the same strings the fake IndexedDB holds, so the heap doesn't show them; a real WebView's IndexedDB hands back new copies, so this much stays held while the app is open.`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
