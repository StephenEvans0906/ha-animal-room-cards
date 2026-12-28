// R11 part L: compare every repro output in out/ (or OUTDIR) with R10's (594b96e) and print the files that differ once ids,
// timestamps and stamps are set aside, with the first differing lines.
// Run: node r11L-compare.js [R10 out folder] [this out folder]   → out/r11L-compare.txt
const fs = require("fs"), path = require("path");
const A = process.argv[2] || "/root/w/dr/reports/2026-12-27-R10/partL/out";
const B = process.argv[3] || path.join(__dirname, "..", "out");
const norm = (s) => s.replace(/\b1[78]\d{11}\b/g, "<ts>").replace(/\b(app|local|seed|ha|own|r)-[a-z0-9-]+/gi, "<id>").replace(/"(updated|v|at|seen)":[^,}\]]+/g, '"$1":<x>').replace(/\d+(\.\d+)?s\b/g, "<s>").replace(/\/root\/w\/r1[01]wL|\/root\/w\/r11L\/old594/g, "<repo>").replace(/Dec 2[5-9]|Dec 28/g, "<today>");
const out = [];
for (const f of fs.readdirSync(A).filter((x) => x.endsWith(".txt")).sort()) {
  const pb = path.join(B, f);
  if (!fs.existsSync(pb)) { out.push(`MISSING here: ${f}`); continue; }
  const a = norm(fs.readFileSync(path.join(A, f), "utf8")).split("\n"), b = norm(fs.readFileSync(pb, "utf8")).split("\n");
  if (a.join("\n") === b.join("\n")) { out.push(`same: ${f}`); continue; }
  const sa = new Set(a), sb = new Set(b);
  const gone = a.filter((x) => !sb.has(x)), added = b.filter((x) => !sa.has(x));
  out.push(`DIFFERS: ${f} (${gone.length} lines only in R10, ${added.length} only here)`);
  gone.slice(0, 6).forEach((x) => out.push(`   R10: ${x.slice(0, 260)}`));
  added.slice(0, 6).forEach((x) => out.push(`   now: ${x.slice(0, 260)}`));
}
fs.writeFileSync(path.join(B, process.env.OUTF || "r11L-compare.txt"), out.join("\n") + "\n");
console.log(out.join("\n"));
