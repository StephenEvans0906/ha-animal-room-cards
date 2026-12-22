// Layout at large font sizes and narrow phones (320-800px wide, 1x-2x text): header and welcome buttons wrap
// instead of spilling, Edit Tank rows fit, Money lists are capped with Show More, the tile gear chip is short,
// the Undo toast puts Undo under the text when there's no room. Static CSS checks + jsdom render checks, then
// (when Playwright and its browser are installed) real measurements in Chromium.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const SHARED = read("cards/shared.js"), ARC = read("cards/animal-room-cards.js");

// ---- fake data: a tank with 4 gear items never cleaned, 25 sales, 25 purchases, a tank with no start date ----
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J(d) });
const tanks = [
  rec("Essie's 40g Breeder", { id: "essie", group: "Fish", wcDays: 7, livestock: [{ name: "Bristlenose Pleco", count: 999999 }],
    equipmentList: [{ name: "FX4", kind: "canister", every: 1 }, { name: "Wave Pump", kind: "wavemaker", every: 1 }, { name: "Air Stone", kind: "airpump", every: 1 }, { name: "Sponge", kind: "sponge", every: 1 }] }),
];
const log = [];
for (let i = 0; i < 25; i++) {
  const d = `2026-${String(12 - Math.floor(i / 10)).padStart(2, "0")}-${String(1 + (i % 10)).padStart(2, "0")}`;
  log.push(rec("sale", { id: `s${i}`, tankId: "essie", type: "sale", what: `Pleco ${i}`, count: 1, price: 10, buyer: "Pat", cat: "Fish", date: d, sortKey: 100 + i }));
  log.push(rec("buy", { id: `b${i}`, tankId: "essie", type: "expense", what: `Food ${i}`, price: 2, cat: "Other", date: d, sortKey: 100 + i }));
}
const DATA = { "todo.fish_tanks": tanks, "todo.fish_log": log, "todo.fish_notes": [], "todo.fish_supplies": [], "todo.fish_deleted": [] };

(async () => {
  // ---- 1. CSS rules exist (shared STYLE, fish theme, app toast) ----
  {
    const style = SHARED.slice(SHARED.indexOf("const STYLE = `"));
    assert.ok(/button\.primary \{[^}]*white-space: normal/.test(style), "N1: primary buttons wrap their text instead of spilling");
    const m560 = style.match(/@media \(max-width: 560px\) \{([^\n]*)\}/)[1];
    assert.ok(!/nowrap|ellipsis/.test(m560), "N1: phone header buttons don't use nowrap/ellipsis");
    assert.ok(/\.hbtns \{[^}]*flex-wrap: wrap/.test(m560), "N1: phone header buttons wrap to a second row");
    assert.ok(!/\.hbtns:not\(\.four\) \{ flex-wrap: nowrap/.test(style), "N1: no nowrap header row at <=440px");
    const m561 = style.match(/@media \(min-width: 561px\) \{ \.head[^\n]*/)[0];
    assert.ok(/\.hbtns \{[^}]*flex-wrap: wrap;[^}]*\}/.test(m561) && /\.head \{ flex-wrap: wrap; \}/.test(m561) && !/nowrap|flex-shrink: 0/.test(m561), "N2: wide header buttons wrap when there isn't room");
    assert.ok(/\.row2 \{[^}]*flex-wrap: wrap/.test(style) && /\.row2 button \{ flex: 0 1 auto; max-width: 100%; \}/.test(style), "N4: .row2 buttons wrap/shrink");
    assert.ok(/\.row2 > label \{ display: flex; flex-direction: column; justify-content: space-between; min-width: min\(100%, calc\(8ch \+ 22px\)\); \}/.test(style), "R1 10b: side-by-side inputs line up when a label wraps");
    assert.ok(/\.kv > span:first-child \{[^}]*nowrap/.test(style) && !/\.kv span:first-child \{[^}]*nowrap/.test(style), "N4: only the kv key is nowrap, not nested value spans");
    assert.ok(/\.mrow \{ grid-column: 1 \/ -1; display: grid;/.test(style) && SHARED.includes('<div class="mrow">'), "R1: Money breakdown rows share one grid (name, In, Spent, Net) on a phone");
    assert.ok(/\.sect2 > button \{ white-space: normal; margin-left: auto; max-width: 100%; \}/.test(style), "section heading buttons drop under the heading instead of squeezing");
    const theme = ARC.slice(ARC.indexOf("const F_THEME = `"));
    assert.ok(/\.modal \{ container-type: inline-size; \}/.test(theme), "fish popups are size containers");
    assert.ok(/@container \(max-width: 40ch\)/.test(theme) && !/@media \(max-width: 400px\)/.test(theme), "N3/N4: Edit Tank rows switch to two lines by popup width in ch (follows text size, also Android font scale)");
    assert.ok(/\.erow\[data-row="ls"\] \{ grid-template-columns: minmax\(0, 1fr\) max\(72px, calc\(6ch \+ 26px\)\) 44px; \}/.test(theme), "N3: Count box fits 6 digits (✕ 44px, test121)");
    assert.ok(/@container \(max-width: 40ch\) \{\n  \.erow\[data-row="ls"\] \{ grid-template-columns: minmax\(0, 1fr\) calc\(6ch \+ 26px\) 44px; \}/.test(theme), "N3: Count box fits 6 digits on narrow phones");
    assert.ok(/\.inputs \{[^}]*minmax\(max\(130px, 14ch\), 1fr\)/.test(theme), "R1 10c: water test boxes go to one column at large text so their labels fit");
    assert.ok(ARC.includes('<option value="">None (No Targets)</option>'), "R1 10c: shorter water preset option");
    assert.ok(/@container \(max-width: calc\(13ch \+ 116px\)\)/.test(theme), "N6: gear Kind gets its own line when too narrow");
    assert.ok(/\.erow\.rhead > span \{ font-size: \.78em; min-width: 0; overflow-wrap: break-word; \}/.test(theme), "N4: Edit Tank row headers wrap instead of overlapping");
    const html = read("app/www/index.html");
    assert.ok(/\.toast \{ flex-wrap: wrap;/.test(html) && /\.toast span \{ flex: 1 1 18ch;/.test(html) && /\.toast button \{[^}]*margin: 0 0 0 auto;/.test(html), "N5: Undo goes under the toast text when there's no room");
    // R1 10c: shorter placeholders (Title Case)
    const ph = ARC.match(/const F_PH_BY = (\{.*\});/)[1];
    for (const s of ph.match(/"[^"]*"(?=\s*[,}])/g).map((x) => x.slice(1, -1)).filter((x) => /[A-Z]/.test(x[0]) && x.length > 3)) assert.ok(s.length <= 30, "placeholder short enough for a 320px phone: " + s);
    assert.ok(ARC.includes('expense: { what: "What (e.g. FX4 Impeller)", price: "Total $ Incl. Ship/Tax" }'), "expense placeholders shortened");
    assert.ok(ARC.includes('placeholder="e.g. Prime, API Master Kit"') && ARC.includes('whatPh: "e.g. FX4 Impeller, Food"'), "supply/purchase placeholders shortened");
  }

  // ---- 2. jsdom: tile gear chip summarised; Money lists capped at 20 with Show More ----
  {
    const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
    const w = dom.window; w.eval(SHARED); w.eval(ARC);
    const hass = { states: {}, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: DATA[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: { ok: true } }) }, callService: async () => {} };
    const F = w.document.createElement("fish-room-card"); F.setConfig({}); w.document.body.appendChild(F); F.hass = hass;
    await tick(60);
    const r = F.shadowRoot;
    const chip = [...r.querySelectorAll(".tile .badge")].map((b) => b.textContent).find((t) => t.includes("🧽"));
    assert.ok(chip, "gear chip shown");
    assert.ok(/^🧽 FX4, Wave Pump Overdue \+2$/.test(chip), "N7: gear chip lists 2 names (Overdue / Due said apart, test121) then +N: " + chip);
    r.getElementById("moneyopen").click();
    const lines = () => r.querySelectorAll(".modal .logline").length;
    r.querySelector('[data-mper="all"]').click(); r.querySelector('[data-mtab="sales"]').click();
    assert.strictEqual(lines(), 20, "Money shows the newest 20 sales");
    assert.ok(r.getElementById("salemore") && !r.getElementById("buymore"), "Show More on the list shown");
    assert.ok(r.querySelector(".modal").textContent.includes("Showing the newest 20 of 25"), "says how many are shown");
    assert.strictEqual(r.getElementById("salemore").textContent, "Show More", "Title Case label");
    const monthSum = [...r.querySelectorAll(".modal .mmonth")].map((e) => e.textContent).find((t) => /October 2026/.test(t));
    assert.ok(monthSum && monthSum.includes("$50"), "a month cut by the cap still totals every sale in it: " + monthSum);
    r.getElementById("salemore").click();
    assert.strictEqual(lines(), 25, "Show More on sales shows the rest");
    assert.ok(!r.getElementById("salemore"), "sales button gone");
    r.querySelector('[data-mtab="buys"]').click();
    assert.strictEqual(lines(), 20, "the newest 20 purchases"); assert.ok(r.getElementById("buymore"), "purchases Show More");
    r.getElementById("buymore").click();
    assert.strictEqual(lines(), 25, "Show More on purchases shows the rest");
    r.getElementById("close").click(); r.getElementById("moneyopen").click(); r.querySelector('[data-mper="all"]').click(); r.querySelector('[data-mtab="buys"]').click();
    assert.strictEqual(lines(), 20, "reopening Money starts at 20 again");
    F.remove();
  }

  // ---- 3. Chromium measurements (skipped when Playwright or its browser isn't installed) ----
  let chromium = null; try { ({ chromium } = require("playwright")); } catch (e) {}
  let browser = null; if (chromium) { try { browser = await chromium.launch(); } catch (e) { browser = null; } }
  if (!browser && process.env.CI) throw new Error("test52: Chromium must be installed in CI (see .github/workflows/test.yml)");
  if (!browser) { console.log("test52: Chromium not available, skipped the measured part"); console.log("test52 ok"); return; }
  const bad = [];
  try {
    for (const W of [320, 360, 412, 690, 800]) for (const Z of [100, 130, 150, 200]) {
      const ctx = await browser.newContext({ viewport: { width: W, height: 800 }, isMobile: true, hasTouch: true }); const p = await ctx.newPage();
      await p.setContent(`<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html{-webkit-text-size-adjust:${Z}%;text-size-adjust:${Z}%} body{margin:0;font-family:sans-serif}</style></head><body></body></html>`);
      await p.addScriptTag({ content: SHARED }); await p.addScriptTag({ content: ARC });
      await p.evaluate((DATA) => { const c = document.createElement("fish-room-card"); c.setConfig({}); document.body.appendChild(c);
        c.hass = { states: {}, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: DATA[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: { ok: true } }) }, callService: async () => {} }; }, DATA);
      await p.waitForTimeout(250);
      const at = `${W}px@${Z}%`;
      const wide = (label) => p.evaluate(([label, W]) => { const out = []; const R = document.querySelector("fish-room-card").shadowRoot; const ov = R.getElementById("ov");
        if (document.scrollingElement.scrollWidth > W + 1) out.push(`${label}: page ${document.scrollingElement.scrollWidth} wide`);
        if (ov && ov.scrollWidth > ov.clientWidth + 1) out.push(`${label}: popup scrolls sideways ${ov.scrollWidth}>${ov.clientWidth}`);
        for (const b of R.querySelectorAll(".hbtns button, #firsttank, #moneybuy, #moneysale")) if (b.scrollWidth > b.clientWidth + 1) out.push(`${label}: button text cut ${b.textContent.trim()}`);
        return out; }, [label, W]);
      bad.push(...await wide(`${at} home`));
      await p.evaluate(() => document.querySelector("fish-room-card").shadowRoot.getElementById("moneyopen").click()); await p.waitForTimeout(100);
      bad.push(...await wide(`${at} money`));
      await p.evaluate(() => document.querySelector("fish-room-card").shadowRoot.getElementById("close").click());
      await p.evaluate(() => document.querySelector("fish-room-card").shadowRoot.querySelector("[data-open]").click()); await p.waitForTimeout(100);
      bad.push(...await wide(`${at} tank`));
      await p.evaluate(() => document.querySelector("fish-room-card").shadowRoot.getElementById("editbtn").click()); await p.waitForTimeout(150);
      bad.push(...await wide(`${at} edit tank`));
      bad.push(...await p.evaluate((at) => { const out = []; const R = document.querySelector("fish-room-card").shadowRoot;
        const cnt = R.querySelector("#rows_ls .r-count"); if (cnt.scrollWidth > cnt.clientWidth + 1) out.push(`${at}: Count box cuts ${cnt.value} (${cnt.scrollWidth}>${cnt.clientWidth})`);
        const cv = document.createElement("canvas").getContext("2d");
        for (const s of R.querySelectorAll("#rows_gear .r-kind")) { const cs = getComputedStyle(s); cv.font = `${cs.fontSize} ${cs.fontFamily}`; const tw = cv.measureText(s.options[s.selectedIndex].textContent).width; const iw = s.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 16; if (tw > iw + 2) out.push(`${at}: Kind select cuts ${s.value} (${Math.round(tw)}>${Math.round(iw)})`); }
        const hs = [...R.querySelectorAll(".erow.rhead > span")].filter((e) => e.offsetParent).map((e) => ({ e, r: e.getBoundingClientRect() }));
        for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) { const a = hs[i].r, b = hs[j].r; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) out.push(`${at}: row headers overlap ${hs[i].e.textContent}/${hs[j].e.textContent}`); }
        return out; }, at));
      await ctx.close();
    }
    // N5: the app's Undo toast with a long message: one line with Undo beside it at 1x, Undo under the text at 1.5x+
    const css = read("app/www/index.html").match(/<style>([\s\S]*?)<\/style>/)[1];
    for (const [W, Z] of [[360, 100], [320, 100], [360, 150], [320, 200], [412, 200]]) {
      const ctx = await browser.newContext({ viewport: { width: W, height: 700 }, isMobile: true }); const p = await ctx.newPage();
      await p.setContent(`<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css} html{-webkit-text-size-adjust:${Z}%;text-size-adjust:${Z}%}</style></head><body><div id="toast" class="toast"><span id="toasttext">✅ Logged: 2026-12-15 · Essie's 40g Breeder · Water Change · 30%</span><button id="toastact">Undo</button></div></body></html>`);
      const m = await p.evaluate(() => { const t = document.getElementById("toast").getBoundingClientRect(), s = document.getElementById("toasttext").getBoundingClientRect(), b = document.getElementById("toastact").getBoundingClientRect(); return { h: t.height, below: b.top >= s.bottom - 1, right: t.right - b.right, tw: s.width, toastW: t.width }; });
      if (Z === 100 && W === 360 && m.below) bad.push(`toast ${W}@${Z}: Undo should sit beside the text at normal size`);
      if (Z >= 150 && !m.below) bad.push(`toast ${W}@${Z}: Undo should go under the text (text ${Math.round(m.tw)}px wide)`);
      if (m.below && m.right > 20) bad.push(`toast ${W}@${Z}: Undo should stay at the right`);
      if (m.h > 0.45 * 700) bad.push(`toast ${W}@${Z}: toast too tall ${Math.round(m.h)}px`);
      await ctx.close();
    }
  } finally { await browser.close(); }
  assert.deepStrictEqual(bad, [], "no sideways scroll or cut text:\n" + bad.join("\n"));
  console.log("test52 ok");
})().catch((e) => { console.error(e); process.exit(1); });
