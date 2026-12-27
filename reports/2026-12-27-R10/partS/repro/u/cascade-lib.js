// R8 part U: a small CSS cascade resolver for jsdom pages. jsdom's getComputedStyle doesn't sort by selector specificity
// (R7 confirm/css/NOTE.md), so this collects the CSS text in scope of an element (the <style> elements of its shadow root or
// document, in tree order, plus linked style sheets read from disk), finds every declaration whose selector matches the
// element (element.matches(), which jsdom does right), sorts them the way a browser does (UA < author, !important,
// specificity, order) and walks up for inherited properties. var() is resolved the same way. It's an estimate: no layout, no
// container sizes (container queries are evaluated both ways and reported when they would change the answer).
"use strict";

// ---- CSS text → rules ----
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "");
function splitTop(s, ch) { // split on ch outside () [] and quotes
  const out = []; let depth = 0, q = null, cur = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { cur += c; if (c === "\\") { cur += s[++i] || ""; continue; } if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === "(" || c === "[") depth++; else if (c === ")" || c === "]") depth--;
    if (c === ch && depth === 0) { out.push(cur); cur = ""; continue; }
    cur += c;
  }
  out.push(cur); return out;
}
function parseDecls(body) {
  const out = [];
  for (const part of splitTop(body, ";")) {
    const i = part.indexOf(":"); if (i < 0) continue;
    const prop = part.slice(0, i).trim().toLowerCase(); let value = part.slice(i + 1).trim(); if (!prop || !value) continue;
    let important = false; if (/!\s*important\s*$/i.test(value)) { important = true; value = value.replace(/!\s*important\s*$/i, "").trim(); }
    out.push({ prop: prop.startsWith("--") ? part.slice(0, i).trim() : prop, value, important });
  }
  return out;
}
// returns [{sel, decls, conds: [{type, text}], src, pos}]
function parseCSS(text, src) {
  const s = stripComments(text), rules = [], warn = [];
  const walk = (from, to, conds) => {
    let i = from;
    while (i < to) {
      // prelude up to { or ; at depth 0
      let j = i, q = null, par = 0;
      while (j < to) { const c = s[j]; if (q) { if (c === "\\") j++; else if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (c === "(") par++; else if (c === ")") par--; else if ((c === "{" || c === ";") && par === 0) break; j++; }
      const pre = s.slice(i, j).trim();
      if (j >= to) break;
      if (s[j] === ";") { i = j + 1; continue; } // @import / @charset
      // matching }
      let k = j + 1, d = 1; q = null;
      while (k < to && d) { const c = s[k]; if (q) { if (c === "\\") k++; else if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (c === "{") d++; else if (c === "}") d--; k++; }
      const bodyFrom = j + 1, bodyTo = k - 1;
      if (pre.startsWith("@")) {
        const m = /^@([\w-]+)\s*([\s\S]*)$/.exec(pre), at = m ? m[1].toLowerCase() : "";
        if (["media", "container", "supports", "layer", "document", "scope"].includes(at)) { if (at === "layer" || at === "scope") warn.push(`@${at} in ${src}`); walk(bodyFrom, bodyTo, conds.concat([{ type: at, text: m[2].trim() }])); }
        // @keyframes, @font-face, @page: no element rules
      } else if (pre) {
        const body = s.slice(bodyFrom, bodyTo);
        if (/\{/.test(body)) warn.push(`nested rule in ${src}: ${pre.slice(0, 60)}`);
        rules.push({ sel: pre, decls: parseDecls(body.replace(/[^;{}]*\{[^{}]*\}/g, "")), conds, src, pos: i });
      }
      i = k;
    }
  };
  walk(0, s.length, []);
  return { rules, warn };
}

// ---- specificity ----
function specOf(sel) {
  let a = 0, b = 0, c = 0, i = 0; const s = sel.trim();
  const maxOf = (list) => { let best = [0, 0, 0]; for (const x of splitTop(list, ",")) { const v = specOf(x); if (cmp(v, best) > 0) best = v; } return best; };
  const readParen = () => { let d = 0, st = i; for (; i < s.length; i++) { if (s[i] === "(") d++; else if (s[i] === ")") { d--; if (!d) { i++; return s.slice(st + 1, i - 1); } } } return s.slice(st + 1); };
  while (i < s.length) {
    const ch = s[i];
    if (ch === "#") { a++; i++; while (i < s.length && /[\w-\\]/.test(s[i])) i++; }
    else if (ch === ".") { b++; i++; while (i < s.length && /[\w-\\]/.test(s[i])) i++; }
    else if (ch === "[") { b++; let d = 0; for (; i < s.length; i++) { if (s[i] === "[") d++; else if (s[i] === "]") { d--; if (!d) { i++; break; } } } }
    else if (ch === ":") {
      const el = s[i + 1] === ":"; i += el ? 2 : 1; const st = i; while (i < s.length && /[\w-]/.test(s[i])) i++;
      const name = s.slice(st, i).toLowerCase(); let arg = null; if (s[i] === "(") arg = readParen();
      if (el || ["before", "after", "first-line", "first-letter"].includes(name)) { c++; if (name === "slotted" && arg) { const v = maxOf(arg); a += v[0]; b += v[1]; c += v[2]; } }
      else if (name === "where") { /* 0 */ }
      else if (["is", "not", "has", "matches", "-webkit-any"].includes(name)) { const v = maxOf(arg || ""); a += v[0]; b += v[1]; c += v[2]; }
      else if (/^nth-(last-)?child$/.test(name) && arg && / of /.test(arg)) { b++; const v = maxOf(arg.split(/ of /)[1]); a += v[0]; b += v[1]; c += v[2]; }
      else if (name === "host" || name === "host-context") { b++; if (arg) { const v = maxOf(arg); a += v[0]; b += v[1]; c += v[2]; } }
      else b++;
    }
    else if (/[a-zA-Z]/.test(ch)) { c++; while (i < s.length && /[\w-]/.test(s[i])) i++; }
    else i++; // * combinators spaces
  }
  return [a, b, c];
}
const cmp = (x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2];

// ---- media / container conditions ----
function mediaTrue(text, env) {
  return splitTop(text, ",").some((q) => {
    q = q.trim().toLowerCase(); let not = false;
    if (q.startsWith("not ")) { not = true; q = q.slice(4); }
    q = q.replace(/^only\s+/, "");
    const parts = q.split(/\s+and\s+/); let ok = true;
    for (let p of parts) {
      p = p.trim();
      if (p === "screen" || p === "all") continue; if (p === "print") { ok = false; continue; }
      const m = /^\(\s*([\w-]+)\s*(?::\s*([^)]+))?\)$/.exec(p); if (!m) { env.unknown.add(p); ok = false; continue; }
      const f = m[1], v = (m[2] || "").trim(), px = parseFloat(v) * (/em$/.test(v) ? 16 : 1);
      const r = { "min-width": env.w >= px, "max-width": env.w <= px, "min-height": env.h >= px, "max-height": env.h <= px, "orientation": v === (env.w > env.h ? "landscape" : "portrait"), "prefers-color-scheme": v === (env.dark ? "dark" : "light"), "prefers-reduced-motion": v === "no-preference", "prefers-contrast": v === "no-preference", "forced-colors": v === "none", "hover": v === (env.touch ? "none" : "hover"), "any-hover": v === (env.touch ? "none" : "hover"), "pointer": v === (env.touch ? "coarse" : "fine"), "any-pointer": v === (env.touch ? "coarse" : "fine") }[f];
      if (r === undefined) { env.unknown.add(p); ok = false; } else if (!r) ok = false;
    }
    return not ? !ok : ok;
  });
}
const condsTrue = (conds, env, containerAll) => conds.every((c) => c.type === "media" ? mediaTrue(c.text, env) : c.type === "container" ? containerAll : true);

// ---- matching ----
function matcher(el) {
  const root = el.getRootNode(), host = root && root.host;
  return (sel) => {
    sel = sel.trim(); if (!sel) return false;
    if (/::?(before|after|placeholder|first-line|first-letter|selection|marker|backdrop|-webkit-[\w-]+|-moz-[\w-]+|part|slotted)\b/i.test(sel) && /::/.test(sel)) return false;
    if (/:(before|after)\b/.test(sel)) return false;
    if (/:host/.test(sel)) {
      const m = /^:host(?:\(([^)]*)\))?([\s\S]*)$/.exec(sel); if (!m || !host) return false;
      if (m[1] && !safe(() => host.matches(m[1]))) return false;
      const rest = m[2].trim(); if (!rest) return el === host;
      if (el === host) return false;
      if (rest.startsWith(">")) { const r2 = rest.slice(1).trim(); return el.parentNode === root && safe(() => el.matches(r2)); }
      return safe(() => el.matches(rest));
    }
    if (el === host) return false;
    return safe(() => el.matches(sel));
  };
}
const BAD = new Set();
function safe(f) { try { return f(); } catch (e) { BAD.add(String(e.message).slice(0, 120)); return false; } }

// ---- sheets in scope ----
const UA = `html { color: CanvasText; font-size: 16px; font-weight: 400; } b, strong { font-weight: bolder; } small { font-size: smaller; }
 button, input, select, textarea { color: ButtonText; font-size: 13.333px; font-weight: 400; } h1 { font-size: 2em; font-weight: bold; } h2 { font-size: 1.5em; font-weight: bold; } h3 { font-size: 1.17em; font-weight: bold; } h4 { font-weight: bold; } th { font-weight: bold; }`;
function sheetsFor(el, opts = {}) {
  const root = el.getRootNode(), docs = [];
  const add = (node, rootName) => {
    const list = [];
    for (const n of node.querySelectorAll("style, link[rel=stylesheet]")) {
      if (n.tagName === "STYLE") list.push({ text: n.textContent, src: `${rootName} <style #${list.length}>${n.closest("[id]") ? " in #" + n.closest("[id]").id : ""}` });
      else if (opts.readLink) { const t = opts.readLink(n.getAttribute("href")); if (t != null) list.push({ text: t, src: n.getAttribute("href") }); }
    }
    if (opts.extra && opts.extra[rootName]) for (const x of opts.extra[rootName]) list.push(x);
    return list;
  };
  return { root, own: add(root, root.host ? "shadow" : "document"), outer: root.host ? add(root.host.ownerDocument, "document") : null };
}

// ---- cascade ----
const INHERITED = new Set(["color", "font-size", "font-weight", "font-style", "line-height", "visibility", "font-family"]);
function makeResolver(scopes) { // scopes: {shadow: [{text, src}], document: [...]}
  const parsed = {}, cache = new Map();
  let order = 0;
  for (const [k, list] of Object.entries(scopes)) {
    parsed[k] = [];
    for (const sh of list) { const p = parseCSS(sh.text, sh.src); for (const r of p.rules) { r.order = order++; r.text = sh.text; parsed[k].push(r); } parsed.warn = (parsed.warn || []).concat(p.warn); }
  }
  const ua = parseCSS(UA, "UA").rules.map((r) => ({ ...r, ua: true, order: -1 }));
  return { parsed, declsFor(el, prop, env, containerAll) {
    const root = el.getRootNode(), inShadow = !!root.host;
    const lists = [];
    if (inShadow) lists.push(parsed.shadow || []);
    else { lists.push(parsed.document || []); if (el.shadowRoot) lists.push((parsed.shadow || []).filter((r) => /:host/.test(r.sel)).map((r) => ({ ...r, hostRule: true }))); }
    const m = el.shadowRoot && !inShadow ? matcherHost(el) : matcher(el), out = [];
    const props = prop === "font-size" || prop === "font-weight" || prop === "font-style" || prop === "font-family" || prop === "line-height" ? [prop, "font", "all"] : [prop, "all"];
    for (const r of ua.concat(...lists)) {
      if (!condsTrue(r.conds, env, containerAll)) continue;
      const ds = r.decls.filter((d) => props.includes(d.prop)); if (!ds.length) continue;
      for (const sel of splitTop(r.sel, ",")) {
        if (!m(sel)) continue;
        for (const d of ds) { const v = d.prop === prop ? d.value : d.prop === "all" ? d.value : fontPart(d.value, prop); if (v == null) continue; out.push({ value: v, important: d.important, spec: r.ua ? [-1, 0, 0] : specOf(sel), order: r.order, sel: sel.trim(), src: r.src, ua: !!r.ua, host: !!r.hostRule, conds: r.conds.map((c) => `@${c.type} ${c.text}`).join(" "), body: r.decls.map((x) => `${x.prop}: ${x.value}${x.important ? " !important" : ""}`).join("; ") }); }
      }
    }
    const st = el.getAttribute && el.getAttribute("style");
    if (st) for (const d of parseDecls(st)) if (props.includes(d.prop)) out.push({ value: d.prop === prop ? d.value : fontPart(d.value, prop), important: d.important, spec: [9, 9, 9], order: 1e9, sel: "style=\"…\"", src: "inline style" });
    // UA lowest; host rules (from the shadow tree, :host) lose to the outer document unless !important
    const rank = (x) => [x.ua ? 0 : 1, x.important ? 1 : 0, x.important ? (x.host ? 1 : 0) : (x.host ? 0 : 1)];
    out.sort((x, y) => { const a = rank(x), b = rank(y); return a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || cmp(x.spec, y.spec) || x.order - y.order; });
    return out.filter((x) => x.value != null);
  } };
}
function matcherHost(el) { const m = matcher(el.shadowRoot.firstChild || el); return (sel) => { if (/:host/.test(sel)) { const mm = /^:host(?:\(([^)]*)\))?\s*$/.exec(sel.trim()); return !!mm && (!mm[1] || safe(() => el.matches(mm[1]))); } return safe(() => el.matches(sel)); }; }
function fontPart(v, prop) {
  if (/^(inherit|initial|unset)$/.test(v.trim())) return v.trim();
  const t = v.replace(/\/[^\s]+/, "").trim().split(/\s+/);
  if (prop === "font-weight") { const w = t.find((x) => /^(bold|bolder|lighter|normal|[1-9]00)$/.test(x)); return w || "400"; }
  if (prop === "font-size") { const s = t.find((x) => /^[\d.]+(px|em|rem|%|pt)$|^(small|smaller|larger|medium|large|x-small|x-large)$/.test(x)); return s || null; }
  return null;
}

function parentOf(el) { if (el.parentElement) return el.parentElement; const r = el.getRootNode(); return r && r.host ? r.host : null; }

// the cascaded value of prop on el, with the declaration that won ({value, from, chain})
function cascaded(R, el, prop, env, containerAll) {
  const ds = R.declsFor(el, prop, env, containerAll), win = ds[ds.length - 1];
  let v = win ? win.value : null;
  if (v === "inherit" || (v === "unset" && (INHERITED.has(prop) || prop.startsWith("--"))) || (v == null && (INHERITED.has(prop) || prop.startsWith("--")))) {
    const p = parentOf(el); if (!p) return { value: prop === "color" ? "CanvasText" : null, from: win || null, inheritedFrom: null };
    const up = cascaded(R, p, prop, env, containerAll); return { ...up, from: win && win.value === "inherit" ? win : up.from, via: (up.via || 0) + 1, own: win || null };
  }
  return { value: v, from: win, el, candidates: ds };
}
function resolveVars(R, el, value, env, containerAll, depth = 0) {
  if (value == null || depth > 10) return value;
  return value.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*(?:\([^()]*\))?[^()]*))?\)/g, (_, name, fb) => {
    const c = cascaded(R, el, name, env, containerAll); const v = c.value != null ? c.value : fb != null ? fb.trim() : "(unset " + name + ")";
    return resolveVars(R, c.el || el, v, env, containerAll, depth + 1);
  });
}
function computed(R, el, prop, env, containerAll) {
  const c = cascaded(R, el, prop, env, containerAll);
  let v = c.value;
  if (prop === "color" && v) v = resolveVars(R, c.el || el, v, env, containerAll);
  if (prop === "font-size") return { value: fontPx(R, el, env, containerAll), from: c.from };
  if (prop === "font-weight") return { value: weightOf(R, el, env, containerAll), from: c.from };
  return { value: v, from: c.from };
}
function fontPx(R, el, env, ca) {
  const p = parentOf(el), parentPx = p ? fontPx(R, p, env, ca) : 16;
  const ds = R.declsFor(el, "font-size", env, ca), w = ds[ds.length - 1];
  if (!w || /^(inherit|unset)$/.test(w.value)) return parentPx;
  let v = resolveVars(R, el, w.value, env, ca).trim();
  return lenPx(v, parentPx, env);
}
function lenPx(v, parentPx, env) {
  const kw = { "xx-small": 9, "x-small": 10, small: 13, medium: 16, large: 18, "x-large": 24, "xx-large": 32 };
  if (kw[v]) return kw[v]; if (v === "smaller") return parentPx / 1.2; if (v === "larger") return parentPx * 1.2; if (v === "initial") return 16;
  let m;
  if ((m = /^(-?[\d.]+)(px|em|rem|%|pt|vw|vh)?$/.exec(v))) { const n = +m[1]; return { px: n, em: n * parentPx, rem: n * 16, "%": n * parentPx / 100, pt: n * 4 / 3, vw: n * env.w / 100, vh: n * env.h / 100 }[m[2] || "px"]; }
  if ((m = /^(calc|clamp|min|max)\((.*)\)$/.exec(v))) {
    const args = splitTop(m[2], ",").map((x) => lenPx(x.trim().replace(/^calc\((.*)\)$/, "$1"), parentPx, env));
    if (m[1] === "clamp") return Math.min(Math.max(args[0], args[1]), args[2]); if (m[1] === "min") return Math.min(...args); if (m[1] === "max") return Math.max(...args);
    const e = m[2].replace(/(-?[\d.]+)(px|em|rem|%|vw|vh)/g, (_, n, u) => String(lenPx(n + u, parentPx, env)));
    if (/^[\d.\s+\-*/()]+$/.test(e)) return Function(`return (${e})`)();
  }
  return NaN;
}
function weightOf(R, el, env, ca) {
  const p = parentOf(el), pw = p ? weightOf(R, p, env, ca) : 400;
  const ds = R.declsFor(el, "font-weight", env, ca), w = ds[ds.length - 1];
  if (!w || /^(inherit|unset)$/.test(w.value)) return pw;
  const v = w.value.trim();
  if (v === "bold") return 700; if (v === "normal" || v === "initial") return 400;
  if (v === "bolder") return pw < 350 ? 400 : pw < 550 ? 700 : 900; if (v === "lighter") return pw < 550 ? 100 : pw < 750 ? 400 : 700;
  return +v || NaN;
}

// one element's answer in one environment: color, font-size px, font-weight, and the rule each came from
function explain(R, el, env) {
  const res = {};
  for (const ca of [false, true]) {
    const k = ca ? "containersOn" : "containersOff";
    const col = computed(R, el, "color", env, ca), fs = computed(R, el, "font-size", env, ca), fw = computed(R, el, "font-weight", env, ca);
    res[k] = { color: col.value, colorFrom: col.from ? `${col.from.sel} {${col.from.value}} [${col.from.src}${col.from.conds ? " " + col.from.conds : ""}]` : "(none)", px: Math.round(fs.value * 100) / 100, sizeFrom: fs.from ? `${fs.from.sel} {${fs.from.value}} [${fs.from.src}]` : "(inherited)", weight: fw.value, weightFrom: fw.from ? `${fw.from.sel} {${fw.from.value}} [${fw.from.src}]` : "(inherited)" };
  }
  return res;
}
// where a CSS rule's text sits in the repo: file:line of the first source file (in the order given) with "selector … { … value"
function locate(REPO, files, sel, value) {
  const fs = require("fs"), path = require("path");
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  const s = sel.replace(/\s+/g, " ").trim(); if (!s) return "?";
  const res = [new RegExp(`(^|[},;\\s>])${esc(s)}\\s*(,[^{}]*)?\\{[^{}]*${value ? esc(String(value).trim()) : ""}`), new RegExp(`(^|[},;\\s>])${esc(s)}\\s*(,[^{}]*)?\\{`)];
  for (const re of value ? res : res.slice(1)) for (const f of files) {
    let t; try { t = fs.readFileSync(path.join(REPO, f), "utf8"); } catch (e) { continue; }
    const m = re.exec(t); if (m) return `${f}:${t.slice(0, m.index + m[1].length).split("\n").length}`;
  }
  return "?";
}
module.exports = { parseCSS, specOf, cmp, makeResolver, sheetsFor, explain, computed, cascaded, locate, BAD, mediaTrue };
