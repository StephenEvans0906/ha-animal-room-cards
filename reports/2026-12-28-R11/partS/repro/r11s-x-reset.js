// R11 part S: a log row's ✕ after "Tap Again To Delete" times out (5 s): the kit drew it as its line icon; afterwards?
// REPO=<checkout> node r11s-x-reset.js
const B = require("./s-boot");
(async () => {
  const h = await B.boot({}); await B.seed(h); await h.render(); await h.tick(150);
  await h.tap(h.$("nav_log"), 200);
  const uid = h.R("[data-del]").dataset.del, b = () => h.R(`[data-del="${uid}"]`);
  const face = () => `${b().querySelector("svg") ? "line icon (svg)" : JSON.stringify(b().textContent)} · class "${b().className}" · name "${h.nameOf(b())}"`;
  console.log(`drawn: ${face()}`);
  b().click(); await h.tick(100); console.log(`one tap: ${face()}`);
  await h.tick(5300); console.log(`5 s later: ${face()}`);
  h.card()._render(); await h.tick(100); console.log(`after a redraw: ${face()}`);
  process.exit(0);
})();
