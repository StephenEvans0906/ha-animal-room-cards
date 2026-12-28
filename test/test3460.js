// App kit step 6 (test3460): rows, groups, section headings and chips are the kit's in all three apps (apps/shared/appkit.js).
// More, Log and Today draw their lists as .k-row rows in .k-group cards under .k-sect headings; every row measures the same
// (min height, radius, icon box, title and line size, chevron spot) and every group and heading too, within 2px; chips are
// 48px pills with the same font. Siphon's Log rows say no date (the day heading does); Leaflitter's Log has day headings,
// and its 📷 is a quiet round icon button like Edit and Delete.
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const b = await chromium.launch();
  try {
    const all = await R.openAll(b);
    const g = {};
    for (const [app, h] of Object.entries(all)) {
      const m = (g[app] = {});
      // the main list's filter chips (Leaflitter's show only when a filter has something in it: not with its samples)
      m.chip = await h.k(".k-chips .k-chip");
      if (app !== "leaflitter") assert.ok(m.chip, `${app}: the main list's chips are kit chips`);
      if (m.chip) assert.ok(m.chip.h >= 48 && m.chip.radius === "24px", `${app}: a chip is a 48px pill (${JSON.stringify(m.chip)})`);
      for (const tab of ["more", "log", "today"]) {
        await h.tab(tab);
        const row = await h.k(".k-group:not(.k-prohost) .k-row:not(.k-prohero)"), sect = await h.k(".k-sect"), grp = await h.k(".k-group:not(.k-prohost)");
        assert.ok(row && sect && grp, `${app} ${tab}: kit rows in a kit group under a kit heading`);
        const av = await h.k(".k-group:not(.k-prohost) .k-row:not(.k-prohero) .k-row-av"), t = await h.k(".k-group:not(.k-prohost) .k-row:not(.k-prohero) .k-row-t"), sub = await h.k(".k-group:not(.k-prohost) .k-row:not(.k-prohero) .k-row-sub");
        assert.ok(av && t, `${app} ${tab}: a row has its icon and title`);
        m[tab] = { row, sect, grp, av, t, sub };
        if (tab === "more") m.chev = await h.k(".k-group:not(.k-prohost) .k-row:not(.k-prohero) .k-chev");
        if (tab === "log") {
          m.ibtn = await h.k(".k-group:not(.k-prohost) .k-row:not(.k-prohero) .k-ibtn");
          assert.ok(m.ibtn && m.ibtn.w === 48 && m.ibtn.h === 48, `${app}: Log's Edit / Delete are 48px quiet round buttons`);
          m.logChip = await h.k(".k-chips .k-chip");
          const heads = await h.page.evaluate(() => window.__deep(".k-sect").filter(window.__vis).map((e) => e.textContent.trim()));
          assert.ok(heads.length && heads.every((x) => /^(Today|Yesterday|Undated|[A-Z][a-z]{2} \d{1,2}(, \d{4})?)$/.test(x)), `${app}: Log's day headings (${heads.join(" | ")})`);
          const firstT = await h.page.evaluate(() => window.__deep(".k-group .k-row .k-row-t").filter(window.__vis).slice(0, 6).map((e) => e.textContent.trim()));
          assert.ok(firstT.every((x) => !/^(Today|Yesterday|[A-Z][a-z]{2} \d{1,2})\s·/.test(x)), `${app}: no date beside the day heading (${firstT.join(" | ")})`);
          if (app === "leaflitter") {
            const cams = await h.page.evaluate(() => window.__deep(".iso-log .phbtn").filter(window.__vis).map((e) => ({ k: e.classList.contains("k-ibtn"), svg: !!e.querySelector("svg"), emoji: /📷/.test(e.textContent) })));
            assert.ok(cams.length && cams.every((x) => x.k && x.svg && !x.emoji), "Leaflitter: the Log's 📷 is a quiet kit icon button with a line icon");
          }
        }
      }
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
    }
    const v = (f) => ({ s: f(g.siphon), c: f(g.corkbark), l: f(g.leaflitter) });
    R.same("Log chip height", v((x) => x.logChip.h));
    R.same("Log chip font size", v((x) => x.logChip.fontSize), 0);
    R.same("Log chip radius", v((x) => x.logChip.radius), 0);
    R.same("main list chip height (Siphon, Corkbark)", { s: g.siphon.chip.h, c: g.corkbark.chip.h });
    for (const tab of ["more", "log", "today"]) {
      R.same(`${tab}: group radius`, v((x) => x[tab].grp.radius), 0);
      R.same(`${tab}: heading size`, v((x) => x[tab].sect.fontSize), 0);
      R.same(`${tab}: icon box`, v((x) => x[tab].av.w));
      R.same(`${tab}: icon box height`, v((x) => x[tab].av.h));
      R.same(`${tab}: icon left (from its group)`, v((x) => x[tab].av.x - x[tab].grp.x));
      R.same(`${tab}: title size`, v((x) => x[tab].t.fontSize), 0);
      R.same(`${tab}: group left`, v((x) => x[tab].grp.x));
      R.same(`${tab}: group width`, v((x) => x[tab].grp.w));
      assert.ok(Object.values(g).every((x) => x[tab].row.h >= 64), `${tab}: rows at least 64 high`);
    }
    R.same("More's row line size", v((x) => x.more.sub.fontSize), 0);
    R.same("More's chevron from the group's right edge", v((x) => x.more.grp.x + x.more.grp.w - (x.chev.x + x.chev.w)));
    assert.strictEqual(g.siphon.more.grp.radius, "16px");
    assert.strictEqual(g.siphon.more.sect.fontSize, "14px");
    assert.strictEqual(g.siphon.log.av.w, 40);
    await R.closeAll(all);
  } finally { await b.close(); }
  console.log("ok test3460");
})().catch((e) => { console.error(e); process.exit(1); });
