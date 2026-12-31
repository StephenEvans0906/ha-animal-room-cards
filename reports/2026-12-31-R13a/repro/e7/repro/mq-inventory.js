// E7: every width / height @media rule the three apps load (file:line), and which of the tested sizes turn it on.
// Also: Siphon's "expanded" query in its three places (applayout.js, index.html, app.js WIDE) must match, and which rules
// change a phone held sideways (under 500px tall: "phone layouts must not change", AGENTS.md / docs/launch/fold-tablet.md).
//   REPO=<checkout> node mq-inventory.js   → out/mq-inventory.txt
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/e7w");
const { mediaOk } = require("./cascade"); const { VPS } = require("./viewports");
const FILES = {
  siphon: ["app/www/index.html", "cards/applayout.js", "cards/shared.js", "cards/animal-room-cards.js", "cards/calculators.js", "app/www/away.js", "app/www/sitter.js", "apps/shared/appkit.js"],
  corkbark: ["apps/reptile/www/styles.css", "apps/shared/appkit.js"],
  leaflitter: ["apps/isopod/src/isolayout.js", "cards/shared.js", "apps/shared/appkit.js"],
};
const out = [];
const rows = [];
for (const [app, files] of Object.entries(FILES)) for (const f of files) {
  const lines = fs.readFileSync(path.join(REPO, f), "utf8").split("\n");
  lines.forEach((ln, i) => {
    for (const m of ln.matchAll(/@media\s*([^{]+)\{/g)) {
      const cond = m[1].trim(); if (!/(min|max)-(width|height)/.test(cond)) continue;
      const on = VPS.filter((v) => mediaOk([cond], { w: v.w, h: v.h })).map((v) => v.tag);
      // what the rule styles (first selector after the brace)
      const after = ln.slice(m.index + m[0].length).trim().slice(0, 90) || (lines[i + 1] || "").trim().slice(0, 90);
      rows.push({ app, f, line: i + 1, cond, on, after });
    }
  });
}
const seen = new Set();
out.push("Width / height @media rules (file:line · condition · sizes where it is on · what it styles)\n");
for (const r of rows) { const k = r.f + ":" + r.line + r.cond; const dup = seen.has(k); seen.add(k); if (dup) continue;
  out.push(`${(r.f + ":" + r.line).padEnd(34)} ${r.cond.padEnd(46)} on: ${r.on.join(",") || "-"}\n${"".padEnd(34)} ${r.after}`); }
// Siphon's expanded query in its three places
const wq = [];
const ix = fs.readFileSync(path.join(REPO, "app/www/index.html"), "utf8"), al = fs.readFileSync(path.join(REPO, "cards/applayout.js"), "utf8"), aj = fs.readFileSync(path.join(REPO, "app/www/app.js"), "utf8");
wq.push(["index.html (rail)", (/@media\s*(\(min-width: 840px\)[^{]*)\{\s*\n?\s*body\.app \{ --navw/.exec(ix) || [])[1]]);
wq.push(["applayout.js (expanded)", (/Expanded \(840px[\s\S]*?@media\s*([^{]+)\{/.exec(al) || [])[1]]);
wq.push(["app.js WIDE", (/const WIDE = "([^"]+)"/.exec(aj) || [])[1]]);
out.push("\nSiphon's expanded query, three places (must match):");
for (const [k, v] of wq) out.push(`  ${k.padEnd(26)} ${v ? v.trim() : "(not found)"}`);
out.push(`  → ${new Set(wq.map((x) => (x[1] || "").trim())).size === 1 ? "same" : "DIFFERENT"}`);
// phones held sideways: rules on at iphoneL / androidL that are off at the same phone upright
out.push("\nRules that change a phone held sideways (on at iphoneL 932x430 or androidL 915x412, off upright at 430x932 / 412x915):");
for (const r of rows) {
  const side = ["iphoneL", "androidL"].filter((t) => r.on.includes(t));
  if (!side.length) continue;
  const upright = [{ w: 430, h: 932 }, { w: 412, h: 915 }].some((v) => mediaOk([r.cond], v));
  if (upright) continue;
  if (/max-height/.test(r.cond)) { out.push(`  (on purpose, a short-screen rule) ${r.f}:${r.line} ${r.cond}`); continue; }
  out.push(`  ${r.app.padEnd(10)} ${(r.f + ":" + r.line).padEnd(32)} ${r.cond.padEnd(28)} on at ${side.join(", ")}: ${r.after}`);
}
fs.writeFileSync(path.join(__dirname, "../out/mq-inventory.txt"), out.join("\n") + "\n"); console.log(out.join("\n"));
