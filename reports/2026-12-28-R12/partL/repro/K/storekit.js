// R11 part K (4): the App Store kits against Apple's limits, counted here (not trusting the counts written in the kits):
// name 30, subtitle 30, promotional text 170, keywords 100 bytes (UTF-8), description 4,000, What's New 4,000 characters;
// no Google Play / Play Store / Android in any paste-ready text; keywords: no spaces, no word already in the name or
// subtitle, no repeats; the counts written in brackets match.  REPO=<checkout> node storekit.js
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r11wK");
const rd = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const chars = (s) => [...s].length, bytes = (s) => Buffer.byteLength(s, "utf8");
const BAD = /Google Play|Play Store|\bAndroid\b|\bAPK\b/;
const out = []; let problems = 0;
const say = (ok, msg) => { out.push(`${ok ? "ok  " : "BAD "} ${msg}`); if (!ok) problems++; };
function field(md, label) { const m = new RegExp(`\\*\\*${label}[^*]*\\*\\*\\s*([^\\n]*)`).exec(md); return m ? m[1].trim() : null; }
function nextLine(md, label) { const i = md.indexOf(label); if (i < 0) return null; const rest = md.slice(i).split("\n"); return rest[1].trim(); }
function block(md, heading) { const i = md.indexOf(heading); if (i < 0) return null; const s = md.indexOf("```", i); const e = md.indexOf("```", s + 3); return s < 0 || e < 0 ? null : md.slice(md.indexOf("\n", s) + 1, e).replace(/\n$/, ""); }
function check(app, file, extra = {}) {
  const md = rd(file);
  out.push(`\n== ${app} (${file})`);
  const nameRaw = extra.name || field(md, "Name \\(30\\):"), subRaw = extra.sub || field(md, "Subtitle \\(30\\):");
  const strip = (s) => (s || "").replace(/\s*\((\d+)\)\s*$/, "");
  const claimed = (s) => { const m = /\((\d+)\)\s*$/.exec(s || ""); return m ? +m[1] : null; };
  const name = strip(nameRaw), sub = strip(subRaw);
  say(name && chars(name) <= 30, `name "${name}" ${chars(name)}/30${claimed(nameRaw) != null && claimed(nameRaw) !== chars(name) ? ` (the kit says ${claimed(nameRaw)})` : ""}`);
  say(sub && chars(sub) <= 30, `subtitle "${sub}" ${chars(sub)}/30${claimed(subRaw) != null && claimed(subRaw) !== chars(sub) ? ` (the kit says ${claimed(subRaw)})` : ""}`);
  const promo = extra.promo || nextLine(md, "**Promotional text (170):**");
  say(promo && chars(promo) <= 170, `promotional text ${chars(promo || "")}/170`);
  const kw = extra.kw || nextLine(md, "**Keywords (100");
  say(kw && bytes(kw) <= 100, `keywords ${bytes(kw || "")}/100 bytes: ${kw}`);
  const words = (kw || "").split(",");
  say(!/\s/.test(kw || ""), "keywords have no spaces");
  const nameWords = new Set(`${name} ${sub}`.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
  const dup = words.filter((w) => nameWords.has(w.toLowerCase()));
  say(!dup.length, `no keyword repeats the name or subtitle${dup.length ? ": " + dup.join(", ") : ""}`);
  const rep = words.filter((w, i) => words.indexOf(w) !== i);
  say(!rep.length, `no keyword twice${rep.length ? ": " + rep.join(", ") : ""}`);
  const desc = block(md, "## Description");
  say(desc && chars(desc) <= 4000, `description ${chars(desc || "")}/4000`);
  const wn = extra.whatsNew !== undefined ? extra.whatsNew : block(md, "### What's New");
  if (wn != null) say(chars(wn) <= 4000, `What's New ${chars(wn)}/4000`); else out.push("     (no What's New block in this kit)");
  for (const [k, v] of Object.entries({ name, sub, promo, kw, desc, wn })) if (v && BAD.test(v)) say(false, `${k} names another store or platform: "${(BAD.exec(v) || [])[0]}"`);
  if (![name, sub, promo, kw, desc, wn].some((v) => v && BAD.test(v))) say(true, "no Google Play / Play Store / Android / APK in any paste-ready text");
  const notes = block(md, "## App Review Information") || "";
  say(!BAD.test(notes), "App Review notes name no other store");
  return md;
}
const cork = check("Corkbark iPhone 1.0", "store/ios-corkbark/listing.md");
const leaf = check("Leaflitter iPhone 1.0", "store/ios-leaflitter/listing.md");
// Siphon 1.0.2: the 1.0.2 fields are in store/keywords-2026-12-27.md (name unchanged, new subtitle and keywords)
const kwmd = rd("store/keywords-2026-12-27.md");
const sub102 = (/\| Subtitle \(30\) \|[^|]*\| \*\*([^*]+)\*\*/.exec(kwmd) || [])[1], kw102 = (/\| Keywords \(100\) \|[^|]*\| \*\*([^*]+)\*\*/.exec(kwmd) || [])[1];
const promo102 = (/## Promotional Text \(170[^\n]*\n\n([^\n]+)/.exec(kwmd) || [])[1];
check("Siphon iPhone 1.0.2", "store/ios/listing.md", { sub: sub102, kw: kw102, promo: promo102, whatsNew: fs.existsSync(path.join(REPO, "store/ios/release-1.0.2.md")) ? block(rd("store/ios/release-1.0.2.md"), "## What's New") : null });
out.push(`     store/ios/release-1.0.2.md: ${fs.existsSync(path.join(REPO, "store/ios/release-1.0.2.md")) ? "present" : "MISSING (1.0.1's is store/ios/release-1.0.1.md; 1.0.2 has no App Store What's New text yet)"}`);
// stale notes in the kits
for (const [app, md] of [["Corkbark", cork], ["Leaflitter", leaf]]) {
  const stale = /## Before Submitting \(Fixes Still To Make In The App/.test(md);
  out.push(`     ${app} kit: "Before Submitting (Fixes Still To Make In The App)" section ${stale ? "still there" : "gone"}`);
}
const wnj = JSON.parse(rd("app/www/whatsnew.json")); const e102 = (wnj.notes || []).find((n) => n.ios === "1.0.2");
const r101 = rd("store/ios/release-1.0.1.md");
if (e102) { const shipped = e102.lines.filter((l) => r101.includes(l.split(":")[0])); out.push(`     app/www/whatsnew.json's iPhone 1.0.2 entry: ${e102.lines.length} lines, ${shipped.length} of them already in 1.0.1's What's New (${shipped.map((l) => l.split(":")[0].split(" by")[0]).join("; ")})`); }
fs.writeFileSync(path.join(__dirname, "../out/storekit.txt"), out.join("\n") + "\n");
console.log(out.join("\n")); console.log(problems ? `\n${problems} problem(s)` : "\nall within Apple's limits");
