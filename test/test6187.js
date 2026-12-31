// A full-screen form is as tall as its fields (test6187, phone sweep Dec 31 2026; apps/shared/appkit.js .k-scrim > .k-full).
// The shared kit's full-screen sheet sat in its dim layer as a flex item and shrank to the screen's height, its fields
// running on past its end. Scrolled, its sticky title went with it (Corkbark's Edit Animal: chips and labels under the
// status bar) and its sticky Cancel / Save row sat over the fields at its end (Notes covered; Leaflitter's Add Colony rack
// box under Add). Now the sheet is as tall as its form: the title stays at the top, the Save row at the bottom, and the
// last field scrolls out above the Save row.
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const b = await chromium.launch();
  const OPEN = {
    corkbark: async (h) => { await h.click("[data-act=animal]", 600); await h.click("[data-act=editanimal]", 700); },
    leaflitter: async (h) => { await h.click("#addbtn", 700); },
  };
  try {
    for (const app of ["corkbark", "leaflitter"]) {
      const h = await R.open(b, app);
      await OPEN[app](h);
      const r = await h.page.evaluate(async () => {
        const f = window.__deep(".k-scrim > .k-full").find(window.__vis); if (!f) return { err: "no full-screen form" };
        const sc = f.parentElement, head = f.querySelector(":scope > .k-sheet-head"), foot = f.querySelector(":scope > .k-sheet-foot");
        const out = { formH: Math.round(f.getBoundingClientRect().height), contentH: f.scrollHeight, screen: innerHeight };
        for (const [k, at] of [["mid", 0.5], ["end", 1]]) {
          sc.scrollTop = (sc.scrollHeight - sc.clientHeight) * at; await new Promise((res) => setTimeout(res, 150));
          const hr = head.getBoundingClientRect();
          out[k] = { head: Math.round(hr.top), headShown: hr.bottom > 0 };
          if (foot) {
            const fr = foot.getBoundingClientRect(); out[k].foot = Math.round(fr.top);
            // nothing of the form's own fields under the Save row at the end
            if (k === "end") out.under = [...f.querySelectorAll("input, textarea, select, button")].filter((e) => !foot.contains(e) && window.__vis(e)).filter((e) => { const q = e.getBoundingClientRect(); return q.bottom > fr.top + 2 && q.top < fr.bottom; }).map((e) => e.id || e.textContent.trim().slice(0, 30));
          }
        }
        return out;
      });
      assert.ok(!r.err, `${app}: ${r.err}`);
      assert.ok(r.formH >= r.contentH - 2, `${app}: the form is as tall as its fields (${JSON.stringify(r)})`);
      if (r.contentH > r.screen + 50) {
        assert.ok(r.mid.headShown && r.mid.head >= -1 && r.mid.head <= 2, `${app}: scrolled, the title stays at the top (${JSON.stringify(r)})`);
        assert.ok(r.end.headShown, `${app}: at the end, the title is still there (${JSON.stringify(r)})`);
      }
      if (r.under) assert.deepStrictEqual(r.under, [], `${app}: at the end no field sits under Cancel / Save (${JSON.stringify(r)})`);
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
      await h.close();
    }
    console.log("test6187 ok: full-screen forms keep their title and Save row clear of the fields (Corkbark, Leaflitter)");
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
