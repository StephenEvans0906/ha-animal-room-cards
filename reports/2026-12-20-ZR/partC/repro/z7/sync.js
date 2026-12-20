// Z7 sync timings in the app shell against a fake Home Assistant (fake WebSocket, answers at once: CPU time only).
// Big data both sides. Run: REPO=<checkout> node --expose-gc --max-old-space-size=8000 sync.js
const L = require("./lib.js");
L.ensureFlags(__filename);
const { tick, J, P, report } = L;
const waitFor = async (fn, max = 180000) => { const t = performance.now(); while (!fn()) { await tick(0); if (performance.now() - t > max) return -1; } return performance.now() - t; };
(async () => {
  const gc = global.gc || (() => {});
  console.log(`load ${L.load()}, factor ×${L.FACTOR}`);
  const data = L.bigData(), photos = L.photoRows(data);
  const bytes = (ha) => Object.values(ha.lists).reduce((n, l) => n + J(l).length, 0);
  // S1: first sign-in, Home Assistant already holds the same data: no plan to OK, it just syncs
  { const r = []; let ha;
    for (let i = 0; i < 3; i++) { gc(); ha = L.fakeHA(data); const g = await L.bootApp(data, { ha, photos }); const w = await waitFor(() => /Synced With/.test(g.$a("syncline").textContent)); r.push(g.start + w); g.w.close(); }
    report("First sync, same data both sides: app start → \"Synced\"", L.med(r), `(includes the app start; ${ha.calls} messages; HA lists ${(bytes(ha) / 1e6).toFixed(1)} MB read)`); }
  // S2: first sync where they differ: 300 entries only on the phone, 300 only in HA → plan → OK → synced
  let g, ha;
  { const rv = [], ok = []; let msgs = 0, plan = "";
    for (let i = 0; i < 3; i++) {
      gc(); const phone = { ...data, log: data.log.slice(0, data.log.length - 300) }; const haData = { ...data, log: data.log.slice(300) };
      if (g) g.w.close(); ha = L.fakeHA(haData); g = await L.bootApp(phone, { ha, photos });
      const w = await waitFor(() => /Waiting For Your OK/.test(g.$a("syncline").textContent)); rv.push(w);
      g.$a("syncline").click(); plan = g.$a("sp_text").textContent.replace(/\s+/g, " ");
      const c0 = ha.calls; const t = performance.now(); g.$a("sp_go").click();
      const w2 = await waitFor(() => /Synced With/.test(g.$a("syncline").textContent)); ok.push(w2 < 0 ? -1 : performance.now() - t); msgs = ha.calls - c0;
    }
    report("First sync, 300 entries differ each way: tiles shown → plan waiting for OK", L.med(rv), `(plan: "${plan.slice(0, 140)}")`);
    report("  OK → \"Synced\" (300 written to HA, 300 to the phone, recount)", L.med(ok), `(${msgs} messages)`); }
  // S3: 200 entries edited and 20 added in HA (the dashboard), then Sync Now
  { const r = []; let msgs = 0, said = "";
    for (let j = 0; j < 3; j++) {
      const R0 = L.rng(5 + j), LG = ha.lists["todo.fish_log"];
      for (let k = 0; k < 200; k++) { const it = LG[Math.floor(R0() * LG.length)]; const d = P(it.description); d.note = `edited in HA ${j}-${k}`; d.updated = Date.now() + 1000 + k; it.description = J(d); }
      for (let k = 0; k < 20; k++) LG.push({ uid: `ha-x${j}-${k}`, summary: "2026-12-19 · Tank 050 · Water Change · 25%", status: "needs_action", description: J({ id: `hax-${j}-${k}`, tankId: "t50", type: "wc", pct: 25, date: "2026-12-19", sortKey: L.AT + k, updated: Date.now() + 2000 + k, v: 1 }) });
      g.$a("dataopen").click(); await tick(10); const c0 = ha.calls, d0 = g.$a("ha_detail").textContent; const t = performance.now(); g.$a("ha_check").click();
      await waitFor(() => g.$a("ha_detail").textContent !== d0 && !/Syncing/.test(g.$a("syncline").textContent)); r.push(performance.now() - t); msgs = ha.calls - c0; said = g.$a("ha_detail").textContent;
      g.$a("back").click(); await tick(5000); // let a follow-up sync (after the recount) run
    }
    report("Sync Now: 200 entries edited + 20 added in HA → phone", L.med(r), `(${msgs} messages; "${said.slice(0, 120)}")`); }
  // S4: Sync Now with nothing to change
  { const r = []; for (let j = 0; j < 3; j++) { g.$a("dataopen").click(); await tick(10); const d0 = g.$a("ha_detail").textContent; const t = performance.now(); g.$a("ha_check").click(); await tick(1); await waitFor(() => !/Syncing/.test(g.$a("syncline").textContent)); r.push(performance.now() - t); g.$a("back").click(); await tick(50); }
    report("Sync Now with nothing to change", L.med(r)); }
  // S5: one quick log on the phone: the automatic sync it starts (about 4 s later)
  { const r = []; for (let j = 0; j < 3; j++) { const n0 = g.toasts.length, w0 = ha.writes; g.openTank("Tank 060"); await tick(5); g.card()._lastTap = null; g.R().querySelector("[data-wc]").click(); await g.waitToast(n0); g.close();
      await waitFor(() => /Syncing/.test(g.$a("syncline").textContent), 20000); const t = performance.now(); await waitFor(() => !/Syncing/.test(g.$a("syncline").textContent)); r.push(performance.now() - t); await tick(200); }
    report("Automatic sync after one quick log (sync itself)", L.med(r), `(HA writes so far ${ha.writes})`); }
  console.log(`load ${L.load()}`);
  require("fs").writeFileSync(require("path").join(__dirname, "..", "..", "out", "sync-timings.json"), J(L.rows, null, 1));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
