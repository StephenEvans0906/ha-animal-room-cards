// R3: with a popup open, focus on the toast's Undo is taken back by the next card redraw.
// Shows (1) how many redraws happen in the 20 s Undo window after a quick log in the app (not signed in), and
// (2) that any redraw while a popup is open moves focus from Undo (outside the card) to the popup title.
// Run: node repro/r3-undo-steal.js   Output: repro/out/r3-undo-steal.txt
const fs = require("fs"), path = require("path");
const { boot, tick } = require("./boot.js");
(async () => {
  const a = await boot(); const R = a.R, out = [];
  const c = a.card(), orig = c._render.bind(c), renders = [];
  let t0 = 0; c._render = (...x) => { renders.push(Date.now() - t0); return orig(...x); };
  const tile = R().querySelector('.tile[data-open="u-c40"]'); tile.focus(); tile.click(); await tick(80);
  const wc = R().querySelector('[data-wc="30"]'); wc.focus(); t0 = Date.now(); renders.length = 0; wc.click(); await tick(400);
  const act = a.$("toastact"); act.focus();
  const fAt = []; for (let i = 0; i < 8; i++) { await tick(2500); fAt.push(`${((Date.now() - t0) / 1000).toFixed(1)}s:${R().activeElement ? "card #" + R().activeElement.id : a.w.document.activeElement.id || a.w.document.activeElement.tagName}`); }
  out.push(`redraws after tapping 30% WC (ms after the tap): ${JSON.stringify(renders)}`);
  out.push(`focus moved to Undo at ~0.4 s; then: ${fAt.join("  ")}`);
  // a data change from outside (e.g. a sync or another device) while Undo has focus
  act.focus(); const before = a.w.document.activeElement.id;
  c._render(); await tick(30);
  out.push(`one more redraw with Undo focused: before=${before} after=${R().activeElement ? "card #" + R().activeElement.id : a.w.document.activeElement.id}`);
  fs.writeFileSync(path.join(__dirname, "out", "r3-undo-steal.txt"), out.join("\n") + "\n"); console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
