// R11 part K, finding: on a WebView without constructable stylesheets (iPhones on iOS 16.0-16.3: Safari added
// CSSStyleSheet() / adoptedStyleSheets in 16.4; all three iPhone projects allow iOS 16.0), APPKIT.mount(root) falls back
// to a <style data-appkit> appended to the root and marks the root as done. Siphon's and Leaflitter's cards then redraw
// their shadow root with `shadowRoot.innerHTML = ...`, which removes that <style>, and mount() never adds it again: every
// kit part inside the card (the main list's rows, chips, groups, sheets, tabs, the detail page, the tab bar where it is in
// the card) is drawn with no kit CSS at all. jsdom has no adoptedStyleSheets, so it runs exactly that fallback.
//   REPO=<checkout> node kit-fallback.js        (exit 1 when a card's shadow root has kit parts but no kit style)
const { BOOT, tick } = require("./boot");
(async () => {
  let bad = 0;
  for (const app of ["siphon", "leaflitter", "corkbark"]) {
    const h = await BOOT[app]();
    const w = h.w, roots = h.roots();
    for (const r of roots) {
      const where = r === w.document ? "document" : `<${r.host.tagName.toLowerCase()}> shadow root`;
      const kit = r.querySelectorAll("style[data-appkit]").length;
      const parts = r.querySelectorAll("[class*='k-']").length;
      const names = [...new Set([...r.querySelectorAll("[class*='k-']")].flatMap((e) => String(e.className).split(/\s+/).filter((c) => /^k-/.test(c))))];
      const mounted = w.APPKIT.mounted(r);
      const nav = r.querySelector(".k-nav") ? "has .k-nav" : "";
      console.log(`${app.padEnd(10)} ${where.padEnd(30)} APPKIT.mounted=${mounted} kit <style>=${kit} kit parts=${parts} ${nav} ${kit === 0 && parts ? "→ UNSTYLED on the fallback path: " + names.slice(0, 14).join(" ") + (names.length > 14 ? ` … (${names.length} kinds)` : "") : ""}`);
      if (kit === 0 && parts) bad++;
    }
    // one more redraw, as any tap does
    const c = h.card(); if (c && c._render) { c._render(); await tick(80); console.log(`${app.padEnd(10)} after one more redraw: kit <style> in the shadow root = ${c.shadowRoot.querySelectorAll("style[data-appkit]").length}`); }
    w.close();
  }
  console.log(bad ? `\n${bad} root(s) draw kit parts with no kit CSS on the fallback path (iOS 16.0-16.3)` : "\nok: every root that draws kit parts keeps the kit's CSS");
  process.exit(bad ? 1 : 0);
})();
