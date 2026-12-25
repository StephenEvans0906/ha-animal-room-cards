// Breeding view screenshots (docs/design/fish-breeding/*.png): the store-shots app harness (real app/www and card, a
// pretend Capacitor shell, the store's sample tanks) plus a shrimp rack and a grow-out tank with a breeding history.
// Run: node docs/design/fish-breeding/capture.js   (DPR=2 by default, 360x640 phone)
const S = require("../../../scripts/store-shots.js");
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const OUT = __dirname, DPR = +(process.env.DPR || 2);
(async () => {
  const srv = await S.serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch();
  try {
    const h = await S.openApp({ newContext: (o) => b.newContext({ ...o, viewport: S.VIEW, deviceScaleFactor: DPR }) }, url, { photos: false });
    const bad = await h.page.evaluate(async () => {
      const c = document.querySelector("fish-room-card"), out = [];
      const send = async (service, data) => { const r = await c._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }); if (!r || !r.response || r.response.ok === false) out.push(`${service}: ${JSON.stringify(r && r.response)}`); };
      const log = (t, a) => send("fish_log", { tank: t, ...a });
      await send("fish_tank_update", { add: true, tank: "Shrimp Rack 1", changes: { group: "Shrimp", size: "10 gal", wcDays: 7, livestock: [] } });
      await send("fish_tank_update", { add: true, tank: "Grow Out", changes: { group: "Shrimp", size: "5 gal", wcDays: 7, livestock: [] } });
      await log("Shrimp Rack 1", { type: "added", what: "Cherry Shrimp", count: 10, date: "2026-09-20" });
      await log("Shrimp Rack 1", { type: "count", what: "Cherry Shrimp", count: 18, date: "2026-10-25" });
      await log("Shrimp Rack 1", { type: "berried", what: "Cherry Shrimp", count: 2, date: "2026-10-30" });
      await log("Shrimp Rack 1", { type: "fry", what: "Cherry Shrimp", count: 20, date: "2026-11-28" });
      await log("Shrimp Rack 1", { type: "birth", what: "Cherry Shrimp", count: 24, date: "2026-11-29" });
      await send("fish_move", { from: "Shrimp Rack 1", to: "Grow Out", what: "Cherry Shrimp", count: 15, date: "2026-12-06", fry: true });
      await log("Shrimp Rack 1", { type: "berried", what: "Cherry Shrimp", count: 3, date: "2026-12-10" });
      await log("Shrimp Rack 1", { type: "added", what: "Ramshorn Snails", count: 4, date: "2026-11-01" });
      await log("Shrimp Rack 1", { type: "spawn", what: "Ramshorn Snails", count: 30, date: "2026-12-12" });
      await log("Shrimp Rack 1", { type: "birth", what: "Ramshorn Snails", count: 18, date: "2026-12-18" });
      await log("Guppy Tank", { type: "fry", what: "Endler Guppies", count: 6, date: "2026-12-15" });
      return out;
    });
    if (bad.length) throw new Error(bad.join("\n"));
    await h.wait(500);
    const shot = async (name) => { await h.wait(350); await h.page.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log(name); };
    const scrollTo = async (sel, top = 80) => { await h.page.evaluate(([sel, top]) => { const R = document.querySelector("fish-room-card").shadowRoot, el = R.querySelector(sel); if (!el) return; let p = el.parentElement; while (p && !(p.scrollHeight > p.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement; p = p || document.scrollingElement; p.scrollTop += el.getBoundingClientRect().top - top; }, [sel, top]); };
    await h.page.click("#nav_tanks"); await h.wait(300);
    await h.R(".tc, .trow, [data-open]").filter({ hasText: "Shrimp Rack 1" }).first().click(); await h.wait(600);
    await h.R("#tt-livestock").click(); await h.wait(400);
    await scrollTo(".brlist", 60); await shot("01-tank-breeding-card");
    await scrollTo('[data-brrowcard="Cherry Shrimp"] .brchartw', 140); await shot("02-tank-colony-chart");
    await scrollTo('[data-brrowcard="Ramshorn Snails"]', 60); await shot("03-tank-snails-card");
    await h.R('[data-brrowcard="Cherry Shrimp"] [data-brlog="berried"]').click(); await h.wait(500);
    await scrollTo("#ev", 120); await shot("04-log-berried-prefilled");
    await h.R("#tt-livestock").click(); await h.wait(300);
    await h.R('[data-brrowcard="Cherry Shrimp"] [data-brmove]').click(); await h.wait(500); await shot("05-move-fry");
    await h.R("#mvcancel").click(); await h.wait(300);
    await h.R("#close").click(); await h.wait(400);
    for (let i = 0; i < 3 && !(await h.R("#bropen").count()); i++) { await h.page.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot; window.scrollTo(0, 0); R.getElementById("appmenu").click(); }); await h.wait(500); }
    await shot("06-tanks-menu");
    await h.R("#bropen").click(); await h.wait(500); await shot("07-room-breeding");
    await h.page.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot; const ov = R.querySelector("#ov .modal"); if (ov) ov.scrollTop = 9999; }); await shot("08-room-breeding-growth");
    await h.page.evaluate(() => { window.SiphonPro.active = false; document.querySelector("fish-room-card")._render(); }); await h.wait(300);
    await h.page.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot; const ov = R.querySelector("#ov .modal"); if (ov) ov.scrollTop = 9999; }); await shot("09-room-breeding-free");
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
