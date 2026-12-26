// R5: Corkbark fuzz stop at seed 71004 (monkey tap "gpt" showed nothing). Replays the trace up to the step before, then shows the
// chart the monkey tapped: how many points it has and which one is picked.   REPO=<checkout> node r5-cork-gpt.js [fail.json]
const path = require("path"), fs = require("fs");
const F = require(path.join(__dirname, "d2/corkbark/fuzz.js"));
const x = JSON.parse(fs.readFileSync(process.argv[2] || path.join(__dirname, "../out/fuzz/corkbark/fail-71004.json"), "utf8"));
(async () => {
  const S = await F.runTrace(x.seed, x.trace.slice(0, -1), { keepOpen: true });
  const d = S.h.w.document;
  const charts = [...d.querySelectorAll('[data-act="gpt"]')].map((g) => { const svg = g.querySelector("svg"); let xs = []; try { xs = JSON.parse(svg.getAttribute("data-xs") || "[]"); } catch (e) {} const rd = g.nextElementSibling ? g.nextElementSibling.textContent.replace(/\s+/g, " ").trim() : ""; return { c: g.dataset.c, points: xs.length, reading: rd.slice(0, 80) }; });
  console.log("charts on screen before the tap:", JSON.stringify(charts));
  console.log("picked point (ui.gsel):", JSON.stringify(S.h.R.ui.gsel || null));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
