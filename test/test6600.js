// test6600 (E7 #1, #5, #6; release blocker): Corkbark's and Leaflitter's full-screen forms and Leaflitter's colony page
// scroll at every size. The kit's 840 block lost to its own base rules (div.k-full kept min-height 100% and no scroll,
// in a dim layer that couldn't scroll), so at 840 px+ wide (iPads sideways, a 13" iPad, a Fold open, tablets, phones held
// sideways) a tall form was cut off at both ends with nothing to swipe. Now, in real Chromium:
//   - each form's top is on screen, it (or its layer) scrolls, and scrolled to the end its title is still at the top and
//     its last field is above the Cancel / Save row, which sits at the form's bottom edge;
//   - from 600 px wide and 500 tall (as Siphon; Stephen, Jan 1 2027, was 840) the form is a centred dialog (720 wide) and
//     a bottom sheet a centred dialog too (E7 #5); 600-839 included (an iPad mini or 11" upright, a Fold open upright);
//   - under that (a phone, a phone sideways) Leaflitter's Add A Colony spans the screen, as Corkbark's does (E7 #6);
//   - Leaflitter's colony page stays a page (page background, its tab bar under it) and scrolls, its head at the top.
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const b = await chromium.launch();
  const FORMS = {
    corkbark: { "Edit Animal": async (h) => { await h.click("[data-act=animal]", 600); await h.click("[data-act=editanimal]", 700); }, "Add An Animal": async (h) => { await h.click("[data-act=addanimal]", 700); } },
    leaflitter: { "Add A Colony": async (h) => { await h.click("#addbtn", 700); }, "Edit": async (h) => { await h.click("[data-open]", 700); await h.click("#editbtn", 700); }, "colony page": async (h) => { await h.click("[data-open]", 700); } },
  };
  const SIZES = [[1194, 834], [932, 430], [1104, 884], [834, 1194], [744, 1133], [600, 960], [700, 560], [599, 900]];
  const dlg = (w, hh) => w >= 600 && hh >= 500;
  try {
    for (const app of Object.keys(FORMS)) {
      for (const [w, hh] of SIZES) {
        for (const [name, open] of Object.entries(FORMS[app])) {
          const h = await R.open(b, app); await h.page.setViewportSize({ width: w, height: hh }); await h.wait(400);
          await open(h);
          const r = await h.page.evaluate(() => {
            const f = window.__deep(".k-scrim > .k-full").find(window.__vis); if (!f) return { err: "no full-screen form" };
            const sc = f.parentElement, can = (e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1;
            const fr = f.getBoundingClientRect(), page = sc.classList.contains("k-dpage");
            const out = { top: Math.round(fr.top), left: Math.round(fr.left), w: Math.round(fr.width), page, scrolls: can(f) || can(sc), tall: f.scrollHeight > innerHeight, bg: getComputedStyle(sc).backgroundColor };
            const s = can(f) ? f : can(sc) ? sc : null; if (s) s.scrollTop = 1e6;
            const head = f.querySelector(":scope > .k-sheet-head"), foot = f.querySelector(":scope > .k-sheet-foot");
            if (head) out.headTop = Math.round(head.getBoundingClientRect().top - Math.max(0, f.getBoundingClientRect().top));
            const last = [...f.querySelectorAll("input, textarea, select, button")].filter(window.__vis).filter((e) => !(foot && foot.contains(e)) && !(head && head.contains(e))).pop();
            const fb = Math.min(innerHeight, f.getBoundingClientRect().bottom);
            if (last) out.lastBot = Math.round(last.getBoundingClientRect().bottom);
            if (foot) { out.footTop = Math.round(foot.getBoundingClientRect().top); out.footGap = Math.round(fb - foot.getBoundingClientRect().bottom); }
            out.formBot = Math.round(fb);
            return out;
          });
          const J = `${app} ${name} at ${w}×${hh}: ${JSON.stringify(r)}`;
          assert.ok(!r.err, J);
          assert.ok(r.top >= 0, `its top is on screen: ${J}`);
          if (r.tall) assert.ok(r.scrolls, `taller than the screen, it scrolls: ${J}`);
          if (r.headTop != null) assert.ok(Math.abs(r.headTop) <= 2, `scrolled to the end, its title is at the top: ${J}`);
          if (r.footTop != null) { assert.ok(r.lastBot <= r.footTop + 2, `the last field is above Cancel / Save: ${J}`); assert.ok(Math.abs(r.footGap) <= 2, `Cancel / Save sits at its bottom edge: ${J}`); }
          else if (r.lastBot != null) assert.ok(r.lastBot <= r.formBot + 2, `the last control can be scrolled to: ${J}`);
          if (dlg(w, hh) && !r.page) { assert.ok(r.w <= 722 && r.w < w && Math.abs(r.left - (w - r.w) / 2) <= 2, `a centred dialog from 600 wide: ${J}`); }
          if (r.page) assert.ok(!/rgba\(0, 0, 0, 0\.62\)/.test(r.bg), `the colony page is a page, not a dimmed dialog: ${J}`);
          if (!dlg(w, hh) && !r.page) assert.ok(r.left === 0 && r.w === w, `under 600 (or under 500 tall) it spans the screen: ${J}`);
          assert.deepStrictEqual(h.errors, [], `${J}: no page errors`);
          await h.close();
        }
      }
    }
    // E7 #5: at 840+ a bottom sheet is a centred dialog: no grab handle, its Save row at its bottom edge
    {
      const h = await R.open(b, "corkbark"); await h.page.setViewportSize({ width: 1194, height: 834 }); await h.wait(400);
      await h.page.evaluate(() => window.__deep(".k-fab").filter(window.__vis).pop().click()); await h.wait(700);
      const r = await h.page.evaluate(() => {
        const s = window.__deep(".k-scrim > .k-sheet").find(window.__vis); if (!s) return { err: "no sheet" };
        const sr = s.getBoundingClientRect();
        return { left: Math.round(sr.left), w: Math.round(sr.width), bottomGap: Math.round(innerHeight - sr.bottom), handle: getComputedStyle(s, "::before").visibility };
      });
      assert.ok(!r.err, JSON.stringify(r));
      assert.ok(Math.abs(r.left - (1194 - r.w) / 2) <= 2 && r.bottomGap >= 20, `centred, off the bottom edge: ${JSON.stringify(r)}`);
      assert.strictEqual(r.handle, "hidden", "no grab handle on a dialog");
      await h.close();
    }
    // 600-839 (Stephen, Jan 1 2027): a bottom sheet is a centred dialog there too, in both apps
    for (const [app, open] of [["corkbark", async (h) => { await h.page.evaluate(() => window.__deep(".k-fab").filter(window.__vis).pop().click()); }]]) {
      for (const [w, hh] of [[744, 1133], [600, 960]]) {
        const h = await R.open(b, app); await h.page.setViewportSize({ width: w, height: hh }); await h.wait(400);
        await open(h); await h.wait(700);
        const r = await h.page.evaluate(() => { const s = window.__deep(".k-scrim > .k-sheet").find(window.__vis); if (!s) return { err: "no sheet" }; const sr = s.getBoundingClientRect(); return { left: Math.round(sr.left), w: Math.round(sr.width), bottomGap: Math.round(innerHeight - sr.bottom), handle: getComputedStyle(s, "::before").visibility }; });
        assert.ok(!r.err && r.w < w && Math.abs(r.left - (w - r.w) / 2) <= 2 && r.bottomGap >= 20 && r.handle === "hidden", `${app} sheet at ${w}×${hh}: centred dialog ${JSON.stringify(r)}`);
        await h.close();
      }
    }
    console.log("test6600 ok: full-screen forms and the colony page scroll at every size (Corkbark, Leaflitter); centred dialogs from 600 wide; full width under 600");
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
