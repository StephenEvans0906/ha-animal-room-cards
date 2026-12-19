// Z8 contrast from the CSS itself: a small cascade over the real rendered DOM (jsdom has no layout or computed colours).
// For every visible text node: its colour (var() resolved, inherited, opacity applied) against the colours that can sit
// behind it (every gradient stop and glow of every ancestor, blended; the darkest and lightest are kept), WCAG 2.x ratio.
// Three themes: the Android app (its own colours; system light/dark changes nothing: color-scheme dark), and the dashboard
// card on Home Assistant's default dark and default light themes. Screens: main, tank popup (Log Something + graph),
// Edit Tank, Money, Add A Tank, and the app's Backup & Phone Data page.
// Run: REPO=<checkout> node contrast-z8.js   (needs out/walk1-state.json)  Output: out/contrast-z8.txt
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { JSDOM } = require(path.join(L.REPO, "node_modules/jsdom"));
const { tick } = L;
const NAMED = { white: [255, 255, 255, 1], black: [0, 0, 0, 1], transparent: [0, 0, 0, 0], red: [255, 0, 0, 1] };
function parseColor(s) {
  if (!s) return null; s = s.trim().toLowerCase();
  if (NAMED[s]) return NAMED[s].slice();
  let m = s.match(/^#([0-9a-f]{3,8})$/); if (m) { let x = m[1]; if (x.length <= 4) x = [...x].map((c) => c + c).join(""); const n = (i) => parseInt(x.slice(i, i + 2), 16); return [n(0), n(2), n(4), x.length === 8 ? n(6) / 255 : 1]; }
  m = s.match(/^rgba?\(([^)]+)\)$/); if (m) { const p = m[1].split(/[ ,/]+/).filter(Boolean).map((v) => (v.endsWith("%") ? parseFloat(v) / 100 : parseFloat(v))); return [p[0], p[1], p[2], p[3] == null ? 1 : p[3]]; }
  return null;
}
const colorsIn = (s) => (s.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|\b(white|black|transparent)\b/gi) || []).map(parseColor).filter(Boolean);
const blend = (fg, bg) => { const a = fg[3]; return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1]; };
const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const hex = (c) => "#" + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
function spec(sel) {
  const s = sel.replace(/::?[a-z-]+\([^)]*\)/g, (m) => (m.startsWith(":not") || m.startsWith(":is") ? m.slice(m.indexOf("(") + 1, -1) : " .x")).replace(/::[a-z-]+/g, "");
  const a = (s.match(/#[\w-]+/g) || []).length, b = (s.match(/\.[\w-]+|\[[^\]]+\]|:[\w-]+/g) || []).length, c = (s.replace(/#[\w-]+|\.[\w-]+|\[[^\]]+\]|:[\w-]+/g, " ").match(/\b[a-z][\w-]*\b/gi) || []).length;
  return a * 1e4 + b * 1e2 + c;
}
// a small CSS reader (jsdom gives no .sheet inside a shadow root, and its parser drops multi-layer gradient backgrounds):
// flattens @media / @container blocks, keeps every declaration as written
function parseCss(text) {
  text = text.replace(/\/\*[\s\S]*?\*\//g, "");
  const out = []; let i = 0;
  const read = (depthEnd) => {
    while (i < text.length) {
      const o = text.indexOf("{", i), c = text.indexOf("}", i);
      if (c !== -1 && (o === -1 || c < o)) { i = c + 1; return; }
      if (o === -1) { i = text.length; return; }
      const head = text.slice(i, o).trim(); i = o + 1;
      if (head.startsWith("@")) { if (/^@(media|container|supports|layer)/.test(head)) read(); else { let d = 1; while (i < text.length && d) { if (text[i] === "{") d++; else if (text[i] === "}") d--; i++; } } continue; }
      const e = text.indexOf("}", i); const body = text.slice(i, e); i = e + 1;
      const decl = {}; body.split(/;(?![^(]*\))/).forEach((part) => { const k = part.indexOf(":"); if (k > 0) { const prop = part.slice(0, k).trim(); let v = part.slice(k + 1).trim(); const imp = /!important$/.test(v); v = v.replace(/\s*!important$/, ""); if (prop) decl[prop] = { v, imp }; } });
      out.push({ selectorText: head, decl });
    }
  };
  read(); return out;
}
function collectRules(texts) {
  const out = []; let order = 0;
  for (const t of texts) for (const r of parseCss(t)) for (const raw of r.selectorText.split(/,(?![^(]*\))/)) { const sel = raw.trim(); if (!sel || /::|:hover|:active|:focus|:visited/.test(sel)) continue; out.push({ sel, spec: spec(sel), order: order++, decl: r.decl }); }
  return out;
}
function decls(el, rules, host) {
  const mine = [];
  for (const r of rules) {
    let ok = false;
    try {
      if (/^:host\b/.test(r.sel)) { const rest = r.sel.replace(/^:host(\([^)]*\))?/, "").trim(); ok = rest ? false : el === host; }
      else ok = el !== host && el.matches(r.sel);
    } catch (e) { ok = false; }
    if (ok) mine.push(r);
  }
  mine.sort((a, b) => a.spec - b.spec || a.order - b.order);
  const d = {};
  for (const r of mine) for (const [p, x] of Object.entries(r.decl)) { if (!d[p] || x.imp || !d[p].imp) d[p] = { v: x.v, imp: x.imp }; }
  const inl = el.getAttribute && el.getAttribute("style"); if (inl) for (const part of inl.split(";")) { const i = part.indexOf(":"); if (i > 0) { const p = part.slice(0, i).trim(), v = part.slice(i + 1).trim(); if (!d[p] || !d[p].imp) d[p] = { v, imp: false }; } }
  const o = {}; for (const [k, x] of Object.entries(d)) o[k] = x.v; return o;
}
function resolveVar(v, vars, depth = 0) {
  if (!v || depth > 8) return v;
  return v.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*((?:[^()]|\([^()]*\))*))?\)/g, (m, n, fb) => (vars[n] != null ? resolveVar(vars[n], vars, depth + 1) : fb != null ? resolveVar(fb, vars, depth + 1) : "__unset__"));
}
// returns [{text, color, bgs:[...], size, bold, where}] for each visible text node
function scan(rootEl, rulesFor, baseVars, label) {
  const res = [];
  const visit = (el, ctx) => {
    if (el.nodeType !== 1) return;
    if (el.hidden || el.classList.contains("hidden") || /^(STYLE|SCRIPT|TEMPLATE|OPTION)$/.test(el.tagName)) return;
    const { rules, host } = rulesFor(el);
    const d = decls(el, rules, host);
    if (d.display === "none" || /display\s*:\s*none/.test(d.display || "")) return;
    const vars = { ...ctx.vars }; for (const [k, v] of Object.entries(d)) if (k.startsWith("--")) vars[k] = v;
    for (const [k, v] of Object.entries(vars)) vars[k] = v; // keep raw; resolved lazily
    let color = ctx.color; const cv = d.color && resolveVar(d.color, vars);
    if (cv && !/__unset__|inherit|currentcolor/i.test(cv)) { const c = parseColor(cv); if (c) color = c; }
    let opacity = ctx.opacity; if (d.opacity) opacity *= parseFloat(resolveVar(d.opacity, vars)) || 1;
    let size = ctx.size; const fs_ = d["font-size"] && resolveVar(d["font-size"], vars); if (fs_) { const m = fs_.match(/([\d.]+)(px|em|rem|%)?/); if (m) size = m[2] === "px" ? +m[1] : m[2] === "%" ? ctx.size * m[1] / 100 : m[2] === "rem" ? 16 * m[1] : ctx.size * m[1]; }
    else if (d.font) { const m = resolveVar(d.font, vars).match(/([\d.]+)(px|em)/); if (m) size = m[2] === "px" ? +m[1] : ctx.size * m[1]; }
    let bold = ctx.bold; const fw = d["font-weight"]; if (fw) bold = /bold|[6-9]00/.test(fw); if (/^(B|STRONG|H1|H2|H3|TH)$/.test(el.tagName) && !fw) bold = true;
    // backgrounds: the possible colours behind this element (darkest and lightest kept)
    let bgs = ctx.bgs;
    const bgv = [d.background, d["background-color"], d["background-image"]].filter(Boolean).map((x) => resolveVar(x, vars)).join(" ");
    let gradientText = false;
    if (bgv && !/__unset__/.test(bgv) || (bgv && /__unset__/.test(bgv) && colorsIn(bgv.replace(/__unset__/g, "")).length)) {
      if (/background-clip\s*:\s*text/.test(JSON.stringify(d)) || (d["-webkit-background-clip"] || d["background-clip"] || "") === "text") gradientText = true;
      // layers, top first (CSS order): paint from the bottom layer up, each over what is under it
      const layers = bgv.split(/,(?![^(]*\))(?![^(]*\([^(]*\))/).map((x) => x.trim()).filter(Boolean);
      const split = []; let depth = 0, cur = "";
      for (const ch of bgv) { if (ch === "(") depth++; if (ch === ")") depth--; if (ch === "," && depth === 0) { split.push(cur); cur = ""; } else cur += ch; } split.push(cur);
      const ls = split.map((x) => colorsIn(x)).filter((x) => x.length);
      if (ls.length && !gradientText) {
        let cand = bgs.slice();
        for (const layer of ls.reverse()) { const next = []; for (const p of cand) for (const c of layer) next.push(blend(c, p)); next.sort((a, b) => lum(a) - lum(b)); cand = [next[0], next[next.length - 1]]; }
        bgs = cand;
      }
    }
    if (el.tagName === "INPUT" || el.tagName === "SELECT" || el.tagName === "TEXTAREA") {
      const t = el.tagName === "SELECT" ? (el.selectedOptions[0] || {}).textContent : el.value || el.placeholder;
      if (t) res.push({ text: t.slice(0, 40), color: color, bgs, size, bold, where: `${label} ${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}`, opacity, cls: el.className });
    }
    for (const c of el.childNodes) {
      if (c.nodeType === 3) { const t = c.textContent.replace(/\s+/g, " ").trim(); if (t && /[\p{L}\p{N}]/u.test(t)) res.push({ text: t.slice(0, 50), color: gradientText ? colorsIn(bgv).slice(-1)[0] || color : color, bgs: ctx.bgs && gradientText ? ctx.bgs : bgs, size, bold, where: `${label} ${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}.${String(el.className || "").split(" ").filter(Boolean).join(".")}`, opacity, cls: el.className }); }
      else if (c.nodeType === 1) visit(c, { vars, color, bgs, size, bold, opacity });
    }
    if (el.shadowRoot) for (const c of el.shadowRoot.children) visit(c, { vars, color, bgs, size, bold, opacity });
  };
  visit(rootEl, { vars: baseVars.vars, color: baseVars.color, bgs: [baseVars.bg, baseVars.bg], size: 16, bold: false, opacity: 1 });
  return res;
}
function judge(items) {
  const rows = new Map();
  for (const it of items) {
    if (!it.color) continue;
    const fg0 = [...it.color]; fg0[3] = (fg0[3] == null ? 1 : fg0[3]) * it.opacity;
    let worst = Infinity, wb = null;
    for (const b of it.bgs) { const r = ratio(blend(fg0, b), b); if (r < worst) { worst = r; wb = b; } }
    const large = it.size >= 24 || (it.size >= 18.66 && it.bold);
    const need = large ? 3 : 4.5;
    const key = `${hex(blend(fg0, wb))}|${hex(wb)}|${it.where.replace(/#[\w-]+|\[.*?\]/g, "")}`;
    const r = rows.get(key) || { ratio: worst, need, fg: hex(blend(fg0, wb)), bg: hex(wb), where: it.where, n: 0, ex: [] };
    r.n++; if (r.ex.length < 3 && !r.ex.includes(it.text)) r.ex.push(it.text); rows.set(key, r);
  }
  return [...rows.values()].sort((a, b) => a.ratio - b.ratio);
}
const HA = {
  dark: { "--primary-text-color": "#e1e1e1", "--secondary-text-color": "#9b9b9b", "--primary-color": "#03a9f4", "--card-background-color": "#1c1c1c", "--secondary-background-color": "#282828", "--divider-color": "rgba(225,225,225,.12)", "--text-primary-color": "#ffffff", "--error-color": "#db4437", "--warning-color": "#ffa600", "--success-color": "#43a047", "--disabled-text-color": "#6f6f6f" },
  light: { "--primary-text-color": "#212121", "--secondary-text-color": "#727272", "--primary-color": "#03a9f4", "--card-background-color": "#ffffff", "--secondary-background-color": "#e5e5e5", "--divider-color": "rgba(0,0,0,.12)", "--text-primary-color": "#ffffff", "--error-color": "#db4437", "--warning-color": "#ffa600", "--success-color": "#43a047", "--disabled-text-color": "#bdbdbd" },
};
(async () => {
  const st = path.join(__dirname, "../out/walk1-state.json");
  if (!fs.existsSync(st)) { console.error("run walk1.js first"); process.exit(1); }
  const files = JSON.parse(fs.readFileSync(st, "utf8")).files;
  const lines = []; const P = (s) => { lines.push(s); console.log(s); };
  const screens = async (h, run) => {
    await run("main");
    const t = [...h.R().querySelectorAll("[data-open]")].find((b) => /Planted 20/.test(b.textContent)); t.click(); await tick(80);
    const g = h.R().querySelector("details.graph"); if (g) { g.open = true; g.dispatchEvent(new h.w.Event("toggle")); await tick(40); }
    const d = h.R().querySelector("[data-del]"); if (d) { d.click(); await tick(30); }
    await run("tank popup (graph open, a delete armed)");
    h.R().getElementById("editbtn").click(); await tick(80); await run("Edit Tank");
    for (let i = 0; i < 3 && h.R().getElementById("ov"); i++) { (h.R().getElementById("edcancel") || h.R().getElementById("close")).click(); await tick(60); }
    h.R().getElementById("moneyopen").click(); await tick(80); await run("Money"); h.R().getElementById("close").click(); await tick(60);
    h.R().getElementById("addtankbtn").click(); await tick(80); const q = h.R().getElementById("wcq7"); if (q) { q.click(); await tick(40); } await run("Add A Tank (Remind Me picked)"); h.R().getElementById("close").click(); await tick(60);
  };
  const all = {};
  // ---- 1. the Android app ----
  {
    const h = await L.boot(JSON.parse(JSON.stringify(files)));
    const docRules = collectRules([...h.w.document.querySelectorAll("style")].map((s) => s.textContent));
    const cardRules = collectRules([...h.R().querySelectorAll("style")].map((s) => s.textContent));
    const host = h.card();
    const rulesFor = (el) => (el.getRootNode() === h.R() || el === host ? { rules: el === host ? cardRules.concat(docRules) : cardRules, host } : { rules: docRules, host: null });
    const rootVars = {}; for (const r of docRules) if (r.sel === ":root" || r.sel === "html") for (const [k, x] of Object.entries(r.decl)) if (k.startsWith("--")) rootVars[k] = x.v;
    const base = { vars: rootVars, color: parseColor(resolveVar("var(--ink)", rootVars)), bg: parseColor(resolveVar("var(--bg)", rootVars)) };
    const items = [];
    await screens(h, async (name) => { items.push(...scan(h.w.document.body, rulesFor, base, `app/${name}`)); });
    h.w.document.getElementById("dataopen").click(); await tick(150);
    items.push(...scan(h.w.document.body, rulesFor, base, "app/Backup & Phone Data"));
    all.app = judge(items);
  }
  // ---- 2./3. the dashboard card on Home Assistant's default themes ----
  for (const theme of ["dark", "light"]) {
    const dom = new JSDOM("<!doctype html><html><body></body></html>", { runScripts: "outside-only", url: "https://homeassistant.local/" });
    const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
    for (const f of ["cards/shared.js", "app/www/fishlogic.js", "cards/animal-room-cards.js"]) w.eval(L.read(f));
    w.customElements.define("ha-card", class extends w.HTMLElement {});
    const lists = {}; for (const n of ["tanks", "log", "supplies", "deleted"]) lists[n] = JSON.parse(files[`fishroom/${n}.json`] || "[]");
    const hass = { connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: lists[{ "todo.fish_tanks": "tanks", "todo.fish_log": "log", "todo.fish_supplies": "supplies", "todo.fish_deleted": "deleted" }[m.entity_id]] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => { throw new Error("x"); } }, callService: async () => ({}), services: { todo: {} }, states: {}, user: { name: "U" }, themes: { darkMode: theme === "dark" }, language: "en", locale: { language: "en" } };
    const card = w.document.createElement("fish-room-card"); card.setConfig({ type: "custom:fish-room-card" }); w.document.body.appendChild(card); card.hass = hass; await tick(150);
    const h = { w, card: () => card, R: () => card.shadowRoot };
    const cardRules = collectRules([...card.shadowRoot.querySelectorAll("style")].map((s) => s.textContent));
    const rulesFor = (el) => ({ rules: cardRules, host: card });
    const base = { vars: HA[theme], color: parseColor(HA[theme]["--primary-text-color"]), bg: parseColor(theme === "dark" ? "#111111" : "#fafafa") };
    const items = [];
    await screens(h, async (name) => { items.push(...scan(card, rulesFor, base, `HA ${theme}/${name}`)); });
    all[`ha-${theme}`] = judge(items);
  }
  for (const [k, rows] of Object.entries(all)) {
    const fail = rows.filter((r) => r.ratio < r.need);
    P(`\n=== ${k}: ${rows.length} colour pairs, ${fail.length} under the WCAG AA minimum ===`);
    for (const r of fail) P(`  ${r.ratio.toFixed(2)}:1 (needs ${r.need})  ${r.fg} on ${r.bg}  ×${r.n}  e.g. ${r.ex.map((x) => `"${x}"`).join(", ")}  @ ${r.where}`);
    P(`  -- lowest 10 --`); for (const r of rows.slice(0, 10)) P(`  ${r.ratio.toFixed(2)}:1  ${r.fg} on ${r.bg} ×${r.n} e.g. ${r.ex.map((x) => `"${x}"`).join(", ")} @ ${r.where}`);
    const near = rows.filter((r) => r.ratio >= r.need && r.ratio < r.need + 0.5);
    if (near.length) { P(`  -- just passing (within 0.5) --`); for (const r of near.slice(0, 12)) P(`  ${r.ratio.toFixed(2)}:1  ${r.fg} on ${r.bg}  ×${r.n}  e.g. ${r.ex.map((x) => `"${x}"`).join(", ")}  @ ${r.where}`); }
  }
  fs.writeFileSync(path.join(__dirname, "..", "out", "contrast-z8.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
