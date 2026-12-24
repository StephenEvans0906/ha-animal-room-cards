// Card size (test891): the dashboard bundle in Chromium, loaded the way Home Assistant loads a module resource from a
// commit-pinned jsDelivr URL. The guide data, Share Tank, Tank Journal and Calculators are fetched on first use from the
// same pinned folder (build/lazy.js), the card draws first and redraws once the guide is in, and a chunk that can't be
// fetched ends in a toast (no popup, no script error); the next tap tries again and works.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const http = require("http");
const zlib = require("zlib");
const J = JSON.stringify;
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const DIST = path.join(__dirname, "../dist");
const PIN = "/gh/StephenEvans0906/ha-animal-room-cards@0123456789abcdef0123456789abcdef01234567/dist/";

(async () => {
  let chromium = null; try { ({ chromium } = require("playwright")); } catch (e) {}
  let browser = null; if (chromium) { try { browser = await chromium.launch(); } catch (e) { browser = null; } }
  if (!browser && process.env.CI) throw new Error("test891: Chromium must be installed in CI (see .github/workflows/test.yml)");
  if (!browser) { console.log("test891: Chromium not available, skipped"); console.log("test891 ok"); return; }
  const got = [], down = new Set();
  const srv = http.createServer((q, r) => {
    const u = q.url.split("?")[0];
    if (u === "/") { r.setHeader("content-type", "text/html"); return r.end("<!DOCTYPE html><html><head></head><body></body></html>"); }
    got.push(u);
    const name = u.startsWith(PIN) ? u.slice(PIN.length) : null, f = name && path.join(DIST, name);
    if (!name || /[/\\]/.test(name) || !fs.existsSync(f) || [...down].some((d) => name.includes(d))) { r.statusCode = 404; return r.end("Not Found"); }
    r.setHeader("content-type", "application/javascript; charset=utf-8"); r.setHeader("content-encoding", "gzip");
    r.end(zlib.gzipSync(fs.readFileSync(f)));
  });
  await new Promise((res) => srv.listen(0, "127.0.0.1", res));
  const ORIGIN = `http://127.0.0.1:${srv.address().port}`;
  const tanks = [rec("The Jungle", { id: "j", name: "The Jungle", group: "Fish", volume: 29, volumeUnit: "gal", started: "2025-11-06", wcDays: 7, livestock: [{ name: "Neon Tetra", count: 12 }] })];
  const log = [rec("t", { id: "t1", tankId: "j", type: "test", p_no3: 12, date: "2026-12-20", sortKey: 1 })];
  const DATA = { "todo.fish_tanks": tanks, "todo.fish_log": log, "todo.fish_notes": [], "todo.fish_supplies": [], "todo.fish_deleted": [] };
  const errors = [];
  const open = async () => {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, isMobile: true, hasTouch: true });
    const q = await ctx.newPage(); q.on("pageerror", (e) => errors.push(e.message));
    await q.goto(ORIGIN + "/");
    // like Home Assistant's loadModule: a module script appended to <head>, with a cache-buster on the URL
    await q.evaluate((src) => new Promise((res, rej) => { const s = document.createElement("script"); s.type = "module"; s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }), `${ORIGIN}${PIN}ha-animal-room-cards.js?v=7`);
    return { ctx, q };
  };
  const mount = (q, n = 1) => q.evaluate(([DATA, n]) => {
    window.__toasts = []; document.addEventListener("hass-notification", (e) => window.__toasts.push(e.detail.message));
    for (let i = 0; i < n; i++) {
      const c = document.createElement("fish-room-card"); c.setConfig({}); document.body.appendChild(c);
      c.hass = { states: {}, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: DATA[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: { ok: true } }) }, callService: async () => {} };
    }
  }, [DATA, n]);
  // presses a button by script (a pointer tap on 🧮 in the header didn't reach it in headless Chromium here)
  const tap = (q, sel) => q.evaluate((sel) => document.querySelector("fish-room-card").shadowRoot.querySelector(sel).click(), sel);
  const R = (q, sel) => q.locator("fish-room-card").first().locator(sel);
  try {
    // ---- 1. everything reachable: chunks come from the pinned folder, on first use only ----
    {
      const { ctx, q } = await open();
      const st = await q.evaluate(() => ({ base: window.ARC.chunk.base, share: !!window.ARC.shareCard, journal: !!window.ARC.journal, calc: !!window.ARC.CALC, guide: window.SpeciesData.list.length }));
      assert.strictEqual(st.base, `${ORIGIN}${PIN}`, "chunks come from the folder the bundle was loaded from (the pinned commit)");
      assert.deepStrictEqual([st.share, st.journal, st.calc, st.guide], [false, false, false, 0], "nothing extra loaded with the bundle");
      assert.deepStrictEqual(got.filter((u) => u.includes(".js")), [`${PIN}ha-animal-room-cards.js`], "one file on page load");
      await mount(q);
      await q.waitForFunction(() => window.SpeciesData.list.length > 250 && window.PlantData.list.length > 100, null, { timeout: 10000 });
      assert.ok(got.includes(`${PIN}ha-animal-room-cards.guide.js`), "the guide is fetched once the card draws");
      await q.waitForTimeout(150);
      assert.strictEqual(await q.evaluate(() => document.querySelector("fish-room-card").speciesSearch("neon tetra")[0].id), "neon-tetra", "the card searches the guide once it is in");
      assert.ok(!got.some((u) => /\.(share|journal|calc)\.js$/.test(u)), "Share Tank, Tank Journal and Calculators not fetched before use");
      await R(q, "[data-open]").first().click(); await q.waitForTimeout(150);
      assert.ok(await R(q, "#sharebtn").count(), "📸 Share Tank shown before its code is fetched");
      await R(q, "#sharebtn").click();
      await R(q, '[data-shlayout="square"]').waitFor({ timeout: 10000 });
      assert.ok(got.includes(`${PIN}ha-animal-room-cards.share.js`), "Share Tank fetched on tap");
      await R(q, "#close").first().click(); await q.waitForTimeout(150);
      await q.evaluate(() => document.querySelector("fish-room-card")._jnOpen("all"));
      await R(q, '[data-jnper="year"]').waitFor({ timeout: 10000 });
      assert.ok(got.includes(`${PIN}ha-animal-room-cards.journal.js`), "Tank Journal fetched on open");
      await q.evaluate(() => { const c = document.querySelector("fish-room-card"); c._state.modal = null; c._render(); });
      await tap(q, "#calcopen");
      await q.waitForFunction(() => !!document.querySelector("fish-room-card").shadowRoot.querySelector(".modal.calc"), null, { timeout: 10000 });
      assert.ok(got.includes(`${PIN}ha-animal-room-cards.calc.js`), "Calculators fetched on tap");
      const js = got.filter((u) => u.endsWith(".js"));
      assert.strictEqual(js.length, new Set(js).size, `each file fetched once: ${js.join(", ")}`);
      assert.deepStrictEqual(await q.evaluate(() => window.__toasts), [], "no failure toasts");
      await ctx.close();
    }
    // ---- 2. chunks can't be fetched: a toast, no popup, no script error; the next tap tries again ----
    {
      got.length = 0; down.add(".guide.js"); down.add(".share.js"); down.add(".calc.js");
      const { ctx, q } = await open();
      await mount(q, 2); // two cards on one page: one guide toast, not two
      await q.waitForTimeout(600);
      const t1 = await q.evaluate(() => window.__toasts);
      assert.deepStrictEqual(t1, ["Couldn't load the species and plant guide. Check your connection."], `one guide toast: ${J(t1)}`);
      assert.deepStrictEqual(await q.evaluate(() => document.querySelector("fish-room-card").speciesSearch("neon tetra")), [], "without the guide: no matches, no error");
      assert.ok(await R(q, "[data-open]").count(), "the page still draws");
      await R(q, "[data-open]").first().click(); await q.waitForTimeout(150);
      await R(q, "#sharebtn").click(); await q.waitForTimeout(500);
      assert.strictEqual(await R(q, '[data-shlayout="square"]').count(), 0, "no Share popup");
      assert.strictEqual(await q.evaluate(() => window.__toasts.at(-1)), "Couldn't load Share Tank. Check your connection and try again.", "Share Tank: failure toast");
      await q.evaluate(() => { const c = document.querySelector("fish-room-card"); c._state.open = null; c._render(); });
      await tap(q, "#calcopen"); await q.waitForTimeout(500);
      assert.strictEqual(await q.evaluate(() => window.__toasts.at(-1)), "Couldn't load Calculators. Check your connection and try again.", "Calculators: failure toast");
      assert.ok(!(await q.evaluate(() => !!document.querySelector("fish-room-card").shadowRoot.querySelector(".modal.calc"))), "no Calculators popup");
      // back online: the next tap works
      down.clear();
      await tap(q, "#calcopen");
      await q.waitForFunction(() => !!document.querySelector("fish-room-card").shadowRoot.querySelector(".modal.calc"), null, { timeout: 10000 });
      await ctx.close();
    }
    assert.deepStrictEqual(errors, [], `no page errors: ${errors.join(" | ")}`);
  } finally { await browser.close(); srv.close(); }
  console.log("test891 ok");
})().catch((e) => { console.error(e); process.exit(1); });
