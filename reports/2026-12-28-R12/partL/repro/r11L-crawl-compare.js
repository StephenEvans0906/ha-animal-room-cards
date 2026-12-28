// R11 part L: compare two crawls (r11L-crawl.js): the screens each tab's taps reach (popups and sheets by title, toasts),
// on 594b96e (the R10 app) against c1ebc77's new look. Prints what one reaches and the other doesn't.
// Run: node r11L-crawl-compare.js [out/r11L-crawl-594b96e.json] [out/r11L-crawl-kit.json]   → out/r11L-crawl-compare.txt
const fs = require("fs"), path = require("path");
const O = path.join(__dirname, "..", "out");
const A = JSON.parse(fs.readFileSync(process.argv[2] || path.join(O, "r11L-crawl-594b96e.json"), "utf8"));
const B = JSON.parse(fs.readFileSync(process.argv[3] || path.join(O, "r11L-crawl-kit.json"), "utf8"));
const clean = (t) => String(t).replace(/^(popup|sheet):/, "").replace(/[\p{Extended_Pictographic}\uFE0F]/gu, "").replace(/\s+/g, " ").trim().replace(/: .*$/, "");
const reach = (R) => { const out = {}; for (const [t, v] of Object.entries(R.tabs)) { const s = out[t] = new Set(); for (const x of v.taps) { (x.opened || []).forEach((o) => s.add(clean(o))); for (const y of x.inner || []) (y.opened || []).forEach((o) => s.add(clean(o))); } } return out; };
const ra = reach(A), rb = reach(B), lines = [`${A.label} (${A.taps} taps) against ${B.label} (${B.taps} taps)`];
for (const t of Object.keys(ra)) {
  const a = ra[t], b = rb[t] || new Set();
  const onlyA = [...a].filter((x) => !b.has(x)), onlyB = [...b].filter((x) => !a.has(x));
  lines.push(`\n== ${t}: ${a.size} screens on ${A.label}, ${b.size} on ${B.label}`);
  lines.push(`   only on ${A.label}: ${onlyA.join(" | ") || "(none)"}`);
  lines.push(`   only on ${B.label}: ${onlyB.join(" | ") || "(none)"}`);
}
lines.push(`\nerrors: ${A.label} ${A.errors.length}, ${B.label} ${B.errors.length}; bad text: ${A.bad.length} / ${B.bad.length}; unnamed buttons: ${A.noName.length} / ${B.noName.length}`);
fs.writeFileSync(path.join(O, "r11L-crawl-compare.txt"), lines.join("\n") + "\n");
console.log(lines.join("\n"));
