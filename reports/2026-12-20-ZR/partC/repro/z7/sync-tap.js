// Z7: a quick log tapped while a sync is running (big data, fake Home Assistant): how long until its toast?
// Run: REPO=<checkout> node --expose-gc --max-old-space-size=8000 sync-tap.js
const L = require("./lib.js");
L.ensureFlags(__filename);
const { tick } = L;
(async () => {
  const data = L.bigData(), ha = L.fakeHA(data);
  const g = await L.bootApp(data, { ha });
  for (let i = 0; i < 6000 && !/Synced With/.test(g.$a("syncline").textContent); i++) await tick(10);
  await tick(3000);
  const r = [];
  for (let j = 0; j < 3; j++) {
    g.openTank("Tank 080"); await tick(5);
    g.$a("ha_check").click(); await tick(30); // Sync Now (the button is on Phone Data, but it can be tapped from code while the card shows)
    const busy = /Syncing/.test(g.$a("syncline").textContent);
    g.card()._lastTap = null; const n0 = g.toasts.length; const t = performance.now(); g.R().querySelector("[data-wc]").click();
    const said = await g.waitToast(n0, 120000); const ms = performance.now() - t;
    let s2 = performance.now(); while (/Syncing/.test(g.$a("syncline").textContent)) await tick(0);
    console.log(`run ${j + 1}: sync running when tapped: ${busy}; tap → toast ${ms.toFixed(0)} ms ("${said}"); the sync went on ${(performance.now() - s2).toFixed(0)} ms after the toast`);
    r.push(ms); g.close(); await tick(6000);
  }
  console.log(`median tap → toast during a sync: ${L.med(r).toFixed(0)} ms here, ≈ ${(L.med(r) * L.FACTOR / 1000).toFixed(1)} s at ×${L.FACTOR}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
