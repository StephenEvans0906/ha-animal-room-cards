// Z7: a phone with years of data signs in to a Home Assistant that has none yet. Every record is sent as its own
// todo.add_item call, one after another. Run: REPO=<checkout> node --expose-gc --max-old-space-size=8000 sync-first.js
// TANKS / PER pick the size (default the full 200 × 250).
const L = require("./lib.js");
L.ensureFlags(__filename);
const { tick, J } = L;
(async () => {
  const data = L.bigData(process.env.TANKS ? { tanks: +process.env.TANKS, per: +(process.env.PER || 250), years: 10 } : {});
  const ha = L.fakeHA({ tanks: [], log: [], supplies: [], deleted: [] });
  const g = await L.bootApp(data, { ha });
  const t0 = performance.now(); while (!/Waiting For Your OK/.test(g.$a("syncline").textContent)) { await tick(5); if (performance.now() - t0 > 120000) break; }
  g.$a("syncline").click(); const plan = g.$a("sp_text").textContent.replace(/\s+/g, " ");
  console.log(`plan shown after ${(performance.now() - t0).toFixed(0)} ms: "${plan.slice(0, 200)}"`);
  const c0 = ha.calls; let bytes = 0; const oSend = ha.WS.prototype.send; ha.WS.prototype.send = function (t) { bytes += t.length; return oSend.call(this, t); };
  const t1 = performance.now(); g.$a("sp_go").click();
  let last = 0; while (!/Synced With|Didn't Finish/.test(g.$a("syncline").textContent)) { await tick(50); if (performance.now() - last > 10000) { last = performance.now(); console.log(`  ${((performance.now() - t1) / 1000).toFixed(0)} s: ${ha.calls - c0} messages, HA log ${ha.lists["todo.fish_log"].length}`); } if (performance.now() - t1 > 1500000) break; }
  const ms = performance.now() - t1, n = ha.calls - c0;
  console.log(`OK → "${g.$a("syncline").textContent}" in ${(ms / 1000).toFixed(1)} s here, ${n} messages one after another, ${(bytes / 1e6).toFixed(1)} MB sent`);
  for (const rtt of [30, 80, 150]) console.log(`  at a ${rtt} ms round trip (home Wi-Fi to Nabu Casa or a remote URL), the waiting alone is ${(n * rtt / 60000).toFixed(0)} min, before Home Assistant's own time to save each item`);
  console.log(`HA now: ${ha.lists["todo.fish_tanks"].length} tanks, ${ha.lists["todo.fish_log"].length} log entries`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
