// E14: short labels that aren't Title Case, from every screen outline written by explore.js and the *-jobs.js runs
// (OUT/out/**.txt): control names and headings of 1–5 words, and plain text lines of 1–4 words. A word counts as lower
// case when it starts with a-z and isn't a unit or a code (gal, mL, ppm, pH, dGH, e.g., 7d, x…). Output: OUT/out/titlecase.txt
const fs = require("fs"), path = require("path");
const OUT = path.join(__dirname, "..", "out");
const files = []; (function w(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) w(p); else if (/\.txt$/.test(f) && !/titlecase|strings-|jobs-(pro|free)\.txt$/.test(f)) files.push(p); } })(OUT);
const OK = /^(gal|mL|ml|L|l|g|kg|oz|lb|lbs|in|cm|mm|ppm|ppt|pH|dGH|dKH|°F|°C|e\.g\.|vs|x|×|via|iOS|iPhone|iPad|am|pm|mo|wk|yr|yrs|min|sec|h|d|w|m|y|s|kWh|ppb|µS|uS|mS|i\.e\.|etc\.?)$/;
const hits = new Map();
for (const f of files) {
  const app = path.relative(OUT, f).split(path.sep)[0].replace(/^screens-|-jobs-(pro|free)$/g, "").replace(/-jobs.*/, "");
  for (const raw of fs.readFileSync(f, "utf8").split("\n")) {
    const l = raw.trim(); let t = null, kind = "";
    const m = /^\[(?:(?:tab|menuitem|summary|radio|option|link): )?([^\]]+?)(?: \((?:pressed|selected|expanded|checked|disabled)\))*\]$/.exec(l);
    if (m && !/^(input|select|textarea):/.test(l.slice(1))) { t = m[1]; kind = "control"; }
    else if (l.startsWith("# ")) { t = l.slice(2); kind = "heading"; }
    else if (l && !l.startsWith("[") && !/[.!?:]$/.test(l)) { t = l; kind = "text"; }
    if (!t) continue;
    const words = t.replace(/[(),·:;!?"“”…/+&\[\]~–—-]/g, " ").split(/\s+/).filter((x) => /[A-Za-z]/.test(x));
    if (!words.length || words.length > (kind === "text" ? 4 : 5)) continue;
    const low = words.filter((x) => /^[a-z]/.test(x) && !OK.test(x) && !/^\d/.test(x));
    if (!low.length) continue;
    const k = `${app} · ${kind} · ${t}`; hits.set(k, (hits.get(k) || 0) + 1);
  }
}
const lines = [...hits.keys()].sort();
fs.writeFileSync(path.join(OUT, "titlecase.txt"), lines.join("\n") + "\n"); console.log(lines.join("\n"));
