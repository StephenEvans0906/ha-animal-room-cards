// R8 part L: a small CSS cascade engine for jsdom (which has no layout and, here, doesn't apply specificity right).
// For an element inside a card's shadow root it works out the cascaded and computed value of color, font-size and
// font-weight from every <style> in the shadow root and in the page: selector specificity (incl. :host, :host(x),
// :not/:is/:where), !important, source order, inline style, simple width media queries, `inherit`, `var()` with
// fallbacks, and the `font` shorthand (size and weight). Not a renderer: no UA defaults beyond 16px/400/canvastext.
const path = require("path");
const REPO = process.env.REPO || "/root/w/r10wL";
const CSSOM = require(path.join(REPO, "node_modules/rrweb-cssom"));

function specOf(sel) {
  let s = sel.replace(/::?(before|after|first-line|first-letter|placeholder|selection|slotted\([^)]*\))/g, " ");
  let a = 0, b = 0, c = 0;
  s = s.replace(/:(not|is|has|host|where)\(([^()]*(\([^()]*\))?[^()]*)\)/g, (m, k, inner) => {
    if (k === "where") return " ";
    // :not/:is/:has take their most specific argument; :host(x) is a pseudo-class plus x
    const best = inner.split(",").map((x) => specOf(x.trim())).sort((p, q) => q[0] - p[0] || q[1] - p[1] || q[2] - p[2])[0] || [0, 0, 0];
    a += best[0]; b += best[1] + (k === "host" ? 1 : 0); c += best[2]; return " ";
  });
  a += (s.match(/#[\w-]+/g) || []).length;
  b += (s.match(/\.[\w-]+/g) || []).length + (s.match(/\[[^\]]*\]/g) || []).length + (s.match(/:[\w-]+(\([^)]*\))?/g) || []).length;
  c += (s.replace(/#[\w-]+|\.[\w-]+|\[[^\]]*\]|:[\w-]+(\([^)]*\))?/g, " ").match(/(^|[\s>+~])[a-zA-Z][\w-]*/g) || []).length;
  return [a, b, c];
}
const cmp = (x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
const splitSel = (t) => { const out = []; let d = 0, cur = ""; for (const ch of t) { if (ch === "(") d++; if (ch === ")") d--; if (ch === "," && !d) { out.push(cur.trim()); cur = ""; } else cur += ch; } if (cur.trim()) out.push(cur.trim()); return out; };
const mediaOk = (mt, width) => {
  if (!mt) return true;
  if (/print|hover|pointer|prefers-reduced|orientation/.test(mt) && !/max-width|min-width/.test(mt)) return /pointer:\s*coarse/.test(mt) ? width < 700 : false;
  let ok = true;
  mt.replace(/max-width:\s*([\d.]+)px/g, (m, v) => { if (width > +v) ok = false; });
  mt.replace(/min-width:\s*([\d.]+)px/g, (m, v) => { if (width < +v) ok = false; });
  if (/prefers-color-scheme:\s*light/.test(mt)) ok = false;
  return ok;
};

// rules: [{ sel, sp, decl: {prop: {v, imp}}, order, where }]
function rulesOf(texts, width) {
  const out = []; let order = 0;
  texts.forEach(({ text, where }) => {
    let sh; try { sh = CSSOM.parse(text); } catch (e) { return; }
    const walk = (rules, mt) => { for (const r of rules) {
      order++;
      if (r.cssRules && !r.selectorText) { const m2 = r.media ? (r.media.mediaText || [...r.media].join(",")) : ""; if (r.media && !mediaOk(m2, width)) continue; if (r.conditionText && /container|supports/.test(String(r.constructor && r.constructor.name))) { /* container queries: taken as matching */ } walk(r.cssRules, m2); continue; }
      if (!r.selectorText || !r.style) continue;
      const decl = {};
      for (let i = 0; i < r.style.length; i++) { const p = r.style[i]; decl[p] = { v: r.style.getPropertyValue(p).trim(), imp: r.style.getPropertyPriority(p) === "important" }; }
      for (const sel of splitSel(r.selectorText)) out.push({ sel, sp: specOf(sel), decl, order, where, media: mt || "" });
    } };
    walk(sh.cssRules, "");
  });
  return out;
}

// does sel match el? el is in a shadow root whose host is `host` (or in the page when host is null)
function matches(el, sel, host) {
  const inShadow = !!host && el !== host;
  if (/:host/.test(sel)) {
    if (!host) return false;
    const m = sel.match(/^:host(?:\(([^)]*)\))?(.*)$/);
    if (!m) return false;
    const hostOk = !m[1] || safeMatch(host, m[1]);
    const rest = m[2].trim();
    if (!rest) return el === host && hostOk;
    if (!inShadow || !hostOk) return false;
    const r2 = rest.replace(/^>\s*/, "");
    if (rest.startsWith(">")) return safeMatch(el, r2) && el.parentNode && el.parentNode.nodeType === 11;
    return safeMatch(el, r2);
  }
  if (el === host) return false; // shadow rules never match the host except via :host
  return safeMatch(el, sel);
}
const safeMatch = (el, sel) => { try { return el.matches(sel.replace(/::?(before|after|placeholder|selection)\b.*$/, "")) && !/::?(before|after|placeholder|selection)/.test(sel); } catch (e) { return false; } };

// shorthand `font`: size and weight tokens
const fontParts = (v) => {
  if (/^(inherit|initial|unset)$/.test(v)) return { size: v, weight: v };
  const t = v.replace(/\/[^\s]+/, "").split(/\s+/);
  const size = t.find((x) => /^[\d.]+(px|em|rem|%|pt)$|^(small|medium|large|x-large|smaller|larger)$/.test(x)) || "medium";
  const weight = t.find((x) => /^(bold|bolder|lighter|normal|[1-9]00)$/.test(x) && x !== "normal") || "normal";
  return { size, weight };
};

class Cascade {
  constructor(shadowTexts, pageTexts, width) {
    this.shadow = rulesOf(shadowTexts, width); this.page = rulesOf(pageTexts, width);
  }
  // the winning declaration for prop on el (with `font` folded into font-size / font-weight)
  winner(el, prop, host) {
    // page rules apply to light-DOM elements (incl. the host); shadow rules to shadow elements and the host via :host.
    // Origin order: for the host, page (outer) rules beat :host rules for normal declarations.
    const isHost = el === host, inShadow = host && !isHost && el.getRootNode() !== el.ownerDocument;
    const sets = inShadow ? [this.shadow] : isHost ? [this.shadow, this.page] : [this.page];
    let best = null;
    sets.forEach((rules, si) => {
      for (const r of rules) {
        let d = r.decl[prop], via = prop;
        if (!d && (prop === "font-size" || prop === "font-weight") && r.decl.font) { const fp = fontParts(r.decl.font.v); d = { v: prop === "font-size" ? fp.size : fp.weight, imp: r.decl.font.imp }; via = "font"; }
        if (!d) continue;
        if (!matches(el, r.sel, inShadow || isHost ? host : null)) continue;
        const c = { v: d.v, imp: d.imp, sp: r.sp, order: r.order + si * 1e6, sel: r.sel, where: r.where, via, media: r.media };
        if (!best || (c.imp && !best.imp) || (c.imp === best.imp && (cmp(c.sp, best.sp) > 0 || (cmp(c.sp, best.sp) === 0 && c.order >= best.order)))) best = c;
      }
    });
    const inl = el.style && el.style.getPropertyValue(prop);
    if (inl && !(best && best.imp)) best = { v: inl, sel: "(inline style)", sp: [1, 0, 0, 0], where: "inline" };
    return best;
  }
  parentOf(el, host) { const p = el.parentNode; if (!p) return null; if (p.nodeType === 11) return host; if (p.nodeType === 9) return null; return p; }
  customProp(el, name, host) { // custom properties inherit
    for (let e = el; e; e = this.parentOf(e, host)) { const w = this.winner(e, name, host); if (w) return this.resolve(w.v, e, host); }
    return null;
  }
  resolve(v, el, host) {
    let guard = 0;
    while (/var\(/.test(v) && guard++ < 10) v = v.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*(\([^()]*\))?[^()]*))?\)/, (m, n, fb) => { const x = this.customProp(el, n, host); return x != null ? x : fb != null ? fb.trim() : "(unset)"; });
    return v;
  }
  // computed color: follows inherit up the tree; returns { value, from: [chain] }
  color(el, host) {
    const chain = [];
    for (let e = el; e; e = this.parentOf(e, host)) {
      const w = this.winner(e, "color", host);
      if (w && !/^(inherit|unset)$/.test(w.v)) { chain.push(desc(e, w)); return { value: this.resolve(w.v, e, host), chain }; }
      chain.push(desc(e, w || { sel: "(none: inherits)" }));
    }
    return { value: "canvastext (UA default)", chain };
  }
  fontSize(el, host) { // px
    const parent = this.parentOf(el, host);
    const pPx = parent ? this.fontSize(parent, host).px : 16;
    const w = this.winner(el, "font-size", host);
    if (!w || /^(inherit|unset)$/.test(w.v)) return { px: pPx, rule: w ? w.sel : "(inherits)" };
    const v = this.resolve(w.v, el, host);
    let px = pPx, m;
    if ((m = v.match(/^([\d.]+)em$/))) px = pPx * +m[1];
    else if ((m = v.match(/^([\d.]+)rem$/))) px = 16 * +m[1];
    else if ((m = v.match(/^([\d.]+)%$/))) px = pPx * +m[1] / 100;
    else if ((m = v.match(/^([\d.]+)px$/))) px = +m[1];
    else if (v === "smaller") px = pPx / 1.2; else if (v === "larger") px = pPx * 1.2;
    else if (v === "small") px = 13; else if (v === "medium") px = 16; else if (v === "large") px = 18;
    return { px, rule: `${w.sel} { font-size: ${w.v} }${w.via === "font" ? " (font shorthand)" : ""}` };
  }
  fontWeight(el, host) {
    const w = this.winner(el, "font-weight", host);
    if (!w || /^(inherit|unset)$/.test(w.v)) { const p = this.parentOf(el, host); return p ? this.fontWeight(p, host) : { w: 400, rule: "(UA)" }; }
    const v = w.v; const p = this.parentOf(el, host); const pw = () => (p ? this.fontWeight(p, host).w : 400);
    const n = v === "bold" ? 700 : v === "normal" ? 400 : v === "bolder" ? (pw() < 600 ? 700 : 900) : v === "lighter" ? 400 : +v || 400;
    return { w: n, rule: `${w.sel} { font-weight: ${w.v} }${w.via === "font" ? " (font shorthand)" : ""}` };
  }
}
const desc = (e, w) => `${e.tagName ? e.tagName.toLowerCase() : "?"}${e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).join(".") : ""} ← ${w.sel || "?"}${w.v ? ` { ${w.v}${w.imp ? " !important" : ""} } spec ${w.sp ? w.sp.join(",") : ""}` : ""}`;

// gather style texts: shadow <style>s, page <style>s
function textsOf(root, doc) {
  return {
    shadow: [...root.querySelectorAll("style")].map((s, i) => ({ text: s.textContent, where: `shadow style ${i}` })),
    page: [...doc.querySelectorAll("style")].map((s, i) => ({ text: s.textContent, where: `page style ${i}` })),
  };
}
module.exports = { Cascade, specOf, textsOf, rulesOf };
