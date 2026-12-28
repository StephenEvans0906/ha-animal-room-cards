// R11 part K: reads out/crawl-<app>[-zoom2].json (crawl.js) and writes out/analysis[-zoom2].txt: names, roles and tap targets
// per screen (deduplicated), and the kit parts side by side (value in each app, and who sets it: the kit or an app rule).
//   node analyze.js [--zoom=2]
const fs = require("fs"), path = require("path");
const OUT = path.resolve(__dirname, "../out");
const z = (process.argv.find((a) => a.startsWith("--zoom=")) || "").slice(7);
const tag = z && z !== "1" ? `-zoom${z}` : "";
const apps = ["siphon", "corkbark", "leaflitter"].filter((a) => fs.existsSync(path.join(OUT, `crawl-${a}${tag}.json`)));
const R = Object.fromEntries(apps.map((a) => [a, JSON.parse(fs.readFileSync(path.join(OUT, `crawl-${a}${tag}.json`), "utf8"))]));
const lines = [];
const p = (s) => lines.push(s);
for (const a of apps) {
  const r = R[a];
  p(`\n=== ${a}: ${r.screens.length} screens, ${r.screens.reduce((n, s) => n + s.controls, 0)} controls checked; crawl errors: ${r.log.length}`);
  r.log.slice(0, 12).forEach((l) => p("  (crawl) " + l));
  for (const k of ["noname", "placeholderOnly", "emojiName", "norole", "small", "inlineSmall"]) {
    const seen = new Map();
    for (const s of r.screens) for (const x of s[k]) { const key = x.replace(/\d+x\d+/, "").replace(/\[aria-label=[^\]]*\]/, "").replace(/"[^"]*"/, "").replace(/\s+\d+px/, ""); if (!seen.has(key)) seen.set(key, { x, where: [s.key] }); else if (seen.get(key).where.length < 4) seen.get(key).where.push(s.key); }
    if (!seen.size) { p(`  ${k}: none`); continue; }
    p(`  ${k}: ${seen.size} kind(s)`);
    for (const { x, where } of seen.values()) p(`    - ${x}   @ ${where.join(" | ")}`);
  }
}
// parts side by side
p(`\n=== kit parts side by side (first visible one in each app; value, then who sets it: kit = the kit's own rule)`);
const parts = [...new Set(apps.flatMap((a) => Object.keys(R[a].parts)))];
for (const part of parts) {
  const have = apps.filter((a) => R[a].parts[part]);
  const props = Object.keys((R[have[0]] || {}).parts[part].info);
  const diffs = [];
  for (const pr of props) {
    const vals = have.map((a) => R[a].parts[part].info[pr]);
    const appSet = vals.some((v) => v.src !== "kit" && v.src !== "inherited/ua");
    const differ = new Set(vals.map((v) => v.v)).size > 1;
    // a color or font that differs only through the --k-* palette is expected; flag only when an app rule sets it, or sizes differ
    const tokenOnly = /color|font-family|background/.test(pr) && vals.every((v) => v.src === "kit" || v.src === "inherited/ua");
    if ((differ && !tokenOnly) || appSet) diffs.push(`      ${pr.padEnd(22)} ${have.map((a, i) => `${a}: ${vals[i].v} [${vals[i].src === "kit" ? "kit" : vals[i].src}]`).join("  |  ")}`);
  }
  p(`  ${part}  (${have.join(", ")}${have.length < apps.length ? "; not seen in " + apps.filter((a) => !have.includes(a)).join(", ") : ""})${diffs.length ? "" : ": same everywhere (only --k-* palette differs)"}`);
  diffs.forEach((d) => p(d));
}
fs.writeFileSync(path.join(OUT, `analysis${tag}.txt`), lines.join("\n") + "\n");
console.log(lines.join("\n"));
