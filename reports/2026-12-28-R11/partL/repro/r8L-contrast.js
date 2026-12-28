// R8 part L: contrast of the Due First colors on the popup backgrounds, and how far apart amber and red are (CIEDE2000).
// Run: node r8L-contrast.js → out/r8L-contrast.txt
const fs = require("fs"), path = require("path");
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const L = (h) => { const [r, g, b] = hex(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const cr = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const lab = (h) => { const [r, g, b] = hex(h).map(lin); let X = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, Y = r * 0.2126 + g * 0.7152 + b * 0.0722, Z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883; const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116); return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))]; };
function de2000(a, b) { const [L1, a1, b1] = lab(a), [L2, a2, b2] = lab(b); const rad = Math.PI / 180; const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cb = (C1 + C2) / 2; const G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7))); const a1p = a1 * (1 + G), a2p = a2 * (1 + G); const C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2); const h1 = (Math.atan2(b1, a1p) / rad + 360) % 360, h2 = (Math.atan2(b2, a2p) / rad + 360) % 360; const dL = L2 - L1, dC = C2p - C1p; let dh = h2 - h1; if (Math.abs(dh) > 180) dh -= Math.sign(dh) * 360; const dH = 2 * Math.sqrt(C1p * C2p) * Math.sin(dh * rad / 2); const Lb = (L1 + L2) / 2, Cbp = (C1p + C2p) / 2; let hb = (h1 + h2) / 2; if (Math.abs(h1 - h2) > 180) hb += 180; const T = 1 - 0.17 * Math.cos((hb - 30) * rad) + 0.24 * Math.cos(2 * hb * rad) + 0.32 * Math.cos((3 * hb + 6) * rad) - 0.2 * Math.cos((4 * hb - 63) * rad); const Sl = 1 + 0.015 * (Lb - 50) ** 2 / Math.sqrt(20 + (Lb - 50) ** 2), Sc = 1 + 0.045 * Cbp, Sh = 1 + 0.015 * Cbp * T; const Rt = -2 * Math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((hb - 275) / 25) ** 2)) * rad); return Math.sqrt((dL / Sl) ** 2 + (dC / Sc) ** 2 + (dH / Sh) ** 2 + Rt * (dC / Sc) * (dH / Sh)); }
// simple deuteranopia / protanopia simulation (Machado 2009, severity 1) on linear RGB
const sim = (h, M) => { const v = hex(h).map(lin); const o = M.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]).map((c) => Math.max(0, Math.min(1, c))); const g = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055); return "#" + o.map((c) => Math.round(g(c) * 255).toString(16).padStart(2, "0")).join(""); };
const DEU = [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]];
const PRO = [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]];
const C = { "plain (--w-ink)": "#e9e2cf", "amber .bad": "#e2a45c", "red .neg": "#d9825b", "small line (--w-soft)": "#b3ab94" };
const BG = { "dashboard modal top #263222": "#263222", "dashboard modal bottom #1b241d": "#1b241d", "app modal top #2e1f14": "#2e1f14", "app modal bottom #140b06": "#140b06" };
const out = [];
for (const [n, c] of Object.entries(C)) out.push(`${n.padEnd(22)} ${c}: ` + Object.entries(BG).map(([b, h]) => `${b} ${cr(c, h).toFixed(2)}:1`).join(" · "));
out.push(`amber vs red: CIEDE2000 ${de2000(C["amber .bad"], C["red .neg"]).toFixed(1)} (≈2.3 is a just-noticeable difference; 10+ clearly different)`);
out.push(`amber vs plain: CIEDE2000 ${de2000(C["amber .bad"], C["plain (--w-ink)"]).toFixed(1)}; red vs plain ${de2000(C["red .neg"], C["plain (--w-ink)"]).toFixed(1)}`);
out.push(`deuteranopia: amber ${sim(C["amber .bad"], DEU)} red ${sim(C["red .neg"], DEU)} ΔE ${de2000(sim(C["amber .bad"], DEU), sim(C["red .neg"], DEU)).toFixed(1)}`);
out.push(`protanopia:   amber ${sim(C["amber .bad"], PRO)} red ${sim(C["red .neg"], PRO)} ΔE ${de2000(sim(C["amber .bad"], PRO), sim(C["red .neg"], PRO)).toFixed(1)}`);
console.log(out.join("\n")); fs.writeFileSync(path.join(__dirname, "..", process.env.OUTDIR || "out", "r8L-contrast.txt"), out.join("\n") + "\n");
