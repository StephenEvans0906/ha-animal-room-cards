// E7: which Leaflitter popups are bottom sheets (.k-scrim > .k-sheet) with text boxes (for finding 3). REPO=<checkout> node probe-leaf.js
// which Leaflitter popups are bottom sheets (.k-sheet) with a text box: tap each button on a colony page and on Money
const { BOOT, tick } = require("./boot");
const q = (h, s) => { for (const r of h.roots()) { const e = [...r.querySelectorAll(s)]; if (e.length) return e; } return []; };
(async () => {
  const found = new Set();
  for (let i = 0; i < 14; i++) {
    const h = await BOOT.leaflitter({ width: 390, height: 844 });
    q(h, "[data-open]")[0].click(); await tick(400);
    const btns = q(h, ".overlay.k-dpage .k-pills button, .overlay.k-dpage .k-tiles button, .overlay.k-dpage .qb");
    const b = btns[i]; if (!b) { h.w.close(); break; }
    const name = b.textContent.trim().replace(/\s+/g, " ").slice(0, 30); b.click(); await tick(400);
    const s = q(h, ".k-scrim > .k-sheet")[0];
    if (s) { const n = s.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea").length; found.add(`"${name}" → bottom sheet "${((s.querySelector(".k-sheet-title, h2") || {}).textContent || "").trim().slice(0, 30)}" with ${n} text box(es)`); }
    h.w.close();
  }
  console.log([...found].join("\n") || "none"); process.exit(0);
})();
