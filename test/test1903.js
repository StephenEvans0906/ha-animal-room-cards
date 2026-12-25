// Store Pro sheet with no billing plugin (test1903): Corkbark's (and Leaflitter's) store build with no store billing on the
// phone (a browser, a phone without Google Play) says so on the Pro sheet instead of staying on "Loading prices…" for ever.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
const RB = require("../apps/reptile/www/rbilling.js"), IB = require("../apps/isopod/src/isobilling.js");
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
(async () => {
  // ---- the billing parts: the message is set and the screen is told to redraw ----
  for (const [B, name, who] of [[RB, "Corkbark Pro", "Corkbark"], [IB, "Leaflitter Pro", "Leaflitter"]]) {
    for (const ios of [false, true]) {
      let changed = 0;
      const b = B.create({ plugin: null, storage: mem(), ios, name, onChange: () => { changed++; } });
      const r = await b.loadPrices();
      assert.strictEqual(r, null);
      assert.ok(changed >= 1, `${who}${ios ? " (iPhone)" : ""}: the sheet is told to redraw`);
      assert.ok(/can't be bought here/.test(b.state.priceErr) && (ios ? /App Store/ : /Google Play/).test(b.state.priceErr), `${who}: ${b.state.priceErr}`);
    }
  }
  console.log("ok - billing: no plugin → a clear message and a redraw (Corkbark, Leaflitter; Android and iPhone)");
  // ---- Corkbark's store build in a browser: More → Corkbark Pro ----
  const build = { number: 9, commit: "abcdef1234", date: "2026-12-25", store: "play", proForAll: false };
  const h = await boot({}, Date.parse("2026-12-24T15:00:00"), (w) => { w.fetch = async (u) => (/build\.json/.test(String(u)) ? { ok: true, json: async () => build } : { ok: false }); });
  assert.ok(h.R.billing, "the store build has billing");
  await h.click('[data-act="tab"][data-t="more"]');
  await h.click('[data-act="more:pro"]'); await h.sleep(60);
  const t = h.$(".sheet").textContent;
  assert.ok(!/Loading prices/.test(t), "not stuck on Loading prices…");
  assert.ok(/Google Play Billing isn't available on this phone, so .+ Pro can't be bought here\./.test(t), t);
  assert.ok(h.$('.sheet [data-act="close"]') && h.$('.sheet [data-act="prorestore"]'), "Not Now and Restore Purchase are still there");
  console.log("ok - Corkbark store build: the Pro sheet says billing isn't available");
  console.log("test1903: all passed"); process.exit(0);
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
