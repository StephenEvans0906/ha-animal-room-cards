// test1241: in Chromium with the CPU slowed 4x, the big room with photos (26 tanks, a photo on each, ~800 log entries):
// 1. opening a tank and Today → Tanks stay inside their time budgets (reference ms on the Dec 2026 cloud box, about 2x
//    what it measured after the Dec 25 pass, scaled by the same calibration as test790 / test1081; a save each round, so
//    Today is drawn from scratch every time, as in test1081);
// 2. off-screen tank cards skip layout (content-visibility) and a page drawn from scratch while scrolled down still shows
//    the same tank at the top (each card stands in at its last height);
// 3. the Log sheet's tank chips keep where they were scrolled sideways across a redraw (scroll positions are read only
//    from what was scrolled).
// CI fails if Chromium is missing, like test790.
const assert = require("assert");
const BUDGET = { openTank: 180, tanksTab: 200 }; // (before the pass: 131-143 / 134-150; after: 74-87 / 87-100)
(async () => {
  if (process.env.NO_BROWSER) { console.log("test1241 skipped (NO_BROWSER)"); return; }
  let chromium = null; try { ({ chromium } = require("playwright")); } catch (e) {}
  let browser = null; if (chromium) { try { browser = await chromium.launch(); } catch (e) { browser = null; } }
  if (!browser && process.env.CI) throw new Error("test1241: Chromium must be installed in CI (see .github/workflows/test.yml)");
  if (!browser) { console.log("test1241: Chromium not available, skipped"); return; }
  const { open } = require("./perf/harness.js"), { make } = require("./perf/bigroom.js"), { calibrate, REF_CAL } = require("./perf/budget.js");
  const lists = make({ tanks: 26, log: 800, tests: 120, money: 80, rows: 130, plants: 78, supplies: 20 });
  const h = await open({ lists, rate: 1, width: 412, height: 915, browser });
  try {
    await h.page.goto(h.base, { waitUntil: "load" });
    await h.page.waitForFunction(() => window.ARC && window.ARC.photos);
    await h.page.evaluate(async (ids) => { // (a 1280 x 960 photo on every tank, as in test1081)
      const P = window.ARC.photos, c = document.createElement("canvas"); c.width = 1280; c.height = 960; const g = c.getContext("2d");
      for (const [n, id] of ids.entries()) {
        for (let i = 0; i < 300; i++) { g.fillStyle = `hsl(${(n * 37 + i * 13) % 360},60%,${30 + (i % 40)}%)`; g.fillRect((i * 97 + n * 11) % 1280, (i * 53 + n) % 960, 60 + (i % 90), 40 + (i % 70)); }
        await P.add(P.tankKey(id), c.toDataURL("image/jpeg", 0.8));
      }
    }, lists.tanks.map((r) => JSON.parse(r.description).id));
    await h.cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await h.launch();
    await h.wait(5000);
    const cal = [await calibrate(h), await calibrate(h), await calibrate(h)].sort((a, b) => a - b)[1], speed = +(cal / REF_CAL).toFixed(2);
    const names = lists.tanks.map((r) => JSON.parse(r.description).name);
    const send = (service, data) => h.page.evaluate(([service, data]) => document.querySelector("fish-room-card")._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }).then((r) => r.response), [service, data]);

    // ---- 1. the two taps, against their budgets ----
    const res = { openTank: [], tanksTab: [] };
    for (let rep = 0; rep < 3; rep++) {
      res.openTank.push(await h.time("R.querySelectorAll('[data-open]')[3].click()", "R.getElementById('ov')"));
      await h.wait(300);
      await h.time("R.getElementById('close').click()", "!R.getElementById('ov')");
      await h.wait(300);
      res.tanksTab.push(await h.time("document.getElementById('nav_today').click(); await new Promise((r) => setTimeout(r, 0)); document.getElementById('nav_tanks').click()", "R.querySelector('[data-open]')"));
      await h.wait(300);
      const r = await send("fish_log", { tank: names[rep + 5], type: "wc", pct: 20, date: "2026-12-20" }); // (a change: Today is drawn from scratch next round)
      assert.ok(r && r.ok !== false, `logged: ${JSON.stringify(r)}`);
      await h.wait(700);
    }
    const best = Object.fromEntries(Object.entries(res).map(([k, v]) => [k, Math.min(...v)]));
    console.log("test1241 timings", JSON.stringify(res), "best", JSON.stringify(best), "speed", speed);
    for (const [k, b] of Object.entries(BUDGET)) { const lim = Math.round(b * Math.max(0.5, speed)); assert.ok(best[k] > 0 && best[k] <= lim, `${k}: ${best[k]} ms, over its budget of ${lim} ms (speed ${speed})`); }
    await h.cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });

    // ---- 2. off-screen cards, and the place on a page drawn from scratch ----
    const cv = await h.page.evaluate(() => { const e = document.querySelector("fish-room-card").shadowRoot.querySelector(".tcw"), s = getComputedStyle(e); return [s.contentVisibility, s.overflowClipMargin]; });
    assert.deepStrictEqual(cv, ["auto", "6px"], `tank cards skip layout off screen, focus ring kept (${cv})`);
    const topTank = () => h.page.evaluate(() => {
      const R = document.querySelector("fish-room-card").shadowRoot, el = R.elementFromPoint(206, 200), w = el && el.closest(".tcw, .trw");
      const b = w && w.querySelector("[data-open]"); return b ? [b.dataset.open, Math.round(w.getBoundingClientRect().top)] : ([null, window.scrollY, el && el.outerHTML.slice(0, 120), document.scrollingElement.scrollHeight]);
    });
    await h.page.evaluate(async () => { // scroll down the whole page (every card drawn once) and back to the 13th card
      const fr = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));
      for (let y = 0; y < document.scrollingElement.scrollHeight; y += 500) { window.scrollTo(0, y); await fr(); }
      const R = document.querySelector("fish-room-card").shadowRoot, c = R.querySelectorAll(".tcw")[12];
      window.scrollTo(0, 0); await fr(); window.scrollTo(0, c.getBoundingClientRect().top - 150); await fr(); await fr();
    });
    await h.wait(2500); // (the cards' heights are noted while the phone is idle)
    const before = await topTank();
    assert.ok(before, "a tank card at the top");
    await h.page.evaluate(() => { document.querySelector("fish-room-card").shadowRoot.querySelector("ha-card.app").__old = 1; });
    // (a tank below the screen changes: the cards above keep their height, so the one at the top must stay put)
    const lastUid = await h.page.evaluate(() => { const b = [...document.querySelector("fish-room-card").shadowRoot.querySelectorAll(".tcw > [data-open]")].pop(); return b.dataset.open; });
    const below = JSON.parse(lists.tanks.find((r) => r.uid === lastUid).description).name;
    const r2 = await send("fish_log", { tank: below, type: "wc", pct: 30, date: "2026-12-20" });
    assert.ok(r2 && r2.ok !== false, `logged a water change: ${JSON.stringify(r2)}`);
    await h.wait(800);
    const redrawn = await h.page.evaluate(() => !document.querySelector("fish-room-card").shadowRoot.querySelector("ha-card.app").__old);
    assert.ok(redrawn, "the page was drawn from scratch (a tank's card changed)");
    const after = await topTank();
    assert.ok(after && after[0] === before[0], `the same tank at the top after a draw from scratch (${before} → ${after})`);
    assert.ok(Math.abs(after[1] - before[1]) <= 12, `in about the same place (${before[1]} → ${after[1]} px)`);
    await h.page.evaluate(() => window.scrollTo(0, 0));

    // ---- 3. the Log sheet's chips keep where they were scrolled ----
    await h.time("R.getElementById('appfab').click()", "R.getElementById('sheetov')");
    await h.time("[...R.querySelectorAll('#sheetov [data-logtank]')][14].click()", "true");
    await h.wait(900); // (the picked chip is brought into view: a smooth scroll)
    const x0 = await h.page.evaluate(() => document.querySelector("fish-room-card").shadowRoot.querySelector("#sheetov .tanks").scrollLeft);
    assert.ok(x0 > 100, `the picked chip far along the row is scrolled to (${x0})`);
    const x1 = await h.page.evaluate(async () => { const c = document.querySelector("fish-room-card"); c._render(); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 50))); return c.shadowRoot.querySelector("#sheetov .tanks").scrollLeft; });
    assert.ok(Math.abs(x1 - x0) <= 1, `a redraw keeps the row where it was (${x0} → ${x1})`);
    await h.time("R.getElementById('sheetclose').click()", "!R.getElementById('sheetov')");
    assert.deepStrictEqual(h.errors, [], "no page errors");
  } finally { await h.close(); await browser.close(); }
  console.log("test1241 ok");
})().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
