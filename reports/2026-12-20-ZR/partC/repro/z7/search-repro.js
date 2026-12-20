// Z7 release blocker repro: one Search keystroke re-reads every tank's record for every water-test entry.
// Default: 20 tanks × 250 entries over 10 years (5,000 entries, 10 plants a tank). TANKS / PER change the size.
// Run: REPO=<checkout> node search-repro.js
const L = require("./lib.js");
const { tick } = L;
(async () => {
  const nt = +(process.env.TANKS || 20), per = +(process.env.PER || 250);
  const data = L.bigData({ tanks: nt, per, years: 10 });
  const tests = data.log.filter((x) => /"type":"test"/.test(x.description)).length;
  const h = await L.bootApp(data); await tick(2000);
  h.R().getElementById("searchbtn").click();
  const q = h.R().getElementById("sq");
  const JP = h.w.JSON.parse; let n = 0; h.w.JSON.parse = function (...a) { n++; return JP.apply(this, a); };
  const r = [];
  for (const word of ["n", "ne", "neo", "neon"]) { n = 0; const t = performance.now(); q.value = word; q.dispatchEvent(new h.w.Event("input", { bubbles: true })); const ms = performance.now() - t; r.push(ms); console.log(`typed "${word}": ${ms.toFixed(0)} ms here (≈ ${(ms * L.FACTOR / 1000).toFixed(1)} s at ×${L.FACTOR}), JSON.parse called ${n} times`); }
  console.log(`${nt} tanks, ${data.log.length} entries: ${data.log.length} entries × ${nt} tanks = ${data.log.length * nt} tank records parsed per keystroke. _paramsTxt (cards/animal-room-cards.js:1940-1941) parses every tank's record before it looks at the entry, and _formatLog (:1977) calls it for every entry, which searchModel (:1284) does for the whole log on each keystroke`);
  console.log(`typing "neon" (4 keystrokes) blocks the page for ${(r.reduce((a, b) => a + b, 0) / 1000).toFixed(1)} s here, ≈ ${(r.reduce((a, b) => a + b, 0) * L.FACTOR / 1000).toFixed(0)} s at ×${L.FACTOR}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
