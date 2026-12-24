// CPU profile summary (self and total ms per function) for a CDP Profiler.stop() result. Used when looking for slow parts:
//   const { profile } = await h.cdp.send("Profiler.stop"); console.log(summarize(profile));
function summarize(p, n = 25) {
  const byId = new Map(p.nodes.map((x) => [x.id, x])); const self = new Map(); const dt = {};
  for (let i = 0; i < p.samples.length; i++) dt[p.samples[i]] = (dt[p.samples[i]] || 0) + (p.timeDeltas[i] || 0);
  const key = (x) => `${x.callFrame.functionName || "(anon)"} ${x.callFrame.url.split("/").pop()}:${x.callFrame.lineNumber + 1}`;
  for (const x of p.nodes) { const k = key(x); self.set(k, (self.get(k) || 0) + (dt[x.id] || 0) / 1000); }
  // total: self of node + descendants, counted once per key per stack
  const parent = new Map(); for (const x of p.nodes) for (const c of x.children || []) parent.set(c, x.id);
  const total = new Map();
  for (const x of p.nodes) { const t = (dt[x.id] || 0) / 1000; if (!t) continue; const seen = new Set(); let id = x.id; while (id != null) { const k = key(byId.get(id)); if (!seen.has(k)) { seen.add(k); total.set(k, (total.get(k) || 0) + t); } id = parent.get(id); } }
  const top = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${Math.round(v)}ms ${k}`).join("\n");
  return "SELF\n" + top(self) + "\nTOTAL\n" + top(total);
}
module.exports = { summarize };
