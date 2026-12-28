// R11 part S: the shared kit's CSS where a WebView has no adoptedStyleSheets (appkit.js mount(): "an older WebView: a <style>
// tag ... at the end of a shadow root"). jsdom has none, so it takes that path, like iPhones on iOS 16.0-16.3 (Siphon's
// iPhone build allows 16.0, app/ios/scripts/project.rb; adoptedStyleSheets came in Safari 16.4).
// REPO=<checkout> node r11s-kit-style-fallback.js
const B = require("./s-boot");
(async () => {
  const h = await B.boot({});
  const r = h.root(), n = () => r.querySelectorAll("style[data-appkit]").length;
  console.log(`adoptedStyleSheets in the card's shadow root: ${"adoptedStyleSheets" in r} · in the page: ${"adoptedStyleSheets" in h.w.document}`);
  console.log(`after start: kit <style> in the card ${n()} · in the page head ${h.w.document.head.querySelectorAll("style[data-appkit]").length} · mounted ${h.w.APPKIT.mounted(r)}`);
  await B.seed(h); await h.render(); await h.tick(150);
  console.log(`after the card draws again: kit <style> in the card ${n()} · mounted says ${h.w.APPKIT.mounted(r)} (a second mount() does nothing: ${h.w.APPKIT.mount(r) === false})`);
  await h.tap(h.R("[data-open]"), 200);
  const row = h.R(".k-kv"); console.log(`a tank page row with kit classes: ${!!row} · any kit rule for it in the card's styles: ${[...r.querySelectorAll("style")].some((s) => s.textContent.includes(".k-kv"))}`);
  process.exit(0);
})();
