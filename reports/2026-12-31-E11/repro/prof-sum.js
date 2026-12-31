// E11: summarise a .cpuprofile (from node --cpu-prof): the top functions by self time and by total (inclusive) time, the
// app's own files first (paths shortened). The raw profiles stay in the temp folder (they are tens of MB).
//   node prof-sum.js <file.cpuprofile> [top=25]
const fs = require("fs");
const f = process.argv[2], TOP = +(process.argv[3] || 25);
const p = JSON.parse(fs.readFileSync(f, "utf8"));
const byId = new Map(p.nodes.map((n) => [n.id, n]));
const parent = new Map(); p.nodes.forEach((n) => (n.children || []).forEach((c) => parent.set(c, n.id)));
const key = (n) => { const c = n.callFrame; const u = String(c.url || "").replace(/^.*\/node_modules\//, "nm/").replace(/^.*\/e11w\//, ""); return `${c.functionName || "(anon)"} ${u || "(native)"}:${c.lineNumber + 1}`; };
const self = new Map(), total = new Map(); let all = 0;
p.samples.forEach((id, i) => {
  const dt = p.timeDeltas[i] || 0; all += dt;
  const n = byId.get(id); const k = key(n); self.set(k, (self.get(k) || 0) + dt);
  const seen = new Set(); for (let x = id; x != null; x = parent.get(x)) { const kk = key(byId.get(x)); if (seen.has(kk)) continue; seen.add(kk); total.set(kk, (total.get(kk) || 0) + dt); }
});
const ms = (v) => (v / 1000).toFixed(0).padStart(7) + " ms";
const pct = (v) => ((100 * v) / all).toFixed(1).padStart(5) + "%";
const skip = (k) => /^\((idle|program|garbage collector|root)\)/.test(k);
console.log(`profile ${f.split("/").pop()}: ${(all / 1e6).toFixed(1)} s sampled`);
console.log("\nby self time:"); [...self.entries()].filter(([k]) => !skip(k)).sort((a, b) => b[1] - a[1]).slice(0, TOP).forEach(([k, v]) => console.log(ms(v), pct(v), k));
console.log("\nby total time, the apps' own code (cards/, app/, apps/):"); [...total.entries()].filter(([k]) => /(cards|app|apps)\//.test(k)).sort((a, b) => b[1] - a[1]).slice(0, TOP).forEach(([k, v]) => console.log(ms(v), pct(v), k));
const gc = [...self.entries()].filter(([k]) => /garbage/.test(k)).reduce((a, [, v]) => a + v, 0); console.log(`\ngarbage collection: ${ms(gc)} ${pct(gc)}`);
