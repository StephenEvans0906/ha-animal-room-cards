// E8: text contrast by the CSS cascade (no layout, no pixels): the text color, the background found by walking up to the first
// opaque fill (translucent fills and opacity composited), WCAG 2.x ratio, and the level the size and weight need
// (4.5:1, or 3:1 at 24px+ or 18.66px+ bold). Gradients count by their worst stop; a picture behind text can't be judged.
const NAMED = { white: [255, 255, 255, 1], black: [0, 0, 0, 1], transparent: [0, 0, 0, 0], red: [255, 0, 0, 1], gold: [255, 215, 0, 1], gray: [128, 128, 128, 1], grey: [128, 128, 128, 1], orange: [255, 165, 0, 1], green: [0, 128, 0, 1], inherit: null };
const { splitTop } = require("./cascade");
function parseColor(v) {
  if (v == null) return null; v = String(v).trim().toLowerCase();
  if (v in NAMED) return NAMED[v] && NAMED[v].slice();
  let m;
  if ((m = /^#([0-9a-f]{3,8})$/.exec(v))) { let s = m[1]; if (s.length === 3 || s.length === 4) s = [...s].map((c) => c + c).join(""); const n = [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)); return [...n, s.length === 8 ? parseInt(s.slice(6, 8), 16) / 255 : 1]; }
  if ((m = /^rgba?\(([^)]*)\)$/.exec(v))) { const p = m[1].split(/[\s,/]+/).filter(Boolean); const n = p.slice(0, 3).map((x) => (x.endsWith("%") ? parseFloat(x) * 2.55 : +x)); let a = p[3] == null ? 1 : p[3].endsWith("%") ? parseFloat(p[3]) / 100 : +p[3]; if (n.some((x) => isNaN(x))) return null; return [...n, a]; }
  if ((m = /^color-mix\(\s*in\s+srgb\s*,(.*)\)$/.exec(v))) { const parts = splitTop(m[1], ","); if (parts.length !== 2) return null; const one = (s) => { const mm = /^(.*?)\s+([\d.]+)%$/.exec(s.trim()); return mm ? [parseColor(mm[1]), +mm[2] / 100] : [parseColor(s.trim()), null]; }; let [[c1, p1], [c2, p2]] = parts.map(one); if (!c1 || !c2) return null; if (p1 == null && p2 == null) p1 = p2 = 0.5; else if (p1 == null) p1 = 1 - p2; else if (p2 == null) p2 = 1 - p1; const a = c1[3] * p1 + c2[3] * p2; if (a === 0) return [0, 0, 0, 0]; const ch = [0, 1, 2].map((i) => (c1[i] * c1[3] * p1 + c2[i] * c2[3] * p2) / a); return [...ch, a]; }
  return null;
}
const over = (top, under) => { const a = top[3]; return [0, 1, 2].map((i) => top[i] * a + under[i] * (1 - a)).concat(1); };
const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const hex = (c) => "#" + c.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
// the colors a background value paints: one color, a gradient's stops, or "image"
function fills(v) {
  if (!v || v === "none" || v === "initial" || v === "unset") return null;
  if (/url\(/.test(v)) return { image: true };
  const out = []; const grad = /(linear|radial|conic)-gradient\(/.test(v);
  for (const tok of v.match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|color-mix\((?:[^()]|\([^()]*\))*\)|\b(white|black|transparent)\b/g) || []) { const c = parseColor(tok); if (c) out.push(c); }
  if (!out.length) return null; return { colors: grad ? out : [out[out.length - 1]], grad };
}
function bgOf(el, cs, opts = {}) {
  // layers from el upward; stop at the first opaque one
  const layers = []; let op = 1, note = "";
  for (let e = el; e; e = cs.parentOf(e)) {
    if (e.nodeType !== 1) continue;
    const o = parseFloat(cs.value(e, "opacity")); if (!isNaN(o) && o < 1 && e !== el) op *= o;
    const f = fills(cs.value(e, "background-color") || cs.value(e, "background"));
    if (f && f.image) return { image: true, at: e };
    if (f) { const worst = f.colors; layers.push({ e, colors: worst, grad: f.grad }); if (worst.every((c) => c[3] >= 0.999)) break; }
  }
  const base = opts.page || [0, 0, 0, 1];
  // composite each choice of stop (a gradient: every stop; take all combinations, max 16)
  let outs = [base];
  for (let i = layers.length - 1; i >= 0; i--) { const nx = []; for (const u of outs) for (const c of layers[i].colors) nx.push(c[3] >= 0.999 ? c.slice(0, 3).concat(1) : over(c, u)); outs = nx.slice(0, 16); }
  return { colors: outs, from: layers.map((l) => l.e), grad: layers.some((l) => l.grad), opacity: op };
}
function textContrast(el, cs, opts = {}) {
  const fg0 = parseColor(cs.value(el, "color") || "#000");
  if (!fg0) return { unknown: "color " + cs.value(el, "color") };
  let op = 1; for (let e = el; e; e = cs.parentOf(e)) { if (e.nodeType !== 1) continue; const o = parseFloat(cs.value(e, "opacity")); if (!isNaN(o) && o < 1) op *= o; }
  const bg = bgOf(el, cs, opts); if (bg.image) return { image: true };
  const fs = cs.fontSize(el); const fw = parseInt(cs.value(el, "font-weight") || "400", 10) || (/bold/.test(cs.value(el, "font-weight") || "") ? 700 : 400);
  const large = fs >= 24 || (fs >= 18.66 && fw >= 700);
  const need = large ? 3 : 4.5;
  let worst = 99, wb = null;
  for (const b of bg.colors) { const fg = over([fg0[0], fg0[1], fg0[2], fg0[3] * op], b); const r = ratio(fg, b); if (r < worst) { worst = r; wb = { fg, b }; } }
  return { ratio: worst, need, fs, fw, fg: hex(wb.fg), bg: hex(wb.b), grad: bg.grad, opacity: op, from: bg.from };
}
module.exports = { parseColor, ratio, textContrast, hex, bgOf, over };
