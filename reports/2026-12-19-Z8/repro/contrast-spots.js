// Z8: the near-miss contrast spots worked out by hand from the CSS, with ONE glow at a time (the card's two radial glows
// sit at opposite top corners, so they don't stack). Output: out/contrast-spots.txt. Run: node contrast-spots.js
const fs = require("fs"), path = require("path");
const P = (s) => { const m = s.match(/^#(..)(..)(..)$/); if (m) return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16), 1]; const r = s.match(/rgba\(([^)]+)\)/)[1].split(",").map(Number); return [r[0], r[1], r[2], r[3]]; };
const B = (f, b) => [0, 1, 2].map((i) => f[i] * f[3] + b[i] * (1 - f[3])).concat(1);
const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const R = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const hex = (c) => "#" + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const top = P("#0f2a38");
const bgs = { "card top, no glow": top, "card top-right glow (rgba(124,196,255,.14))": B(P("rgba(124,196,255,.14)"), top), "card top-left glow (rgba(63,200,192,.10))": B(P("rgba(63,200,192,.10)"), top) };
const out = [];
const row = (what, fg, layers) => { for (const [k, b0] of Object.entries(bgs)) { let b = b0; for (const l of layers) b = B(P(l), b); const r = R(fg, b); out.push(`${r.toFixed(2)}:1 ${r < 4.5 ? "FAIL" : "ok  "} ${what.padEnd(46)} ${hex(fg)} on ${hex(b)}  (${k})`); } };
row("Money tile 'Purchases & Sales ›' (.muted .small)", P("#8db0bd"), ["rgba(63,200,192,.10)"]);
row("Page subtitle '3 tanks. Tap one…' (.muted)", P("#8db0bd"), []);
row("Tile sub-line (.tile .tsub #9dbfcc)", P("#9dbfcc"), ["rgba(124,196,255,.07)"]);
row("Tile warning badge (.badge.warn #f6c86a)", P("#f6c86a"), ["rgba(124,196,255,.07)", "rgba(242,184,75,.10)"]);
row("'⬇️ Export' link (.link #7cc4ff)", P("#7cc4ff"), []);
row("Tile badge (.badge #bfe6ee)", P("#bfe6ee"), ["rgba(124,196,255,.07)", "rgba(124,196,255,.12)"]);
fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "..", "out", "contrast-spots.txt"), out.join("\n") + "\n");
console.log(out.join("\n"));
