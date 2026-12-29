// Redesign B (test520), in Chromium: the bottom bar is always on top and every screen ends above it. On Tanks, Today,
// Money and More (and More's Phone Reminders screen), at 360, 412 and 900 wide (an unfolded Galaxy Fold), at 1.0x and
// 1.3x text, with and without Android's bottom inset arriving after the first draw (48px): scrolled to the end, the bar is the
// top-most element at points along its middle, and no content's visible box (clipped by its scroll box) reaches into
// it. A tank page covers the bar (hidden); at 900x760 the bar is the rail (docs/launch/fold-tablet.md) and stays. With Android's own insets (--sat/--sab from MainActivity: a 24px status bar, a
// 48px Samsung taskbar), a tank page's tabs and the Log sheet end above the taskbar and a solid bar sits under the status bar. Also the Tanks cards: every card's photo frame is the same 16:10 shape, a
// card without a photo shows a short strip of drawn water and an Add Photo button (which opens the photo picker for that
// tank), cards in a row are one height (Dec 29 2026), and 900 wide shows 3 columns (2 at 640, 1 at 360).
const assert = require("assert");
let S, chromium;
try { ({ chromium } = require("playwright")); S = require("../scripts/store-shots.js"); } catch (e) { console.log("test520 skipped: no Playwright"); process.exit(0); }
const scaleText = (p, f) => p.evaluate((f) => {
  const walk = (root) => { root.querySelectorAll("*").forEach((e) => { e.dataset.fs0 = e.dataset.fs0 || parseFloat(getComputedStyle(e).fontSize); });
    root.querySelectorAll("*").forEach((e) => { e.style.fontSize = (e.dataset.fs0 * f) + "px"; if (e.shadowRoot) walk(e.shadowRoot); }); };
  walk(document);
}, f);
const toEnd = (p) => p.evaluate(() => {
  const all = (root, out = []) => { for (const e of root.querySelectorAll("*")) { out.push(e); if (e.shadowRoot) all(e.shadowRoot, out); } return out; };
  for (const e of all(document)) if (e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = 1e6;
  window.scrollTo(0, 1e6);
});
const check = (p, where) => p.evaluate((where) => {
  const nav = document.getElementById("appnav"), bad = [];
  if (getComputedStyle(nav).visibility === "hidden" || nav.classList.contains("hidden")) return { bad, hidden: true };
  const n = nav.getBoundingClientRect();
  const deep = (x, y) => { let e = document.elementFromPoint(x, y); while (e && e.shadowRoot) { const i = e.shadowRoot.elementFromPoint(x, y); if (!i || i === e) break; e = i; } return e; };
  const rail = n.height > n.width; // (unfolded: the bar is a rail on the left; points down its middle, content kept right of it)
  for (const fx of [0.05, 0.3, 0.5, 0.7, 0.95]) { const e = rail ? deep(n.left + n.width / 2, n.top + n.height * fx) : deep(n.left + n.width * fx, n.top + n.height / 2); if (!e || !nav.contains(e)) bad.push(`${where}: on top of the bar at ${Math.round(fx * 100)}%: ${e && (e.tagName + "#" + e.id + "." + e.className)}`); }
  const up = (e) => e.parentElement || (e.getRootNode && e.getRootNode().host) || null;
  const vis = (e) => { // its box, cut by every ancestor that clips
    let r = e.getBoundingClientRect(), t = r.top, b = r.bottom, l = r.left, rr = r.right;
    for (let a = up(e); a && a !== document.documentElement; a = up(a)) {
      const cs = getComputedStyle(a);
      if (cs.overflowY !== "visible" || cs.overflowX !== "visible") { const q = a.getBoundingClientRect(); t = Math.max(t, q.top); b = Math.min(b, q.bottom); l = Math.max(l, q.left); rr = Math.min(rr, q.right); }
      if (cs.position === "fixed") break;
    }
    return { t, b: Math.min(b, innerHeight), w: rr - l, l, r: rr };
  };
  const R = document.querySelector("fish-room-card").shadowRoot;
  const roots = [R, document.getElementById("dataview")];
  for (const root of roots) for (const e of root.querySelectorAll("*")) {
    if (e.children.length && !/^(BUTTON|svg|IMG|INPUT|SELECT)$/i.test(e.tagName)) continue; // the leaves (and whole controls)
    if (e.closest && (e.closest("svg") && e.tagName.toLowerCase() !== "svg")) continue;
    const cs = getComputedStyle(e); if (cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0) continue;
    if (!e.getClientRects().length) continue;
    const v = vis(e); if (v.w <= 0 || v.b - v.t <= 0.5) continue;
    if (v.b > n.top + 0.5 && v.t < n.bottom && v.r > n.left + 0.5 && v.l < n.right - 0.5) bad.push(`${where}: ${e.tagName}.${typeof e.className === "string" ? e.className : ""} "${(e.textContent || "").trim().slice(0, 30)}" reaches into the bar (${Math.round(v.t)}-${Math.round(v.b)} vs ${Math.round(n.top)})`);
  }
  return { bad, hidden: false };
}, where);
(async () => {
  const srv = await S.serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch();
  try {
    const bad = [];
    for (const [w, f, inset] of [[360, 1, 0], [360, 1.3, 48], [412, 1, 48], [900, 1, 0], [900, 1.3, 48]]) { // (each width, each text size, the late inset: within the test runner's 90s)
      const h = await S.openApp({ newContext: (o) => b.newContext({ ...o, viewport: { width: w, height: 760 }, deviceScaleFactor: 1 }) }, url, { photos: false });
      const p = h.page, tag = `${w}w ${f}x${inset ? " inset" : ""}`;
      if (inset) await p.addStyleTag({ content: "#appnav { padding-bottom: 48px !important; }" });
      for (const tab of ["tanks", "today", "money", "more"]) {
        await p.click(`#nav_${tab}`); await h.wait(500);
        if (f !== 1) { await scaleText(p, f); await h.wait(300); }
        await toEnd(p); await h.wait(250);
        const c = await check(p, `${tag} ${tab}`); bad.push(...c.bad);
        assert.ok(!c.hidden, `${tag}: the bar shows on ${tab}`);
      }
      await p.click("text=Phone Reminders"); await h.wait(500); await toEnd(p); await h.wait(200);
      bad.push(...(await check(p, `${tag} more/phone reminders`)).bad);
      await p.click("#nav_tanks"); await h.wait(500);
      await p.evaluate(() => document.querySelector("fish-room-card").shadowRoot.querySelector("[data-open]").click()); await h.wait(600);
      await toEnd(p); await h.wait(200);
      const c = await check(p, `${tag} tank page`); bad.push(...c.bad);
      assert.ok(!c.hidden, `${tag}: a tank page keeps the bar (kit polish, test3540: the tab bar stays under every detail page; unfolded: it opens beside the list, the rail stays)`);
      await h.ctx.close();
    }
    assert.deepStrictEqual(bad, []);

    // a tank page and a sheet with Android's insets as MainActivity gives them (a 24px status bar, a 48px Samsung taskbar):
    // the last control is fully above the taskbar, and what sits under the status bar is a solid sticky bar
    {
      const h = await S.openApp({ newContext: (o) => b.newContext({ ...o, viewport: { width: 412, height: 860 }, deviceScaleFactor: 1 }) }, url, { photos: false });
      const p = h.page, H = 860;
      await p.evaluate(() => { const s = document.documentElement.style; s.setProperty("--sat", "24px"); s.setProperty("--sab", "48px"); });
      await p.click("#nav_tanks"); await h.wait(400);
      await p.evaluate(() => document.querySelector("fish-room-card").shadowRoot.querySelector("[data-open]").click()); await h.wait(600);
      const ends = (where) => p.evaluate(([where, H]) => {
        const R = document.querySelector("fish-room-card").shadowRoot, out = [];
        const box = [...R.querySelectorAll("#ov, #ov *")].find((e) => e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY));
        if (box) box.scrollTop = 1e6;
        const live = [...R.querySelectorAll("#ov button, #ov input, #ov select, #ov textarea, #ov a[href], #ov summary")].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden" && !e.closest("[hidden]"));
        const last = live.reduce((a, e) => (!a || e.getBoundingClientRect().bottom > a.getBoundingClientRect().bottom ? e : a), null);
        if (last && last.getBoundingClientRect().bottom > H - 48 + 0.5) out.push(`${where}: the last control "${(last.textContent || last.getAttribute("aria-label") || "").trim().slice(0, 30)}" ends at ${Math.round(last.getBoundingClientRect().bottom)}, under the taskbar (${H - 48})`);
        if (box) box.scrollTop = Math.min(400, box.scrollHeight / 3);
        const deep = (x, y) => { let e = document.elementFromPoint(x, y); while (e && e.shadowRoot) { const i = e.shadowRoot.elementFromPoint(x, y); if (!i || i === e) break; e = i; } return e; };
        for (const x of [20, 206, 390]) {
          const e = deep(x, 10), bar = e && e.closest && e.closest(".tpbar, .mhead, .appbar");
          const bg = bar && getComputedStyle(bar).backgroundColor;
          if (!bar || !bg || /rgba\(.*, 0\)|transparent/.test(bg)) out.push(`${where}: under the status bar at x=${x}: ${e && e.tagName}.${e && e.className} (${bg})`);
        }
        return { out, last: !!last };
      }, [where, H]);
      const bad = [];
      for (const tab of ["overview", "water", "livestock", "log"]) {
        await p.evaluate((t) => document.querySelector("fish-room-card").shadowRoot.querySelector(`[data-ttab="${t}"]`).click(), tab); await h.wait(400);
        const r = await ends(`tank page ${tab}`); bad.push(...r.out); assert.ok(r.last, `tank page ${tab}: controls`);
      }
      await p.evaluate(() => document.querySelector("fish-room-card").shadowRoot.querySelector('[data-ttab="overview"]').click()); await h.wait(400); // (the Log tab has its own form, no + Log)
      await p.evaluate(() => document.querySelector("fish-room-card").shadowRoot.getElementById("tpfab").click()); await h.wait(500);
      const sheet = await p.evaluate((H) => { const R = document.querySelector("fish-room-card").shadowRoot; const live = [...R.querySelectorAll(".bsheet button")].filter((e) => e.getClientRects().length); const b = Math.max(...live.map((e) => e.getBoundingClientRect().bottom)); return { n: live.length, b }; }, H);
      assert.ok(sheet.n > 0, "the Log sheet opened");
      if (sheet.b > H - 48 + 0.5) bad.push(`Log sheet: its last button ends at ${Math.round(sheet.b)}, under the taskbar`);
      assert.deepStrictEqual(bad, []);
      await h.ctx.close();
    }

    // the Tanks cards
    for (const [w, cols] of [[360, 1], [700, 2], [900, 3]]) {
      const h = await S.openApp({ newContext: (o) => b.newContext({ ...o, viewport: { width: w, height: 900 }, deviceScaleFactor: 1 }) }, url);
      await h.page.click("#nav_tanks"); await h.wait(700);
      const r = await h.page.evaluate(() => {
        const R = document.querySelector("fish-room-card").shadowRoot;
        const cards = [...R.querySelectorAll(".tcards > .tcw")];
        const fr = cards.filter((c) => !c.querySelector(".tc.k-pcard-noph")).map((c) => c.querySelector(".tc .fr").getBoundingClientRect());
        const strip = cards.filter((c) => c.querySelector(".tc.k-pcard-noph")).map((c) => Math.round(c.querySelector(".tc .fr").getBoundingClientRect().height));
        const rows = {}; cards.forEach((c) => { const r = c.getBoundingClientRect(); (rows[Math.round(r.top)] = rows[Math.round(r.top)] || []).push(Math.round(r.height)); });
        const tops = [...new Set(cards.map((c) => Math.round(c.getBoundingClientRect().top)))];
        const uneven = Object.values(rows).filter((hs) => Math.max(...hs) - Math.min(...hs) > 1).length;
        const noph = cards.filter((c) => c.querySelector(".tc.k-pcard-noph"));
        return { n: cards.length, ratios: fr.map((x) => +(x.width / x.height).toFixed(2)), strip, cols: cards.filter((c) => Math.round(c.getBoundingClientRect().top) === tops[0]).length, uneven,
          noph: noph.length, art: noph.filter((c) => c.querySelector(".noph svg.art") && getComputedStyle(c.querySelector(".noph")).display !== "none").length,
          add: noph.filter((c) => c.querySelector(".addph[data-photo]") && getComputedStyle(c.querySelector(".addph")).display !== "none").length,
          addOnPhoto: cards.filter((c) => c.querySelector(".phfill img") && c.querySelector(".addph") && getComputedStyle(c.querySelector(".addph")).display !== "none").length };
      });
      assert.ok(r.n >= 6, `${w}: the cards (${r.n})`);
      r.ratios.forEach((x) => assert.ok(Math.abs(x - 1.6) < 0.03, `${w}: a 16:10 frame (${x})`));
      r.strip.forEach((x) => assert.ok(x >= 64 && x <= 88, `${w}: a card without a photo has a short strip of water (${x}px), Dec 29 2026`));
      assert.strictEqual(r.cols, cols, `${w}: ${cols} columns`);
      assert.strictEqual(r.uneven, 0, `${w}: cards in a row are one height (Dec 29 2026: their names and chevrons line up)`);
      assert.strictEqual(r.art, r.noph, `${w}: every card without a photo shows the drawn water`);
      assert.strictEqual(r.add, r.noph, `${w}: and an Add Photo button`);
      assert.strictEqual(r.addOnPhoto, 0, `${w}: no Add Photo over a photo`);
      // (a tank without a photo is a compact row now, with its own Add Photo: test522)
      await h.ctx.close();
    }
    console.log("test520 ok");
  } finally { await b.close(); srv.close(); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
