// Kit polish 2 (test3545): the main list's ⋮ menu is a bottom sheet in all three apps (Siphon's was a dropdown): at the
// bottom edge, full width (up to 640), round top corners, a title and ×, one group of rows with a line icon and a chevron.
// Siphon keeps #amenu role="menu", its [role=menuitem] items and #menuclose: a row still works (Sort Tanks opens its
// sheet), the scrim and the × close it, and the tank page's ⋮ is the same sheet. Box and radius the same (±2px).
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const MENU = { siphon: "#appmenu", corkbark: "[data-act=mainmenu]", leaflitter: "[data-isotool=tools]" };
  const SHEET = { siphon: "#amenu", corkbark: "#sheethost .sheet", leaflitter: ".overlay .k-sheet" };
  const b = await chromium.launch();
  try {
    const g = {};
    for (const app of R.APPS) {
      const h = await R.open(b, app, { photos: false });
      await h.click(MENU[app], 800);
      const m = await h.page.evaluate((sel) => { const e = window.__deep(sel).filter(window.__vis).pop(); if (!e) return null; const r = e.getBoundingClientRect(), c = getComputedStyle(e);
        const rows = [...e.querySelectorAll(".k-row")].filter(window.__vis);
        return { bottom: Math.round(innerHeight - r.bottom), w: Math.round(r.width), left: Math.round(r.left), radius: c.borderTopLeftRadius, title: (e.querySelector(".k-sheet-title") || {}).textContent, x: !!e.querySelector(".k-x"), rows: rows.length, svg: rows.every((x) => !!x.querySelector(".k-row-av svg, .k-row-av img") || !/^\p{Extended_Pictographic}/u.test((x.querySelector(".k-row-av") || {}).textContent || "x") ), chev: rows.filter((x) => x.querySelector("svg:last-child, .chev, .k-chev")).length, rowH: rows.length ? Math.round(rows[rows.length - 1].getBoundingClientRect().height) : 0 }; }, SHEET[app]);
      assert.ok(m, `${app}: the ⋮ menu opens as a sheet`);
      assert.ok(m.bottom <= 1 && m.left <= 1 && m.w >= 400, `${app}: at the bottom edge, full width (${JSON.stringify(m)})`);
      assert.ok(m.title && m.x && m.rows >= 4, `${app}: a title, a × and rows (${JSON.stringify(m)})`);
      g[app] = m;
      if (app === "siphon") {
        const a = await h.page.evaluate(() => { const r = document.querySelector("fish-room-card").shadowRoot, m = r.getElementById("amenu"); return { role: m.getAttribute("role"), items: m.querySelectorAll('[role="menuitem"]').length, back: !!r.getElementById("menuclose") }; });
        assert.ok(a.role === "menu" && a.items >= 4 && a.back, `siphon: #amenu keeps role=menu, its menu items and #menuclose (${JSON.stringify(a)})`);
        await h.click("#menuclose", 500); assert.ok(!(await h.page.evaluate(() => !!document.querySelector("fish-room-card").shadowRoot.querySelector(".amenu"))), "siphon: the scrim closes it");
        await h.click("#appmenu", 600); await h.click("[data-kmx]", 500); assert.ok(!(await h.page.evaluate(() => !!document.querySelector("fish-room-card").shadowRoot.querySelector(".amenu"))), "siphon: the × closes it");
        await h.click("#appmenu", 600); await h.click("#sortopen", 700); assert.ok(await h.page.evaluate(() => !!document.querySelector("fish-room-card").shadowRoot.querySelector("#sortov")), "siphon: Sort Tanks from the sheet opens its sheet");
        await h.page.evaluate(() => document.querySelector("fish-room-card").shadowRoot.getElementById("sortclose").click()); await h.wait(500);
        await h.click("[data-open]", 900); await h.click("#tpmenu", 700);
        const t = await h.page.evaluate(() => { const e = document.querySelector("fish-room-card").shadowRoot.querySelector(".amenu.k-msheet"); return e && Math.round(innerHeight - e.getBoundingClientRect().bottom); });
        assert.strictEqual(t, 0, "siphon: the tank page's ⋮ is the same bottom sheet");
      }
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`); await h.close();
    }
    const v = (f) => Object.fromEntries(Object.entries(g).map(([a, x]) => [a, f(x)]));
    R.same("menu sheet radius", v((x) => x.radius)); R.same("menu row height", v((x) => x.rowH), 26);
  } finally { await b.close(); }
  console.log("ok test3545");
})().catch((e) => { console.error(e); process.exit(1); });
