// Z7: CPU profiles of the slow steps on the big data (where the time goes, with file:line).
// Run: REPO=<checkout> node --expose-gc --max-old-space-size=8000 prof.js [search|wc|open|start]
const L = require("./lib.js");
L.ensureFlags(__filename);
const { tick } = L;
const inspector = require("inspector");
const sess = new inspector.Session(); sess.connect();
const post = (m, p) => new Promise((res, rej) => sess.post(m, p || {}, (e, r) => (e ? rej(e) : res(r))));
async function profile(name, fn) {
  await post("Profiler.enable"); await post("Profiler.setSamplingInterval", { interval: 500 }); await post("Profiler.start");
  const t = performance.now(); await fn(); const ms = performance.now() - t;
  const { profile: pr } = await post("Profiler.stop");
  const dt = {}; pr.samples.forEach((id, i) => { dt[id] = (dt[id] || 0) + (pr.timeDeltas[i] || 0); });
  const byId = new Map(pr.nodes.map((n) => [n.id, n])), parent = new Map(); for (const n of pr.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const where = (n) => { const cf = n.callFrame; return `${cf.functionName || "(anon)"} ${String(cf.url).replace(/^.*\//, "") || "native"}:${cf.lineNumber + 1}`; };
  const self = new Map(), incl = new Map(); let tot = 0;
  for (const [id, us] of Object.entries(dt)) {
    tot += us; const n = byId.get(+id); self.set(where(n), (self.get(where(n)) || 0) + us);
    const seen = new Set(); for (let x = +id; x != null; x = parent.get(x)) { const nn = byId.get(x), cf = nn.callFrame; if (!cf.url || /node_modules|^node:|prof\.js|lib\.js/.test(cf.url)) continue; const k = where(nn); if (!seen.has(k)) { seen.add(k); incl.set(k, (incl.get(k) || 0) + us); } }
  }
  const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `   ${(100 * v / tot).toFixed(0).padStart(3)}%  ${k}`).join("\n");
  console.log(`\n== ${name}: ${ms.toFixed(0)} ms\n-- inclusive (app code):\n${top(incl, 18)}\n-- self:\n${top(self, 12)}`);
}
(async () => {
  const what = (process.argv[2] || "search,wc,open").split(",");
  const data = L.bigData(), photos = L.photoRows(data);
  const ha = what.includes("sync") ? L.fakeHA(data) : null;
  const h = await L.bootApp(data, { photos, ha }); await tick(3000);
  if (ha) { for (let i = 0; i < 3000 && !/Synced With/.test(h.$a("syncline").textContent); i++) await tick(10); await tick(2000); }
  const R = h.R;
  if (what.includes("search")) {
    R().getElementById("searchbtn").click(); const q = R().getElementById("sq");
    const term = process.env.TERM || "zzzz";
    await profile(`one Search keystroke "${term}"`, async () => { q.value = term; q.dispatchEvent(new h.w.Event("input", { bubbles: true })); });
    h.close();
  }
  if (what.includes("sync")) {
    h.$a("dataopen").click(); await tick(10);
    await profile("Sync Now with nothing to change", async () => { h.$a("ha_check").click(); await tick(1); while (/Syncing/.test(h.$a("syncline").textContent)) await tick(0); });
    h.$a("back").click();
  }
  if (what.includes("open")) await profile("open + close a tank popup", async () => { h.openTank("Tank 100"); h.close(); });
  if (what.includes("wc")) {
    h.openTank("Tank 100"); await tick(5); h.card()._lastTap = null; const n0 = h.toasts.length;
    await profile("quick 💧 water change, tap → toast", async () => { R().querySelector("[data-wc]").click(); await h.waitToast(n0); });
    h.close();
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
