// test3601 (R11 blocker 2): on a WebView with no adoptedStyleSheets (iOS 16.0-16.3) the kit's <style data-appkit> fallback
// stays in the Siphon and Leaflitter cards' shadow roots after every redraw (the cards redraw with shadowRoot.innerHTML,
// which used to delete it for good). adoptedStyleSheets is deleted in jsdom before the kit loads; both apps boot with the
// kit as on a phone, then redraw, switch tabs and open an item.
const assert = require("assert");
const noAdopt = (w) => { for (const P of [w.ShadowRoot && w.ShadowRoot.prototype, w.Document && w.Document.prototype]) if (P && "adoptedStyleSheets" in P) delete P.adoptedStyleSheets; };
const kitStyles = (root) => [...root.querySelectorAll("style[data-appkit]")];
const one = (root, where) => {
  const st = kitStyles(root);
  assert.strictEqual(st.length, 1, `${where}: one kit <style> in the card (${st.length})`);
  assert.ok(/\.k-row\b/.test(st[0].textContent) && /\.k-hero\b/.test(st[0].textContent), `${where}: it holds the kit's rules`);
};
(async () => {
  // Siphon
  {
    const { boot, seed } = require("./app-boot.js");
    const h = await boot({ before: noAdopt });
    assert.ok(!("adoptedStyleSheets" in h.root()), "Siphon: no adoptedStyleSheets in this WebView");
    await seed(h);
    one(h.root(), "Siphon after start");
    for (let i = 0; i < 3; i++) { h.card()._appDirty = true; h.card()._render(); await h.tick(); }
    one(h.root(), "Siphon after three draws from scratch");
    for (const t of ["today", "log", "money", "more", "tanks"]) { await h.tap(h.$(`nav_${t}`), 100); one(h.root(), `Siphon on ${t}`); }
    await h.tap(h.R("#tanks [data-open]"), 150); one(h.root(), "Siphon on a tank page");
    console.log("ok - Siphon");
  }
  // Leaflitter
  {
    const B = require("./iso-boot.js");
    const a = await B.boot({ setup: noAdopt });
    assert.ok(!("adoptedStyleSheets" in a.sr()), "Leaflitter: no adoptedStyleSheets in this WebView");
    await a.w.IsoApp.samples(); await B.tick(300);
    one(a.sr(), "Leaflitter after start");
    for (let i = 0; i < 3; i++) { a.card._render(); await B.tick(); }
    one(a.sr(), "Leaflitter after three redraws");
    for (const t of ["today", "log", "money", "more", "colonies"]) { await a.tab(t); one(a.sr(), `Leaflitter on ${t}`); }
    const tile = a.$("[data-open]"); assert.ok(tile, "a colony to open"); await a.click(tile, 120);
    one(a.sr(), "Leaflitter on a colony page");
    console.log("ok - Leaflitter");
  }
  console.log("test3601 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
