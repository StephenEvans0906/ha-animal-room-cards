// D8 shared helpers: boot Siphon / Corkbark / Leaflitter in jsdom, a stand-in layout (which elements are drawn, by our own
// cascade of each root's <style> rules, since jsdom has no layout and doesn't cascade shadow-root styles), and the
// markup checks used for the screen-reader pass (axe-core is not installed, so its rules are approximated here).
//   REPO=<checkout> node <script>   (REPO defaults to /root/w/dw8)
const fs = require("fs"), path = require("path");
const REPO = process.env.REPO || "/root/w/r5wD";
const OUT = path.join(__dirname, "..", "..", "out", "d8"); // R5: outputs go to OUT/out/d8
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const W360 = 360;

// ---------------- a tiny cascade: is an element drawn? ----------------
function spec(sel) {
  let s = sel.replace(/::?[a-z-]+\([^)]*\)/g, (m) => (/^:(not|is|has)\(/.test(m) ? " " + m.slice(m.indexOf("(") + 1, -1) + " " : m.startsWith("::") ? "" : " .x "));
  const a = (s.match(/#[\w-]+/g) || []).length, b = (s.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g) || []).length, c = (s.replace(/\[[^\]]+\]/g, "").match(/(^|[\s>+~(])[a-z][\w-]*/gi) || []).length;
  return a * 10000 + b * 100 + c;
}
function splitSel(t) { const out = []; let d = 0, cur = ""; for (const ch of t) { if (ch === "(") d++; if (ch === ")") d--; if (ch === "," && !d) { out.push(cur.trim()); cur = ""; } else cur += ch; } if (cur.trim()) out.push(cur.trim()); return out; }
function mediaOk(m, width) {
  const t = String(m).toLowerCase();
  if (/print/.test(t) && !/screen/.test(t)) return false;
  if (/prefers-reduced-motion|prefers-color-scheme:\s*light|hover:\s*hover|pointer:\s*fine|forced-colors/.test(t)) return false;
  let ok = true;
  t.replace(/min-width:\s*([\d.]+)px/g, (_, v) => { if (width < +v) ok = false; });
  t.replace(/max-width:\s*([\d.]+)px/g, (_, v) => { if (width > +v) ok = false; });
  t.replace(/(min|max)-width:\s*([\d.]+)em/g, (_, k, v) => { if (k === "min" ? width < v * 16 : width > v * 16) ok = false; });
  t.replace(/width\s*(<=|>=|<|>)\s*([\d.]+)px/g, (_, op, v) => { v = +v; const r = op === "<" ? width < v : op === "<=" ? width <= v : op === ">" ? width > v : width >= v; if (!r) ok = false; });
  t.replace(/orientation:\s*landscape/g, () => { if (width < 600) ok = false; });
  t.replace(/min-height:\s*([\d.]+)px/g, () => {});
  return ok;
}
// jsdom gives a <style> inside a shadow root no .sheet, and its parser gives up on a whole sheet at one rule it doesn't
// know: so every <style> is split into top-level blocks here and each parsed alone (an @-block's inside recursively)
const CSSOM = require(path.join(REPO, "node_modules/rrweb-cssom"));
const parsed = new Map();
function blocks(t) {
  const out = []; let depth = 0, start = 0, q = null;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === "\\") i++; else if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'") { q = ch; continue; }
    if (ch === "/" && t[i + 1] === "*") { const e = t.indexOf("*/", i + 2); i = e < 0 ? t.length : e + 1; continue; }
    if (ch === "{") depth++;
    else if (ch === "}") { depth--; if (depth === 0) { out.push(t.slice(start, i + 1).trim()); start = i + 1; } }
    else if (ch === ";" && depth === 0) start = i + 1;
  }
  return out;
}
function parseCss(t) {
  const out = [];
  for (const b of blocks(t.replace(/\/\*[\s\S]*?\*\//g, ""))) {
    const open = b.indexOf("{"), pre = b.slice(0, open).trim();
    if (pre.startsWith("@")) {
      const m = /^@([\w-]+)\s*(.*)$/s.exec(pre) || [];
      const kind = m[1] || "other", cond = (m[2] || "").trim();
      if (/^(media|container|supports|layer|scope|document)$/.test(kind)) out.push({ kind, cond, rules: parseCss(b.slice(open + 1, b.lastIndexOf("}"))) });
      continue; // (@keyframes, @font-face, ...)
    }
    try { for (const r of CSSOM.parse(b).cssRules) if (r.selectorText && r.style) out.push({ sel: r.selectorText, style: r.style }); } catch (e) { /* one rule jsdom can't read */ }
  }
  return out;
}
function sheetRules(st) { const t = st.textContent; if (!parsed.has(t)) parsed.set(t, parseCss(t)); return parsed.get(t); }
function condOk(kind, cond, width) {
  if (kind === "media") return mediaOk(cond, width);
  if (kind === "container") return mediaOk(cond.replace(/^[\w-]+\s+(?=\()/, ""), width - 32);
  if (kind === "supports") return !/not\s*\(/.test(cond);
  return true;
}
function collect(rules, out, width, order) {
  for (const r of rules) {
    if (r.rules) { if (condOk(r.kind, r.cond, width)) collect(r.rules, out, width, order); continue; }
    const disp = r.style.getPropertyValue("display"), vis = r.style.getPropertyValue("visibility");
    if (!disp && !vis) continue;
    const di = r.style.getPropertyPriority("display") === "important", vi = r.style.getPropertyPriority("visibility") === "important";
    for (const s of splitSel(r.sel)) { if (/::|:host/.test(s)) continue; out.push({ sel: s, sp: spec(s), n: order.n++, disp, vis, dispImp: di, visImp: vi }); }
  }
}
const ruleCache = new WeakMap();
function rulesOf(root, width) {
  const styles = root.nodeType === 9 ? [...root.querySelectorAll("style")].filter((s) => !s.getRootNode().host) : [...root.querySelectorAll("style")];
  const key = width + ":" + styles.length + ":" + styles.reduce((a, s) => a + s.textContent.length, 0);
  const c = ruleCache.get(root); if (c && c.key === key) return c.list;
  const list = [], order = { n: 0 };
  for (const st of styles) { try { collect(sheetRules(st), list, width, order); } catch (e) {} }
  ruleCache.set(root, { key, list }); return list;
}
function win(el, list, prop) {
  let best = null;
  const ik = prop + "Imp", key = (r) => (r[ik] ? 1e9 : 0) + r.sp;
  for (const r of list) { if (!r[prop]) continue; let m = false; try { m = el.matches(r.sel); } catch (e) {} if (m && (!best || key(r) > key(best) || (key(r) === key(best) && r.n > best.n))) best = r; }
  return best ? best[prop] : "";
}
function selfHidden(el, width) {
  if (el.hasAttribute("hidden")) return true;
  if (el.tagName === "DIALOG" && !el.hasAttribute("open")) return true;
  if (el.tagName === "TEMPLATE" || el.tagName === "SCRIPT" || el.tagName === "STYLE") return true;
  if (el.tagName === "INPUT" && el.type === "hidden") return true;
  const inl = el.style && el.style.display; if (inl === "none") return true;
  const p = el.parentElement; if (p && p.tagName === "DETAILS" && !p.open && el.tagName !== "SUMMARY") return true;
  const list = rulesOf(el.getRootNode(), width);
  const imp = list.some((r) => r.dispImp && r.disp.trim() === "none" && (() => { try { return el.matches(r.sel); } catch (e) { return false; } })());
  if (imp) return win(el, list, "disp").trim() === "none";
  if (inl) return false;
  if (win(el, list, "disp").trim() === "none") return true;
  return false;
}
function invisible(el, width) { const v = (el.style && el.style.visibility) || win(el, rulesOf(el.getRootNode(), width), "vis"); return v === "hidden"; }
const upC = (e) => e.parentElement || (e.parentNode && e.parentNode.host) || null;
function rendered(el, width = W360) {
  for (let e = el; e && e.nodeType === 1; e = e.assignedSlot || upC(e)) { if (selfHidden(e, width)) return false; }
  for (let e = el; e && e.nodeType === 1; e = upC(e)) { if (invisible(e, width)) return false; }
  return true;
}
// make getClientRects / getBoundingClientRect answer "drawn" or "not drawn" (sizes are made up: 300 x 48)
function fakeLayout(w, width = W360) {
  const rect = (on) => ({ x: on ? 8 : 0, y: on ? 100 : 0, left: on ? 8 : 0, top: on ? 100 : 0, right: on ? 308 : 0, bottom: on ? 148 : 0, width: on ? 300 : 0, height: on ? 48 : 0, toJSON() { return this; } });
  w.Element.prototype.getClientRects = function () { return rendered(this, width) ? [rect(true)] : []; };
  w.Element.prototype.getBoundingClientRect = function () { return rect(rendered(this, width)); };
  w.document.elementFromPoint = () => null;
  if (!w.document.scrollingElement) Object.defineProperty(w.document, "scrollingElement", { get: () => w.document.documentElement, configurable: true });
  if (!w.ShadowRoot.prototype.elementFromPoint) w.ShadowRoot.prototype.elementFromPoint = () => null;
  Object.defineProperty(w, "innerWidth", { value: width, configurable: true }); Object.defineProperty(w, "innerHeight", { value: 740, configurable: true });
  w.matchMedia = w.matchMedia || ((q) => ({ matches: mediaOk(q, width), media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
}

// ---------------- walking the composed tree ----------------
function allEls(root) { const out = []; (function walk(n) { for (const c of n.children || []) { out.push(c); if (c.shadowRoot) walk(c.shadowRoot); walk(c); } })(root); return out; }
function deepActive(d) { let a = d.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a; }
const within = (a, b) => { for (let n = a; n; n = n.parentNode || n.host) if (n === b) return true; return false; };
const txt = (e) => (e.textContent || "").replace(/\s+/g, " ").trim();
function byIdIn(el, id) { const r = el.getRootNode(); return r.getElementById ? r.getElementById(id) : r.querySelector("#" + CSS_esc(id)); }
const CSS_esc = (s) => String(s).replace(/([^\w-])/g, "\\$1");
// the accessible name, roughly as a screen reader computes it
function accName(el) {
  const lb = el.getAttribute("aria-labelledby");
  if (lb) { const t = lb.split(/\s+/).map((id) => byIdIn(el, id)).filter(Boolean).map(txt).join(" ").trim(); if (t) return t; }
  const al = el.getAttribute("aria-label"); if (al && al.trim()) return al.trim();
  if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {
    if (el.id) { const r = el.getRootNode(); const l = r.querySelector && r.querySelector(`label[for="${el.id}"]`); if (l && txt(l)) return txt(l); }
    const wrap = el.closest("label"); if (wrap && txt(wrap)) return txt(wrap);
    if (el.title) return el.title;
    if (el.placeholder) return "(placeholder) " + el.placeholder;
    if (/^(button|submit|reset)$/.test(el.type) && el.value) return el.value;
    return "";
  }
  if (el.tagName === "IMG") return el.getAttribute("alt") || "";
  const t = nameFromContent(el); if (t) return t;
  return el.getAttribute("title") || "";
}
function nameFromContent(el) {
  let s = "";
  for (const n of el.childNodes) {
    if (n.nodeType === 3) s += n.textContent;
    else if (n.nodeType === 1) { if (n.getAttribute("aria-hidden") === "true" || !rendered(n)) continue; if (n.tagName === "IMG") s += " " + (n.getAttribute("alt") || ""); else if (n.tagName === "svg" || n.tagName === "SVG") s += " " + (n.getAttribute("aria-label") || ""); else s += " " + (n.getAttribute("aria-label") || nameFromContent(n)); }
  }
  return s.replace(/\s+/g, " ").trim();
}
const who = (e) => (e ? e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") + (typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/).slice(0, 2).join(".") : "") + (txt(e) ? ` "${txt(e).slice(0, 40)}"` : "") : "?");
const FOCUSABLE = "button, a[href], input:not([type=hidden]), select, textarea, summary, [tabindex]:not([tabindex='-1']), [contenteditable=true]";
const DIALOGS = "[role=dialog], [role=alertdialog], dialog[open]";

// ---------------- the screen-reader checks (axe stand-in + what a11y-page.js checks) ----------------
function a11y(doc, { popupOpen = null, scene = "" } = {}) {
  const out = [], add = (kind, msg, el) => out.push({ kind, msg, el: el ? who(el) : "" });
  const els = allEls(doc).filter((e) => rendered(e));
  const hiddenFromAT = (e) => !!(e.closest && (function () { for (let x = e; x; x = upC(x)) { if (x.getAttribute && x.getAttribute("aria-hidden") === "true") return true; if ((x.hasAttribute && x.hasAttribute("inert")) || x.inert === true) return true; } return false; })());
  const live = els.filter((e) => !hiddenFromAT(e));
  // names
  for (const b of live.filter((e) => e.matches("button, [role=button], a[href], [role=tab], [role=menuitem], [role=switch], [role=checkbox], [role=link]"))) {
    const n = accName(b);
    if (!n) add("button-name", "control has no name", b);
    else if (!/[\p{L}\p{N}]/u.test(n)) add("emoji-name", `control reads only "${n}"`, b);
  }
  for (const f of live.filter((e) => e.matches("input:not([type=hidden]), select, textarea"))) {
    const n = accName(f);
    if (!n) add("label", `${f.tagName.toLowerCase()}${f.type ? "[" + f.type + "]" : ""} has no label`, f);
    else if (n.startsWith("(placeholder)")) add("label-placeholder", `only a placeholder names it: ${n.slice(14, 60)}`, f);
  }
  for (const i of live.filter((e) => e.tagName === "IMG" && !e.hasAttribute("alt"))) add("image-alt", "img without alt", i);
  for (const s of live.filter((e) => e.getAttribute("role") === "img" && !accName(e))) add("image-alt", "role=img without a name", s);
  // references to ids that don't exist
  for (const e of live) for (const a of ["aria-labelledby", "aria-describedby", "aria-controls"]) { const v = e.getAttribute(a); if (!v) continue; for (const id of v.split(/\s+/)) if (!byIdIn(e, id)) add("aria-ref", `${a} points at missing #${id}`, e); }
  // duplicate ids in one root
  const seen = new Map(); for (const e of els) { if (!e.id) continue; const k = e.getRootNode(); const m = seen.get(k) || new Map(); seen.set(k, m); m.set(e.id, (m.get(e.id) || 0) + 1); }
  for (const [, m] of seen) for (const [id, n] of m) if (n > 1) add("duplicate-id", `id "${id}" used ${n} times`, null);
  // nested controls, focusables hidden from the screen reader
  for (const e of live.filter((x) => x.matches("button, a[href]"))) { const inner = e.querySelector("button, a[href], input, select, textarea"); if (inner && rendered(inner)) add("nested-interactive", "control inside a control", e); }
  for (const e of els.filter((x) => x.matches(FOCUSABLE) && x.getAttribute("tabindex") !== "-1" && !x.disabled && hiddenFromAT(x) && !x.closest("[inert]"))) { const ah = e.closest("[aria-hidden=true]"); if (ah) add("aria-hidden-focus", "focusable inside aria-hidden", e); }
  // roles in their place
  for (const t of live.filter((e) => e.getAttribute("role") === "tab")) { const p = t.closest("[role=tablist]"); if (!p) add("aria-required-parent", "role=tab outside a tablist", t); }
  for (const t of live.filter((e) => e.getAttribute("role") === "tablist")) { const ts = [...t.querySelectorAll("[role=tab]")].filter((x) => rendered(x)); const sel = ts.filter((x) => x.getAttribute("aria-selected") === "true"); if (ts.length > 1 && sel.length !== 1) add("tabs-selected", `${sel.length} of ${ts.length} tabs aria-selected`, t); }
  for (const t of live.filter((e) => e.getAttribute("role") === "menuitem")) { if (!t.closest("[role=menu], [role=menubar]")) add("aria-required-parent", "role=menuitem outside a menu", t); }
  for (const t of live.filter((e) => e.getAttribute("role") === "menu")) { if (!t.querySelector("[role=menuitem], [role=menuitemcheckbox], [role=menuitemradio]")) add("aria-required-children", "role=menu without menuitems", t); }
  for (const t of live.filter((e) => e.tagName === "LI")) { const p = t.parentElement; if (p && !/^(UL|OL|MENU)$/.test(p.tagName) && !/list|menu|group/.test(p.getAttribute("role") || "")) add("listitem", "li outside a list", t); }
  // headings
  const hs = live.filter((e) => /^H[1-6]$/.test(e.tagName) || e.getAttribute("role") === "heading").map((e) => ({ e, lv: /^H/.test(e.tagName) ? +e.tagName[1] : +e.getAttribute("aria-level") || 2 }));
  for (const h of hs) if (!txt(h.e) && !h.e.getAttribute("aria-label")) add("empty-heading", "heading with no text", h.e);
  // popups
  const act = deepActive(doc);
  const dlgs = live.filter((e) => e.matches(DIALOGS));
  if (popupOpen) {
    const pop = popupOpen;
    const dlg = pop.matches(DIALOGS) ? pop : pop.querySelector(DIALOGS) || (pop.closest && pop.closest(DIALOGS));
    if (!dlg) add("popup-role", "an open popup without role=dialog", pop);
    else {
      if (!accName(dlg)) add("popup-name", "popup has no name", dlg);
      const outside = live.filter((e) => e.matches(FOCUSABLE) && e.getAttribute("tabindex") !== "-1" && !e.disabled && !within(e, dlg) && !(e.id === "toastact" || e.closest("#toast")));
      if (dlg.getAttribute("aria-modal") === "true") { if (outside.length) add("popup-outside-modal", `aria-modal popup, but ${outside.length} controls outside it are drawn and not inert/hidden (TalkBack may still reach them; anything visibly part of the popup is not announced as in it)`, outside[0]); }
      else if (outside.length) add("popup-behind", `popup is not aria-modal and ${outside.length} controls behind it are reachable`, outside[0]);
    }
    if (!act || act === doc.body || !within(act, pop)) add("popup-focus", "focus is not inside the open popup", act);
  }
  // toasts
  for (const t of allEls(doc).filter((e) => e.id === "toast" || e.matches(".toast, .arc-toast"))) { let ok = false; for (let x = t; x; x = x.parentNode || x.host) if (x.getAttribute && (/^(status|alert)$/.test(x.getAttribute("role") || "") || x.getAttribute("aria-live"))) ok = true; const m = t.querySelector("#toastmsg, .msg"); if (m && (/^(status|alert)$/.test(m.getAttribute("role") || "") || m.getAttribute("aria-live"))) ok = true; if (!ok) add("toast-live", "toast not announced", t); }
  return { out, headings: hs.map((h) => "h" + h.lv + " " + txt(h.e).slice(0, 50)), dialogs: dlgs.map(who) };
}

// ---------------- a screen's census (crowding) ----------------
function census(rootEls) {
  const els = []; for (const r of rootEls) { if (!r) continue; els.push(...allEls(r).filter((e) => rendered(e))); if (r.nodeType === 1 && rendered(r)) els.push(r); }
  const ctrls = els.filter((e) => e.matches("button, a[href], [role=button], [role=tab], input:not([type=hidden]), select, textarea, summary"));
  const textLeaves = els.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  const words = textLeaves.map((e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" ")).join(" ").split(/\s+/).filter(Boolean).length;
  return { controls: ctrls.length, textBits: textLeaves.length, words, labels: ctrls.map((c) => accName(c).slice(0, 40)) };
}

// ---------------- boots ----------------
function fixClock(w, now) { const RD = w.Date, t0 = RD.now(), fixed = new RD(now).getTime(); w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } }; }
// Siphon: app/www/index.html with every script it loads (card/... read from cards/), as an Android build
async function bootSiphon({ now = "2026-12-20T10:00:00", pro = true, width = W360, files = {} } = {}) {
  const html = read("app/www/index.html");
  const srcs = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window; fixClock(w, now);
  w.fetch = async () => { throw new Error("offline"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {}; w.Element.prototype.scrollTo = function () {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true });
  w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const backs = [];
  w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: "file:///" + p }; }, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { size: files[p].length }; }, async deleteFile({ path: p }) { delete files[p]; }, async readdir() { return { files: [] }; }, async mkdir() {} },
    Share: { async share() {} }, Browser: { async open() {}, async close() {} },
    App: { addListener(ev, f) { if (ev === "backButton") backs.push(f); return { remove() {} }; }, async getLaunchUrl() { return undefined; }, async minimizeApp() {}, async exitApp() {} },
    Clipboard: { async write() {} },
    SecureStoragePlugin: { async get() { throw new Error("Item with given key does not exist"); }, async set() { return { value: true }; }, async remove() { return { value: true }; } },
    CapacitorHttp: { async request() { throw new Error("offline"); } },
    LocalNotifications: { async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; }, async schedule() {}, async cancel() {}, async getPending() { return { notifications: [] }; } },
    StatusBar: { async setBackgroundColor() {}, async setStyle() {} },
    SiphonWidget: { async refresh() { return { ok: true }; }, async takeQueue() { return { queue: "[]", open: "" }; }, async putBack() { return { ok: true }; } },
  } };
  w.ARC_DEVICE_DATES = true;
  fakeLayout(w, width);
  const errs = []; w.addEventListener("error", (e) => errs.push(String(e.message)));
  for (const s of srcs) { const f = s.startsWith("card/") ? "cards/" + s.slice(5) : "app/www/" + s; try { w.eval(read(f)); } catch (e) { errs.push(f + ": " + e.message); } }
  for (let i = 0; i < 60 && !(w.document.querySelector("fish-room-card") && w.document.querySelector("fish-room-card")._hass); i++) await tick(50);
  await tick(300);
  if (w.SiphonPro) w.SiphonPro.active = pro;
  const card = () => w.document.querySelector("fish-room-card");
  const call = async (service, data) => card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true });
  const back = async () => { backs.forEach((f) => f({ canGoBack: false })); await tick(300); };
  return { dom, w, d: w.document, card, root: () => card().shadowRoot, call, back, files, errs };
}
// Corkbark (apps/reptile/www) through the repo's own rig
async function bootCorkbark(store = {}, nowMs = Date.parse("2026-12-24T15:00:00"), width = W360) {
  const rig = require(path.join(REPO, "test/reptile-app-rig.js"));
  const css = read("apps/reptile/www/styles.css");
  const h = await rig.boot(store, nowMs, (w) => { const st = w.document.createElement("style"); st.textContent = css; w.document.head.appendChild(st); w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder; fakeLayout(w, width); });
  return h;
}
// Leaflitter through test/iso-boot.js
async function bootLeaflitter(opts = {}, width = W360) {
  const ib = require(path.join(REPO, "test/iso-boot.js"));
  const prev = opts.setup;
  return ib.boot({ ...opts, setup: (w) => { fakeLayout(w, width); if (prev) prev(w); } });
}
// require scripts/store-shots.js without Playwright (only for its made-up data, steps())
function storeShots() {
  const Module = require("module"), orig = Module._load;
  Module._load = function (req, ...a) { if (req === "playwright") return { chromium: {} }; return orig.call(this, req, ...a); };
  try { return require(path.join(REPO, "scripts/store-shots.js")); } finally { Module._load = orig; }
}
function writeOut(name, text) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, name), text); }
module.exports = { REPO, OUT, read, tick, rendered, fakeLayout, allEls, accName, a11y, census, who, txt, deepActive, within, bootSiphon, bootCorkbark, bootLeaflitter, storeShots, writeOut, upC, FOCUSABLE };
// a readable outline of what is drawn under a root: one line per control ([name]) or text block
function outline(root, { max = 400 } = {}) {
  const lines = [];
  const CTRL = "button, a[href], [role=button], [role=tab], [role=menuitem], input:not([type=hidden]), select, textarea, summary";
  (function walk(n, depth) {
    const kids = n.tagName === "SLOT" ? (n.assignedElements ? n.assignedElements({ flatten: true }) : []) : n.shadowRoot ? [...n.shadowRoot.children] : [...(n.children || [])];
    for (const c of kids) {
      if (/^(STYLE|SCRIPT|TEMPLATE|svg)$/i.test(c.tagName) || (c.tagName !== "SLOT" && !rendered(c))) continue;
      if (c.getAttribute("aria-hidden") === "true" && !c.matches(CTRL)) continue;
      if (c.matches(CTRL)) { const role = c.getAttribute("role") || c.tagName.toLowerCase(); let extra = ""; if (c.tagName === "SELECT") extra = " = " + (c.options[c.selectedIndex] || {}).text; else if (c.tagName === "INPUT" && /checkbox|radio/.test(c.type)) extra = c.checked ? " ✓" : " ☐"; else if (c.tagName === "INPUT" || c.tagName === "TEXTAREA") extra = c.value ? ` = "${c.value.slice(0, 30)}"` : ""; ["aria-selected", "aria-pressed", "aria-expanded", "aria-checked"].forEach((a) => { if (c.getAttribute(a) === "true") extra += " (" + a.slice(5) + ")"; }); if (c.disabled) extra += " (disabled)"; lines.push("  ".repeat(Math.min(depth, 6)) + `[${role === "button" ? "" : role + ": "}${accName(c).slice(0, 70)}${extra}]`); if (c.tagName === "SUMMARY" || c.tagName === "SELECT") continue; if (c.querySelector(CTRL)) walk(c, depth + 1); continue; }
      const own = [...c.childNodes].filter((x) => x.nodeType === 3).map((x) => x.textContent).join(" ").replace(/\s+/g, " ").trim();
      const head = /^H[1-6]$/.test(c.tagName) || c.getAttribute("role") === "heading";
      if (head) lines.push("  ".repeat(Math.min(depth, 6)) + "# " + (accName(c) || txt(c)).slice(0, 120));
      else if (own) lines.push("  ".repeat(Math.min(depth, 6)) + own.slice(0, 120));
      if (!head) walk(c, depth + 1); else if (c.querySelector(CTRL)) walk(c, depth + 1);
      if (lines.length > max) return;
    }
  })(root, 0);
  return lines;
}
module.exports.outline = outline;
// any property's winning declared value on one element (no inheritance), from the same rule lists
const propCache = new WeakMap();
function propRules(root, width) {
  const styles = root.nodeType === 9 ? [...root.querySelectorAll("style")].filter((s) => !s.getRootNode().host) : [...root.querySelectorAll("style")];
  const key = width + ":" + styles.length + ":" + styles.reduce((a, s) => a + s.textContent.length, 0);
  const c = propCache.get(root); if (c && c.key === key) return c.list;
  const list = [], order = { n: 0 };
  const walk = (rules) => { for (const r of rules) { if (r.rules) { if (condOk(r.kind, r.cond, width)) walk(r.rules); continue; } for (const s of splitSel(r.sel)) { if (/::|:host/.test(s)) continue; list.push({ sel: s, sp: spec(s), n: order.n++, st: r.style }); } } };
  for (const st of styles) { try { walk(sheetRules(st)); } catch (e) {} }
  propCache.set(root, { key, list }); return list;
}
function prop(el, name, width = W360) {
  const inl = el.style && el.style.getPropertyValue(name); if (inl) return inl.trim();
  let best = null, bk = -1;
  for (const r of propRules(el.getRootNode(), width)) { const v = r.st.getPropertyValue(name); if (!v) continue; let m = false; try { m = el.matches(r.sel); } catch (e) {} if (!m) continue; const k = (r.st.getPropertyPriority(name) ? 1e9 : 0) + r.sp * 1e4 + r.n; if (k > bk) { bk = k; best = v.trim(); } }
  return best || "";
}
Object.assign(module.exports, { prop, spec, splitSel, mediaOk });
