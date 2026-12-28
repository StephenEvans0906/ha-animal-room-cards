// R11 part K (1): the text color pairs the kit draws, worked out from each app's own --k-* palette (read from its CSS),
// against WCAG AA (4.5:1 for body text, 3:1 for 18px+ display text and icons). Pure arithmetic: no browser needed.
//   REPO=<checkout> node contrast.js
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r11wK");
const rd = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const SRC = { siphon: rd("app/www/index.html"), corkbark: rd("apps/reptile/www/styles.css"), leaflitter: rd("apps/isopod/src/index.html") };
const tok = (css) => { const o = {}; for (const m of css.matchAll(/(--k-[\w-]+)\s*:\s*([^;]+);/g)) if (!(m[1] in o)) o[m[1]] = m[2].trim(); return o; };
const hex = (s) => { s = s.replace("#", ""); if (s.length === 3) s = [...s].map((c) => c + c).join(""); return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)); };
const parse = (v, under) => { v = v.trim(); if (v.startsWith("#")) return hex(v); const m = /rgba?\(([^)]+)\)/.exec(v); if (m) { const [r, g, b, a = 1] = m[1].split(",").map(Number); const u = under || [0, 0, 0]; return [r, g, b].map((c, i) => Math.round(c * a + u[i] * (1 - a))); } return null; };
const L = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
// [text token, background token, where the kit draws it, minimum]
const PAIRS = [["--k-ink", "--k-bg", "page text", 4.5], ["--k-ink", "--k-surface", "rows, cards, sheets", 4.5], ["--k-muted", "--k-surface", "a row's second line, labels", 4.5], ["--k-muted", "--k-bg", "muted text on the page", 4.5],
  ["--k-accent", "--k-bg", "titles, text buttons on the page", 4.5], ["--k-accent", "--k-surface", "text buttons in a sheet, icons", 3], ["--k-on-accent", "--k-accent", "primary pill, + Log", 4.5], ["--k-ink", "--k-surface-3", "toast, secondary pill", 4.5],
  ["--k-accent", "--k-surface-3", "the toast's Undo", 4.5], ["--k-late", "--k-surface", "late / overdue lines", 4.5], ["--k-warn", "--k-surface", "due-soon lines", 4.5], ["--k-ok", "--k-surface", "ok lines, money in", 4.5], ["--k-muted", "--k-surface", "tab bar labels (12px)", 4.5], ["--k-accent", "--k-surface-2", "the row avatar's icon / the active tab's icon", 3]];
const out = []; let bad = 0;
for (const [app, css] of Object.entries(SRC)) {
  const t = tok(css); const get = (k) => { let v = t[k]; for (let i = 0; i < 4 && v && /var\(/.test(v); i++) v = t[/var\((--k-[\w-]+)/.exec(v)[1]]; return v; };
  out.push(`\n== ${app}`);
  const order = ["--k-bg", "--k-surface", "--k-surface-2", "--k-surface-3"].map((k) => [k, L(parse(get(k)))]);
  const inv = order.slice(1).filter(([k, l], i) => l < order[i][1] - 1e-4);
  out.push(`   surfaces (lighter should mean higher): ${order.map(([k, l]) => `${k.slice(4)} ${get(k)} L=${l.toFixed(4)}`).join(", ")}${inv.length ? `  ← ${inv.map(([k]) => k).join(", ")} is DARKER than the step below it` : ""}`);
  for (const [fg, bg, where, min] of PAIRS) { const b = parse(get(bg)), f = parse(get(fg), b); if (!f || !b) { out.push(`   ?  ${fg} on ${bg}`); continue; } const r = ratio(f, b); const ok = r >= min; if (!ok) bad++; out.push(`   ${ok ? "ok " : "LOW"} ${r.toFixed(2).padStart(5)}:1 (needs ${min}) ${fg} ${get(fg)} on ${bg} ${get(bg)}: ${where}`); }
  const k1a = parse("#1a0703"), late = parse(get("--k-late")); out.push(`   ${ratio(k1a, late) >= 4.5 ? "ok " : "LOW"} ${ratio(k1a, late).toFixed(2).padStart(5)}:1 the kit's fixed #1a0703 on ${app}'s --k-late: Today's badge, a delete waiting for its 2nd tap`);
  const amb = parse("#f2b14c"), brown = parse("#3a2400"); out.push(`   (the kit's fixed Pro avatar #f2b14c / #3a2400 = ${ratio(brown, amb).toFixed(2)}:1, the same amber in every app; ${app}'s own --k-warn is ${get("--k-warn")})`);
}
fs.writeFileSync(path.join(__dirname, "../out/contrast.txt"), out.join("\n") + "\n"); console.log(out.join("\n")); console.log(bad ? `\n${bad} pair(s) under AA` : "\nall pairs pass AA");
