// E7: R11 part K's cascade plus @container rules (evaluated per element against an estimated container width, see
// widthOf) and a rough box-width estimator. Still no layout: every width is an estimate from the CSS (viewport, fixed
// positions, max-width, padding), not a measurement.
// R11 part K: a small CSS cascade for jsdom (jsdom's getComputedStyle ignores specificity). Reads every <style> in a root
// (and Corkbark's styles.css link) plus the shared kit's css LAST (as Chromium's adoptedStyleSheets are), sorts matching
// declarations by !important, specificity and order, inherits through shadow hosts, resolves var() / calc() / min() /
// max() / em / rem, and answers the used value of a property. Viewport for @media: 412×915 (or opts).
const fs = require("fs"), path = require("path");

function stripComments(t) { return t.replace(/\/\*[\s\S]*?\*\//g, ""); }
function splitTop(s, ch) { const out = []; let d = 0, q = null, cur = ""; for (const c of s) { if (q) { cur += c; if (c === q) q = null; continue; } if (c === '"' || c === "'") { q = c; cur += c; continue; } if (c === "(" || c === "[") d++; if (c === ")" || c === "]") d--; if (c === ch && d === 0) { out.push(cur); cur = ""; } else cur += c; } out.push(cur); return out; }
// parse → [{ sel, decls: [{ p, v, imp }], media }]
const PMEMO = new Map();
function parse(text, media = []) {
  if (!media.length) { const k = text; if (PMEMO.has(k)) return PMEMO.get(k); const r = parse0(text, media); PMEMO.set(k, r); return r; }
  return parse0(text, media);
}
function parse0(text, media) {
  const t = stripComments(text); const out = []; let i = 0;
  const block = (start) => { let d = 0; for (let j = start; j < t.length; j++) { if (t[j] === "{") d++; else if (t[j] === "}") { d--; if (d === 0) return j; } } return t.length; };
  while (i < t.length) {
    const ob = t.indexOf("{", i); if (ob < 0) break;
    const head = t.slice(i, ob).trim(); const cb = block(ob); const body = t.slice(ob + 1, cb);
    if (head.startsWith("@media")) out.push(...parse0(body, [...media, head.slice(6).trim()]));
    else if (head.startsWith("@container")) { const cond = head.slice(10).trim().replace(/^[a-zA-Z][\w-]*\s+(?=\()/, ""); out.push(...parse0(body, media).map((r) => ({ ...r, cq: [...(r.cq || []), cond] }))); }
    else if (head.startsWith("@supports")) out.push(...parse0(body, media));
    else if (head.startsWith("@")) { /* keyframes, font-face: skip */ }
    else if (head) {
      const decls = splitTop(body, ";").map((d) => { const k = d.indexOf(":"); if (k < 0) return null; let p = d.slice(0, k).trim(), v = d.slice(k + 1).trim(); const imp = /!\s*important\s*$/i.test(v); if (imp) v = v.replace(/!\s*important\s*$/i, "").trim(); return p ? { p: p.startsWith("--") ? p : p.toLowerCase(), v, imp } : null; }).filter(Boolean);
      out.push({ sel: head, decls, media });
    }
    i = cb + 1;
  }
  return out;
}
function mediaOk(conds, vp) {
  return conds.every((c) => splitTop(c, ",").some((one) => {
    one = one.trim(); if (/^not\b/.test(one)) return !mediaOk([one.replace(/^not\s+/, "")], vp);
    const parts = one.split(/\s+and\s+/i);
    return parts.every((p) => { p = p.trim().replace(/^only\s+/, "");
      if (/^(screen|all)$/i.test(p)) return true; if (/^print$/i.test(p)) return false;
      let m = /\((min|max)-(width|height)\s*:\s*([\d.]+)px\)/.exec(p); if (m) { const v = m[2] === "width" ? vp.w : vp.h; return m[1] === "min" ? v >= +m[3] : v <= +m[3]; }
      m = /\(orientation\s*:\s*(\w+)\)/.exec(p); if (m) return (vp.w > vp.h ? "landscape" : "portrait") === m[1];
      m = /\(prefers-color-scheme\s*:\s*(\w+)\)/.exec(p); if (m) return m[1] === (vp.scheme || "dark");
      m = /\(prefers-reduced-motion\s*:\s*(\w+)\)/.exec(p); if (m) return m[1] === (vp.motion || "no-preference");
      if (/\((hover|pointer|any-hover|any-pointer)/.test(p)) return /none|coarse/.test(p);
      if (/\((min|max)-aspect-ratio/.test(p)) return false;
      if (/display-mode/.test(p)) return false;
      return false; }); }));
}
// specificity [a, b, c]
const SMEMO = new Map();
function spec(sel) { if (SMEMO.has(sel)) return SMEMO.get(sel); const r = spec0(sel); SMEMO.set(sel, r); return r; }
function spec0(sel) {
  let a = 0, b = 0, c = 0; let s = sel;
  const fn = (name, inner) => { const best = splitTop(inner, ",").map((x) => spec(x.trim())).reduce((m, x) => (cmp(x, m) > 0 ? x : m), [0, 0, 0]); return best; };
  s = s.replace(/:(not|is|has|matches)\(((?:[^()]|\([^()]*\))*)\)/g, (m, n, inner) => { const x = fn(n, inner); a += x[0]; b += x[1]; c += x[2]; return " "; });
  s = s.replace(/:where\(((?:[^()]|\([^()]*\))*)\)/g, " ");
  s = s.replace(/:host\(((?:[^()]|\([^()]*\))*)\)/g, (m, inner) => { const x = spec(inner); a += x[0]; b += x[1] + 1; c += x[2]; return " "; });
  s = s.replace(/\[[^\]]*\]/g, () => { b++; return " "; });
  s = s.replace(/#[\w-]+/g, () => { a++; return " "; });
  s = s.replace(/::?(before|after|first-line|first-letter|placeholder|selection|marker|backdrop|-webkit-[\w-]+|-moz-[\w-]+)(\([^)]*\))?/g, () => { c++; return " "; });
  s = s.replace(/\.[\w-]+/g, () => { b++; return " "; });
  s = s.replace(/:[\w-]+(\([^)]*\))?/g, () => { b++; return " "; });
  s = s.replace(/(^|[\s>+~])([a-zA-Z][\w-]*)/g, (m, pre) => { c++; return pre; });
  return [a, b, c];
}
function cmp(x, y) { for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; }
const DYN = /:(hover|focus|focus-visible|focus-within|active|visited|target|checked|disabled|enabled|placeholder-shown|invalid|valid|empty|indeterminate|autofill|-webkit-autofill|user-invalid|open)\b/;
const PSEUDO_EL = /::?(before|after|placeholder|selection|marker|backdrop|first-line|first-letter|-webkit-[\w-]+|-moz-[\w-]+)/;
const INHERIT = new Set(["color", "font-family", "font-size", "font-weight", "font-style", "line-height", "white-space", "visibility", "text-align", "letter-spacing", "overflow-wrap", "word-break", "text-transform", "direction", "font-variant-numeric"]);

class Cascade {
  constructor(w, kitCss, { vp = { w: 412, h: 915 }, extraDoc = [], zoom = 1 } = {}) {
    this.w = w; this.vp = vp; this.kit = parse(kitCss); this.memo = new Map(); this.sheetsMemo = new Map(); this.extraDoc = extraDoc; this.zoom = zoom; this.unsupported = new Set();
  }
  sheets(root) {
    if (this.sheetsMemo.has(root)) return this.sheetsMemo.get(root);
    const rules = [];
    const styles = [...root.querySelectorAll("style, link[rel=stylesheet]")];
    // the kit's own fallback <style data-appkit> is skipped: the kit is always added last, as adoptedStyleSheets are
    const UA = "[hidden]{display:none} template,script,style,head,title,meta,link{display:none} dialog:not([open]){display:none} button,input,select,textarea{font-size:13.333px;font-family:system-ui} button{padding:1px 6px} input,select,textarea{padding:1px 2px} summary{display:list-item} details:not([open]) > :not(summary){display:none}";
    rules.push(...parse(UA).map((r) => ({ ...r, ua: true })));
    if (root === this.w.document) for (const t of this.extraDoc) rules.push(...parse(t));
    for (const s of styles) { if (s.hasAttribute("data-appkit")) continue; if (s.tagName === "LINK") { if (s._cssText) rules.push(...parse(s._cssText)); continue; } rules.push(...parse(s.textContent)); }
    rules.push(...this.kit.map((r) => ({ ...r, kit: true })));
    const flat = []; let order = 0;
    for (const r of rules) { if (r.media.length && !mediaOk(r.media, this.vp)) continue; for (const one of splitTop(r.sel, ",")) { const sel = one.trim(); if (!sel) continue; flat.push({ sel, sp: r.ua ? [-1, 0, 0] : spec(sel), decls: r.decls, order: order++, kit: !!r.kit, cq: r.cq, media: r.media }); } }
    // index by the rightmost compound's id / first class / tag (as browsers do), so an element only tries rules that can match
    const idx = new Map(); const put = (k, r) => { if (!idx.has(k)) idx.set(k, []); idx.get(k).push(r); };
    for (const r of flat) {
      let last = r.sel; let d = 0, cut = 0; for (let i = 0; i < last.length; i++) { const c = last[i]; if (c === "(" || c === "[") d++; else if (c === ")" || c === "]") d--; else if (d === 0 && (c === " " || c === ">" || c === "+" || c === "~")) cut = i + 1; }
      last = last.slice(cut).replace(/:(not|is|where|has|host|matches)\((?:[^()]|\([^()]*\))*\)/g, "").replace(/\[[^\]]*\]/g, "");
      let m;
      if ((m = /#([\w-]+)/.exec(last))) put("#" + m[1], r); else if ((m = /\.([\w-]+)/.exec(last))) put("." + m[1], r); else if ((m = /^([a-zA-Z][\w-]*)/.exec(last))) put(m[1].toLowerCase(), r); else put("*", r);
    }
    flat.idx = idx;
    this.sheetsMemo.set(root, flat); return flat;
  }
  match(el, sel, root) {
    if (DYN.test(sel) || PSEUDO_EL.test(sel)) return false;
    let s = sel;
    if (/:host/.test(s)) { if (root === this.w.document) return false; const host = root.host; const m = /^:host(?:\(((?:[^()]|\([^()]*\))*)\))?\s*(.*)$/.exec(s); if (!m) return false; if (m[1] && !host.matches(m[1])) return false; if (!m[2]) return false; s = m[2].replace(/^>\s*/, ":scope > "); try { return el.matches(s) && root.contains(el); } catch (e) { this.unsupported.add(sel); return false; } }
    try { return el.matches(s); } catch (e) { this.unsupported.add(sel); return false; }
  }
  // the winning declarations on el: { prop: { v, sel, kit, imp } }
  cascaded(el) {
    if (this.memo.has(el)) return this.memo.get(el).casc;
    const root = el.getRootNode(); const flat = this.sheets(root); const hits = [];
    const cand = [...(flat.idx.get("*") || []), ...(el.id ? flat.idx.get("#" + el.id) || [] : []), ...(flat.idx.get(el.tagName.toLowerCase()) || []), ...[...(el.classList || [])].flatMap((c) => flat.idx.get("." + c) || [])];
    const seenR = new Set();
    for (const r of cand) { if (seenR.has(r)) continue; seenR.add(r); if (this.match(el, r.sel, root) && (!r.cq || this.cqOk(el, r.cq))) for (const d of r.decls) hits.push({ ...d, sp: r.sp, order: r.order, sel: (r.media && r.media.length ? "@media " + r.media.join(" & ") + " " : "") + (r.cq ? "@container " + r.cq.join(" & ") + " " : "") + r.sel, kit: r.kit }); }
    // a shadow host also gets its own shadow root's :host rules (below every outer rule, as the shadow cascade puts them)
    if (el.shadowRoot) { for (const r of this.sheets(el.shadowRoot)) { const m = /^:host(?:\(((?:[^()]|\([^()]*\))*)\))?$/.exec(r.sel); if (!m) continue; if (m[1]) { try { if (!el.matches(m[1])) continue; } catch (e) { continue; } } for (const d of r.decls) hits.push({ ...d, sp: [-2, r.sp[1], r.sp[2]], order: r.order, sel: r.sel, kit: r.kit }); } }
    const st = el.getAttribute && el.getAttribute("style");
    if (st) for (const d of splitTop(st, ";")) { const k = d.indexOf(":"); if (k < 0) continue; let v = d.slice(k + 1).trim(); const imp = /!\s*important/i.test(v); v = v.replace(/!\s*important/i, "").trim(); hits.push({ p: d.slice(0, k).trim().toLowerCase(), v, imp, sp: [9, 0, 0], order: 1e9, sel: "style=", kit: false }); }
    const out = {};
    const expand = (h) => { const p = h.p, v = h.v; const r = [[p, v]];
      if (p === "padding" || p === "margin") { const x = splitTop(v, " ").filter(Boolean); const [t, rt = t, bt = t, l = rt] = x; r.push([p + "-top", t], [p + "-right", rt], [p + "-bottom", bt], [p + "-left", l]); }
      if (p === "inset") { const x = splitTop(v, " ").filter(Boolean); const [t, rt = t, bt = t, l = rt] = x; r.push(["top", t], ["right", rt], ["bottom", bt], ["left", l]); }
      if (p === "overflow") { const x = v.split(/\s+/); r.push(["overflow-x", x[0]], ["overflow-y", x[1] || x[0]]); }
      if (p === "font") r.push(...fontParts(v));
      if (p === "background") r.push(["background-color", v]);
      if (p === "border-radius") r.push(["border-top-left-radius", splitTop(v, " ")[0]]);
      if (p === "flex-flow") r.push(["flex-wrap", /wrap/.test(v) ? (/(nowrap)/.test(v) ? "nowrap" : "wrap") : "nowrap"]);
      return r; };
    hits.sort((x, y) => (x.imp !== y.imp ? (x.imp ? 1 : -1) : cmp(x.sp, y.sp) || x.order - y.order));
    for (const h of hits) for (const [p, v] of expand(h)) out[p] = { v, sel: h.sel, kit: h.kit, imp: h.imp };
    this.memo.set(el, { casc: out }); return out;
  }
  parentOf(el) { if (el.parentElement) return el.parentElement; const r = el.getRootNode(); return r && r.host ? r.host : null; }
  // the specified value (after inheritance), var() resolved, as a string
  value(el, prop) {
    const c = this.cascaded(el)[prop];
    let v = c ? c.v : undefined;
    if (v === "inherit" || ((v === undefined || v === "unset") && (INHERIT.has(prop) || prop.startsWith("--")))) { const p = this.parentOf(el); return p ? this.value(p, prop) : (prop.startsWith("--") ? this.rootVar(prop) : undefined); }
    if (v === undefined) return undefined;
    return this.subst(el, v);
  }
  rootVar(prop) { return undefined; }
  subst(el, v, depth = 0) {
    if (depth > 20 || !/var\(/.test(v)) return v;
    return this.subst(el, v.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*((?:[^()]|\((?:[^()]|\([^()]*\))*\))*))?\)/g, (m, name, fb) => { const r = this.value(el, name); return r !== undefined && r !== "" ? r : (fb !== undefined ? fb.trim() : "__UNSET__"); }), depth + 1);
  }
  fontSize(el) {
    const p = this.parentOf(el); const pf = p ? this.fontSize(p) : 16 * this.zoom;
    const c = this.cascaded(el)["font-size"]; if (!c) return pf;
    const v = this.subst(el, c.v); if (v === "inherit") return pf;
    const n = this.len(v, { em: pf, pct: pf, el, font: true });
    return n == null ? pf : n;
  }
  // a length in px (lengths in font sizes are multiplied by the text zoom, as Android's WebView text zoom / text-size-adjust)
  len(v, { em, pct, el, font = false } = {}) {
    if (v == null) return null; v = String(v).trim(); if (v.includes("__UNSET__")) return null;
    const z = font ? 1 : 1;
    const ev = (s) => {
      s = s.trim();
      let m;
      if ((m = /^(calc|min|max|clamp)\(([\s\S]*)\)$/.exec(s)) && balanced(m[2])) { const args = splitTop(m[2], ",").map((a) => ev(a)); if (args.some((a) => a == null)) return null; if (m[1] === "calc") return args[0]; if (m[1] === "min") return Math.min(...args); if (m[1] === "max") return Math.max(...args); return Math.min(Math.max(args[1], args[0]), args[2]); }
      if (/^\(.*\)$/.test(s) && balanced(s.slice(1, -1))) return ev(s.slice(1, -1));
      // + - at top level (with spaces), then * /
      const tokens = splitOps(s);
      if (tokens) {
        // * and / first, then + and -
        const terms = [[tokens[0]]]; const ops = [];
        for (let i = 1; i < tokens.length; i += 2) { if (tokens[i] === "*" || tokens[i] === "/") terms[terms.length - 1].push(tokens[i], tokens[i + 1]); else { ops.push(tokens[i]); terms.push([tokens[i + 1]]); } }
        const termV = (t) => { let a = ev(t[0]); for (let i = 1; i < t.length; i += 2) { const n = ev(t[i + 1]); if (a == null || n == null) return null; a = t[i] === "*" ? a * n : a / n; } return a; };
        let acc = termV(terms[0]); for (let i = 0; i < ops.length; i++) { const n = termV(terms[i + 1]); if (acc == null || n == null) return null; acc = ops[i] === "+" ? acc + n : acc - n; } return acc;
      }
      if ((m = /^(-?[\d.]+)(px)?$/.exec(s))) return +m[1];
      if ((m = /^(-?[\d.]+)(em)$/.exec(s))) return +m[1] * (em != null ? em : 16);
      if ((m = /^(-?[\d.]+)rem$/.exec(s))) return +m[1] * 16 * this.zoom;
      if ((m = /^(-?[\d.]+)%$/.exec(s))) return pct != null ? +m[1] / 100 * pct : null;
      if ((m = /^(-?[\d.]+)(d|s|l)?vh$/.exec(s))) return +m[1] / 100 * this.vp.h;
      if ((m = /^(-?[\d.]+)(d|s|l)?vw$/.exec(s))) return +m[1] / 100 * this.vp.w;
      if ((m = /^env\(\s*safe-area-inset-\w+\s*(?:,\s*(.*))?\)$/.exec(s))) return m[1] ? ev(m[1]) : 0;
      if (s === "auto" || s === "none" || s === "normal" || s === "fit-content" || s === "max-content" || s === "min-content") return null;
      return null;
    };
    const r = ev(v); return r == null || !isFinite(r) ? null : r * z;
  }
  px(el, prop) {
    const v = this.value(el, prop); if (v == null) return null;
    const fs = this.fontSize(el);
    const p = this.parentOf(el);
    const pct = /width|left|right|padding|margin/.test(prop) ? this.vp.w : /height|top|bottom/.test(prop) ? null : null;
    return this.len(v, { em: fs, pct, el });
  }
  lineHeight(el) {
    const v = this.value(el, "line-height"); const fs = this.fontSize(el);
    if (v == null || v === "normal") return fs * 1.2;
    if (/^[\d.]+$/.test(v)) return +v * fs;
    const n = this.len(v, { em: fs, pct: fs, el }); return n == null ? fs * 1.2 : n;
  }
  display(el) { const v = this.value(el, "display"); return v || (["DIV", "P", "SECTION", "MAIN", "HEADER", "FOOTER", "NAV", "UL", "OL", "LI", "H1", "H2", "H3", "H4", "FORM", "DETAILS", "ASIDE", "ARTICLE", "DIALOG", "FIELDSET", "TABLE"].includes(el.tagName) ? "block" : "inline"); }
  shown(el) {
    for (let e = el; e; e = this.parentOf(e)) { if (e.nodeType !== 1) continue; if (e.hasAttribute("hidden") && !this.cascaded(e)["display"]) return false; const d = this.value(e, "display"); if (d === "none") return false; if (e === el && this.value(e, "visibility") === "hidden") return false;
      if (e.tagName === "DETAILS" && e !== el && !e.open) { /* inside a closed details only the summary shows */ const sum = [...e.children].find((c) => c.tagName === "SUMMARY"); let x = el; while (x && this.parentOf(x) !== e) x = this.parentOf(x); if (x !== sum) return false; }
      if (e.tagName === "DIALOG" && !e.open) return false; }
    return true;
  }
  // @container: the nearest ancestor (through shadow hosts) with container-type, its content width estimated by widthOf
  cqOk(el, conds) {
    let c = this.parentOf(el); while (c && !/inline-size|size/.test(this.value(c, "container-type") || "")) c = this.parentOf(c);
    if (!c) return false;
    const cw = this.contentWidth(c); if (cw == null) return false; const fs = this.fontSize(c); this.cqSeen = (this.cqSeen || 0) + 1;
    return conds.every((cond) => splitTop(cond, ",").some((one) => one.split(/\s+and\s+/i).every((p) => {
      const m = /\((min|max)-width\s*:\s*(.+)\)\s*$/.exec(p.trim()); if (!m) return false;
      const lim = this.len(m[2].replace(/([\d.]+)ch/g, (x, n) => `${n * fs * 0.5}px`), { em: fs, el: c }); if (lim == null) return false;
      return m[1] === "min" ? cw >= lim : cw <= lim; })));
  }
  // a rough border-box width (px) of el: fixed / absolute boxes from left/right/width against the viewport, others from the
  // parent's content width, then width / max-width / min-width. Grid and flex items get their parent's whole content width
  // (an upper bound) unless the parent is a grid with N equal columns (repeat(N, ...) / "1fr 1fr").
  widthOf(el) {
    if (!this.wmemo) this.wmemo = new Map(); if (this.wmemo.has(el)) return this.wmemo.get(el);
    let w;
    const pos = this.value(el, "position"); const p = this.parentOf(el);
    const fs = this.fontSize(el); const L = (v, base) => this.len(v, { em: fs, pct: base, el });
    if (pos === "fixed" || (pos === "absolute" && false)) {
      const base = this.vp.w; const l = L(this.value(el, "left"), base), r = L(this.value(el, "right"), base), ww = L(this.value(el, "width"), base);
      w = ww != null ? ww : (l != null && r != null ? base - l - r : base);
    } else if (!p) w = this.vp.w;
    else {
      const pw = this.contentWidth(p); w = pw;
      const d = this.display(p) || "", gtc = this.value(p, "grid-template-columns") || "";
      if (/grid/.test(d) && gtc && gtc !== "none") { const n = (/repeat\(\s*(\d+)/.exec(gtc) || [])[1] || (gtc.split(/\s+/).filter((x) => /fr$|minmax/.test(x)).length || 1); const gap = L((this.value(p, "column-gap") || this.value(p, "gap") || "0").split(/\s+/).pop(), pw) || 0; if (+n > 1) w = (pw - gap * (n - 1)) / n; }
      const ml = L(this.value(el, "margin-left"), pw) || 0, mr = L(this.value(el, "margin-right"), pw) || 0; if (w != null) w -= Math.max(0, ml) + Math.max(0, mr);
      const ww = this.value(el, "width"); const wv = ww && !/auto|max-content|fit-content|min-content/.test(ww) ? L(ww, pw) : null; if (wv != null) w = wv;
    }
    const mx = L(this.value(el, "max-width"), w), mn = L(this.value(el, "min-width"), w);
    if (mx != null && w != null) w = Math.min(w, mx); if (mn != null && w != null) w = Math.max(w, mn);
    this.wmemo.set(el, w); return w;
  }
  contentWidth(el) { const w = this.widthOf(el); if (w == null) return null; const fs = this.fontSize(el); const pl = this.len(this.value(el, "padding-left"), { em: fs, pct: w, el }) || 0, pr = this.len(this.value(el, "padding-right"), { em: fs, pct: w, el }) || 0; return Math.max(0, w - pl - pr); }
  fontFamily(el) { return this.value(el, "font-family") || "(UA default)"; }
}
function balanced(s) { let d = 0; for (const c of s) { if (c === "(") d++; if (c === ")") { d--; if (d < 0) return false; } } return d === 0; }
function splitOps(s) { const out = []; let d = 0, cur = ""; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === "(") d++; if (c === ")") d--; if (d === 0 && (c === "+" || c === "-" || c === "*" || c === "/") && ((c === "*" || c === "/") || (s[i - 1] === " " && s[i + 1] === " "))) { out.push(cur, c); cur = ""; continue; } cur += c; } out.push(cur); return out.length > 1 ? out.map((x) => x.trim()) : null; }
function fontParts(v) {
  // font: [style] [variant] [weight] size[/line-height] family
  if (v.trim() === "inherit") return [["font-size", "inherit"], ["font-family", "inherit"], ["font-weight", "inherit"], ["line-height", "inherit"]];
  const out = []; const parts = splitTop(v, " ").filter(Boolean);
  let i = 0; for (; i < parts.length; i++) { const p = parts[i]; if (/^(normal|italic|oblique|small-caps|bold|bolder|lighter|\d{3}|var\(--k-display-weight[^)]*\))$/.test(p) || /^var\(.*weight/.test(p)) { if (/^\d{3}$|bold|var\(/.test(p)) out.push(["font-weight", p]); continue; } break; }
  if (i < parts.length) { const sz = parts[i]; const [s, lh] = splitTop(sz, "/"); out.push(["font-size", s]); if (lh) out.push(["line-height", lh]); else out.push(["line-height", "normal"]); out.push(["font-family", parts.slice(i + 1).join(" ")]); }
  if (v === "inherit") return [["font-size", "inherit"], ["font-family", "inherit"], ["font-weight", "inherit"], ["line-height", "inherit"]];
  return out;
}
module.exports = { Cascade, parse, spec, splitTop, mediaOk };
