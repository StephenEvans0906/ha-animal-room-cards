// Before / after pictures of the cut-off text fixes (docs/design/cutoff/README.md), on test/cutoff-rig.js's worst-case data.
//   node docs/design/cutoff/capture.js after                 → docs/design/cutoff/after-*.png (this checkout)
//   node docs/design/cutoff/capture.js before <old checkout> → before-*.png, drawn by the older checkout's code (copy
//     test/cutoff-rig.js into it first: `git worktree add /tmp/old e7e752a && cp test/cutoff-rig.js /tmp/old/test/`)
const path = require("path"), { chromium } = require("playwright");
const [which = "after", other] = process.argv.slice(2);
const C = require(path.join(other ? path.resolve(other) : path.join(__dirname, "../../.."), "test/cutoff-rig.js"));
// [file, app, width, text size, taps, scroll to (a selector, optional)]
const SHOTS = [
  ["01-siphon-stats-320", "siphon", 320, 1, ["main"]],
  ["02-siphon-money-tiles-320", "siphon", 320, 1, ["money"]],
  ["03-siphon-breakdown-412", "siphon", 412, 1, ["money", "Breakdown"], ".mtable"],
  ["04-siphon-species-chips-360", "siphon", 360, 1, ["dtab:2"], ".lsrow"],
  ["05-siphon-tank-big-text", "siphon", 412, 2, ["dtab:0"]],
  ["06-corkbark-main-big-text", "corkbark", 412, 2, ["main"]],
  ["07-corkbark-today-320", "corkbark", 320, 1, ["today"], ".trow"],
  ["08-corkbark-breeding-320", "corkbark", 320, 1, ["menu", "Breeding"]],
  ["09-corkbark-tiles-big-text", "corkbark", 360, 2, ["main", "Sample: Azul"], ".k-tiles"],
  ["10-leaflitter-main-big-text", "leaflitter", 412, 2, ["main"]],
  ["11-leaflitter-money-big-text", "leaflitter", 412, 2, ["money"]],
  ["12-leaflitter-all-money-320", "leaflitter", 320, 1, ["money", "See All Money ›"], ".mtable"],
  ["13-leaflitter-breeder-money-360", "leaflitter", 360, 1, ["money", "Breeder Money"]],
  ["14-leaflitter-what-happened-big-text", "leaflitter", 412, 2, ["today", "Log Something"]],
];
(async () => {
  const b = await chromium.launch(), only = process.env.ONLY;
  try {
    for (const [file, app, w, z, steps, to] of SHOTS) {
      if (only && !file.includes(only)) continue;
      const h = await C.open(b, app);
      try {
        await h.page.setViewportSize({ width: w, height: 760 });
        const s = C.screens(app).find((x) => x.steps.join() === steps.join()) || { steps: steps.map((t) => t), orig: steps };
        if (!(await C.go(h, app, steps, s.orig || steps, z))) console.log(`${file}: not reached`);
        if (to) await h.page.evaluate((sel) => { const e = window.__deep(sel).find(window.__vis); if (e) e.scrollIntoView({ block: "start" }); }, to);
        await h.page.waitForTimeout(400);
        await h.page.screenshot({ path: path.join(__dirname, `${which}-${file}.png`) });
      } finally { await h.close(); }
    }
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
