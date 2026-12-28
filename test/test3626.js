// R11 finding 13 (part K 6-8, 12), Leaflitter's look in Chromium: at big text the tab labels and the bar's title shrink to
// fit (APPKIT.fitNav and the title's own fit, after every draw and on a resize), never ending in "…"; the page starts 12px
// under the bar as in the other two apps; primary buttons at the kit's weight (600); surface-2 lighter than surface; the
// card's due colors are the kit's one red (--k-late) and one amber (--k-warn); Cormorant Garamond is bundled and loads.
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const b = await chromium.launch();
  try {
    const h = await R.open(b, "leaflitter", { photos: false });
    const P = h.page;
    // the font: bundled, and loaded by the page
    const font = await P.evaluate(async () => { await document.fonts.load('600 20px "Cormorant Garamond"'); return [...document.fonts].filter((f) => /Cormorant/.test(f.family) && f.status === "loaded").map((f) => f.weight); });
    assert.ok(font.includes("600"), `Cormorant Garamond 600 loads from the app (${font})`);
    // the palette: surface-2 a step lighter than surface, surface-3 lighter again
    const lum = await P.evaluate(() => { const c = getComputedStyle(document.documentElement); const L = (v) => { const m = v.trim().match(/^#(..)(..)(..)$/); return m ? m.slice(1).map((x) => parseInt(x, 16)).reduce((a, x) => a + x, 0) : -1; }; return ["--k-surface", "--k-surface-2", "--k-surface-3"].map((k) => L(c.getPropertyValue(k))); });
    assert.ok(lum[0] < lum[1] && lum[1] < lum[2], `surface < surface-2 < surface-3 (${lum})`);
    // 12px between the bar's bottom and the page's first content, on every tab
    for (const t of ["main", "today", "log", "money", "more"]) {
      await h.tab(t);
      const gap = await P.evaluate(() => { const bar = window.__deep(".iso-bar").filter(window.__vis).pop(), w = window.__deep(".iso-wrap").filter(window.__vis).pop(); if (!bar || !w) return null; const cs = getComputedStyle(w); return Math.round(w.getBoundingClientRect().top + parseFloat(cs.paddingTop) - bar.getBoundingClientRect().bottom); });
      assert.strictEqual(gap, 12, `${t}: the page starts 12px under the bar (${gap})`);
    }
    // primary buttons at the kit's weight
    await h.tab("main");
    const w8 = await P.evaluate(() => window.__deep("button.k-btn.pri, .iso-btn.gold").filter(window.__vis).map((e) => getComputedStyle(e).fontWeight));
    assert.ok(w8.length && w8.every((x) => x === "600"), `primary buttons are 600 (${w8})`);
    // one red and one amber: the colony page's due lines take the kit's colors
    const cols = await P.evaluate(() => { const card = document.querySelector("isopod-room-card"), r = card.shadowRoot; const mk = (cls) => { const s = document.createElement("span"); s.className = cls; const kv = document.createElement("div"); kv.className = "kv"; kv.appendChild(s); r.querySelector(".iso-app").appendChild(kv); const c = getComputedStyle(s).color; kv.remove(); return c; }; const d = getComputedStyle(document.documentElement); const hex = (v) => { const m = v.trim().match(/^#(..)(..)(..)$/); return m ? `rgb(${m.slice(1).map((x) => parseInt(x, 16)).join(", ")})` : v; }; return { neg: mk("duebig neg"), bad: mk("duebig bad"), late: hex(d.getPropertyValue("--k-late")), warn: hex(d.getPropertyValue("--k-warn")) }; });
    assert.strictEqual(cols.neg, cols.late, `overdue is --k-late (${JSON.stringify(cols)})`);
    assert.strictEqual(cols.bad, cols.warn, `due soon is --k-warn (${JSON.stringify(cols)})`);
    // big text (about 2×, as Android's text zoom grows them): the labels and the title shrink to fit, no "…"
    await P.evaluate(() => { const r = document.querySelector("isopod-room-card").shadowRoot; const s = document.createElement("style"); s.id = "big"; s.textContent = ".k-nav .k-tab .k-tab-l { font-size: calc(26px * var(--k-navk, 1)) !important; } .iso-bar h1 { font-size: 4.2em; }"; r.appendChild(s); window.__big = s; });
    const fits = async () => P.evaluate(() => { const r = document.querySelector("isopod-room-card").shadowRoot; if (!r.getElementById("big")) r.appendChild(window.__big); window.dispatchEvent(new Event("resize")); const cut = [...r.querySelectorAll(".k-nav .k-tab-l"), ...r.querySelectorAll(".iso-bar h1")].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent); return { cut, k: r.querySelector(".k-nav").style.getPropertyValue("--k-navk") }; });
    for (const t of ["main", "today", "money"]) {
      await h.tab(t); const f = await fits();
      assert.deepStrictEqual(f.cut, [], `${t}: at big text nothing is cut (--k-navk ${f.k})`);
      assert.ok(+f.k < 1, `${t}: the labels were shrunk to fit (--k-navk ${f.k})`);
    }
    assert.deepStrictEqual(h.errors, [], "no page errors");
    await h.close();
  } finally { await b.close(); }
  console.log("ok test3626");
})().catch((e) => { console.error(e); process.exit(1); });
