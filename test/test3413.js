// App kit step 4 (test3413): the header is the kit's in all three apps, on the main list and on Today: a .k-bar 64 high
// (+ the status bar) with no hard line under it (a soft shadow), the app's 36px logo, the title in the app's own display
// font at 22px (.k-title), round icon-only .k-hbtn buttons (48, tonal fill, a line icon, the words as the aria-label).
// The same box, radius and font size in all three (±2px; the fonts and colors stay each app's). A heading the app moves
// focus to shows no ring.
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const b = await chromium.launch();
  const TODAY = { siphon: "#nav_today", corkbark: "nav.nav button:nth-child(2), .k-nav .k-tab:nth-child(2)", leaflitter: "[data-tab=today]" };
  try {
    const all = await R.openAll(b);
    const got = { main: {}, today: {} };
    for (const [app, h] of Object.entries(all)) {
      for (const scr of ["main", "today"]) {
        if (scr === "today") await h.click(TODAY[app], 800);
        const bar = await h.k(".k-bar"), logo = await h.k(".k-bar .k-bar-logo"), title = await h.k(".k-bar .k-title"), btns = await h.kAll(".k-bar .k-hbtn");
        const allBtns = await h.kAll(".k-bar button"); // (the rightmost: Leaflitter's Today ends with its Tend All pill)
        assert.ok(bar && logo && title, `${app} ${scr}: a .k-bar with the logo and a .k-title`);
        assert.ok(btns.length >= 1, `${app} ${scr}: header buttons are .k-hbtn`);
        assert.strictEqual(bar.borderBottom, "0px", `${app} ${scr}: no hard line under the bar`);
        assert.ok(bar.shadow && bar.shadow !== "none", `${app} ${scr}: a soft shadow instead`);
        assert.ok(logo.w === 36 && logo.h === 36, `${app} ${scr}: a 36px logo (${logo.w}×${logo.h})`);
        for (const x of btns) assert.ok(x.w === 48 && x.h === 48 && x.radius === "24px" && !x.text, `${app} ${scr}: a 48 round icon-only header button (${JSON.stringify(x)})`);
        const hb = await h.deep(".k-bar .k-hbtn", "const c = getComputedStyle(e); return { bg: c.backgroundColor, label: e.getAttribute('aria-label'), svg: !!e.querySelector('svg') }");
        assert.ok(hb.bg !== "rgba(0, 0, 0, 0)" && hb.label && hb.svg, `${app} ${scr}: tonal, labelled, a line icon (${JSON.stringify(hb)})`);
        if (scr === "today") assert.strictEqual(title.text, "Today", `${app}: Today's title`);
        // focus moved to the heading by the app: no ring
        const ring = await h.deep(".k-bar .k-title", "e.setAttribute('tabindex', e.getAttribute('tabindex') || '-1'); e.focus(); const c = getComputedStyle(e); return c.outlineStyle + ' ' + c.outlineWidth");
        assert.ok(/^none|0px$/.test(ring), `${app} ${scr}: no focus ring on the heading (${ring})`);
        got[scr][app] = { bar, logo, title, hb: btns[0], last: allBtns.sort((a, b) => a.x - b.x)[allBtns.length - 1] };
      }
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
    }
    for (const scr of ["main", "today"]) {
      const g = got[scr], v = (f) => ({ s: f(g.siphon), c: f(g.corkbark), l: f(g.leaflitter) });
      R.same(`${scr}: bar height`, v((x) => x.bar.h));
      assert.strictEqual(g.siphon.bar.h, 64 + R.INSETS.t, "64 + the status bar");
      R.same(`${scr}: title size`, v((x) => x.title.fontSize), 0);
      assert.strictEqual(g.siphon.title.fontSize, "22px");
      R.same(`${scr}: logo left`, v((x) => x.logo.x));
      R.same(`${scr}: header button size`, v((x) => x.hb.w), 0);
      R.same(`${scr}: last header button's gap to the edge`, v((x) => 412 - (x.last.x + x.last.w)));
      assert.strictEqual(new Set(R.APPS.map((a) => g[a].title.fontFamily)).size, 3, `${scr}: each app keeps its own display font`);
    }
    await R.closeAll(all);
  } finally { await b.close(); }
  console.log("test3413 passed: one header in all three apps: logo, display title, round icon-only buttons, a soft shadow");
})().catch((e) => { console.error(e); process.exit(1); });
