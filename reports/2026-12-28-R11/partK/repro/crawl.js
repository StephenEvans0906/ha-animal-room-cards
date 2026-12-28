// R11 part K (2)(3): walks the screens of Siphon, Corkbark and Leaflitter in jsdom with the shared kit, and on each screen
// checks, by the CSS cascade (cascade.js), every control in front: its accessible name, its role, its tap target (48px
// minimum, estimated from min-height / height / padding / line-height since jsdom has no layout), and for the kit's parts
// which rule wins each look property (the kit's own, or an app rule over it). Also at 2x text (ZOOM=2: font sizes doubled,
// as Android's WebView text zoom).  REPO=<checkout> node crawl.js [siphon|corkbark|leaflitter] [--deep=N] [--zoom=2]
const fs = require("fs"), path = require("path");
const { BOOT, REPO, tick } = require("./boot");
const { Cascade } = require("./cascade");
const OUT = path.resolve(__dirname, "../out");
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const APPS = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const DEEP = +arg("deep", 25), ZOOM = +arg("zoom", 1), IOS = process.argv.includes("--ios");
const WORK = path.resolve(__dirname, "../work");
const IOSWWW = { siphon: path.join(WORK, "siphon-ios"), corkbark: path.join(WORK, "cork-ios"), leaflitter: path.join(WORK, "leaf-ios") };
const BADW = /Google Play|Play Store|\bPlay\b(?! (a|the|it))|Android|Google(?! Sheets| Drive| Photos)|\bAPK\b/;
const boot = (app) => BOOT[app](IOS ? { platform: "ios", www: IOSWWW[app] } : {});

const MENU = { siphon: "#appmenu", corkbark: "[data-act=mainmenu]", leaflitter: "[data-isotool=tools]" };
const OPEN = { siphon: "[data-open]", corkbark: "[data-act=animal]", leaflitter: "[data-open]" };
const ADD = { siphon: "#addtankbtn", corkbark: "[data-act=addanimal]", leaflitter: "#addbtn" };
const LOG = { siphon: "#appfab", corkbark: ".fab", leaflitter: "#isofab" };
const DTAB = { siphon: "[data-ttab]", corkbark: ".k-tabs [data-act=atab]", leaflitter: "[data-kdtab]" };
const SKIP = /delete|remove|archive|clear|reset|replace|erase|wipe|sign (in|out)|log out|tend all|^done$|^fed$|^fed today|refused|^misted|cleaned|dose given|^logged|keep them|unlock|^buy|purchase pro|restore purchase|subscribe|^send|share|print|copy|undo|tap again|^save|^add$|^log$|^log it|^yes|use its care|report a problem|rate|privacy|terms|website|app store|play store|github|email|feedback|visit|our apps|reload|update now|install|^cancel|^close|^back|^×|got it|start over|demo|samples|try it|download|export|backup to|pick|choose|photo|camera|scan/i;
const PARTS = [".k-bar", ".k-title", ".k-hbtn", ".k-nav", ".k-nav .k-tab", ".k-tab-l", ".k-fab", ".k-toast", ".k-btn.pri", ".k-btn.sec", ".k-btn.text", ".k-ibtn", ".k-chip", ".k-row", ".k-row.k-card", ".k-row-t", ".k-row-sub", ".k-row-av", ".k-sect", ".k-group", ".k-sheet", ".k-full", ".k-sheet-head", ".k-sheet-title", ".k-x", ".k-sheet-foot", ".k-stat", ".k-stat-n", ".k-stat-l", ".k-view button", ".k-month-l", ".k-hero-t", ".k-hero-sub", ".k-pill", ".k-tabs > button", ".k-tile", ".k-tile-v", ".k-kv", ".k-empty", ".k-empty-t", ".k-fsect", ".k-prohero", ".k-msheet", ".k-bd-row", ".k-bar-m"];
const PROPS = ["min-height", "height", "padding-top", "padding-right", "padding-bottom", "padding-left", "font-size", "font-weight", "font-family", "line-height", "color", "background-color", "border-top-left-radius", "gap", "white-space", "overflow-x", "text-overflow"];
const INTER = "button, [role=button], a[href], input:not([type=hidden]), select, textarea, summary, [role=tab], [role=menuitem], [role=switch], [role=checkbox], [role=radio], [role=option], [tabindex]:not([tabindex='-1'])";

function allRoots(h) { return h.roots(); }
function q(h, sel) { for (const r of allRoots(h)) { const e = [...r.querySelectorAll(sel)]; if (e.length) return e; } return []; }
function qall(h, sel) { const o = []; for (const r of allRoots(h)) o.push(...r.querySelectorAll(sel)); return o; }
async function cascadeFor(h) {
  const w = h.w;
  w.document.querySelectorAll("link[rel=stylesheet]").forEach((l) => { const f = path.join(REPO, "apps/reptile/www", l.getAttribute("href")); if (fs.existsSync(f)) l._cssText = fs.readFileSync(f, "utf8"); });
  return new Cascade(w, w.APPKIT.css, { zoom: ZOOM });
}
const vt = (e) => { let t = ""; const wv = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) t += c.textContent; else if (c.nodeType === 1 && !c.hidden && c.tagName !== "STYLE") wv(c); } }; wv(e); return t.replace(/\s+/g, " ").trim(); };
function shownTap(h, cs) { return (e) => cs.shown(e) && !e.closest("[inert]"); }
function front(h, cs) {
  const c = qall(h, '[role="dialog"], .k-sheet, .k-full, .k-msheet, .bsheet .modal, .overlay > .modal, .sheet, #ov > .tpage').filter((e) => cs.shown(e) && !e.closest("[inert]"));
  return c.pop() || null;
}
async function go(h, app, rt) {
  const [kind, a] = rt.split(":");
  const tabs = qall(h, ".k-nav .k-tab"); const ti = ["main", "today", "log", "money", "more"].indexOf(kind);
  if (ti >= 0) { if (!tabs[ti]) throw new Error("no tab " + kind); tabs[ti].click(); await tick(200); return; }
  if (tabs[0]) { tabs[0].click(); await tick(150); }
  const click = async (sel, ms = 250) => { const e = q(h, sel)[0]; if (!e) throw new Error("nothing at " + sel); e.click(); await tick(ms); };
  if (kind === "menu") return click(MENU[app]);
  if (kind === "add") return click(ADD[app]);
  if (kind === "logsheet") return click(LOG[app]);
  if (kind === "search") { const b = qall(h, ".k-bar [aria-label^=Search]")[0]; if (!b) throw new Error("no search"); b.click(); await tick(250); return; }
  await click(OPEN[app], 300);
  if (kind === "dtab") { const e = qall(h, DTAB[app])[+a]; if (!e) throw new Error("no dtab " + a); e.click(); await tick(250); }
  if (kind === "dmenu") await click("#tpmenu");
}
function nameOf(e, cs) {
  const r = e.getRootNode();
  const lb = e.getAttribute("aria-labelledby");
  if (lb) { const t = lb.split(/\s+/).map((id) => r.getElementById ? r.getElementById(id) : r.querySelector("#" + id)).filter(Boolean).map(vt).join(" ").trim(); if (t) return { n: t, how: "labelledby" }; }
  const al = (e.getAttribute("aria-label") || "").trim(); if (al) return { n: al, how: "aria-label" };
  const tag = e.tagName;
  if (/^(INPUT|SELECT|TEXTAREA)$/.test(tag)) {
    const ty = (e.getAttribute("type") || "").toLowerCase();
    if (/^(button|submit|reset)$/.test(ty)) return { n: e.value || "", how: "value" };
    if (e.id) { const l = r.querySelector(`label[for="${e.id}"]`); if (l && vt(l)) return { n: vt(l), how: "label-for" }; }
    const wl = e.closest("label"); if (wl) { const t = vt(wl).trim(); if (t) return { n: t, how: "label-wrap" }; }
    if (e.title) return { n: e.title, how: "title" };
    if (e.placeholder) return { n: e.placeholder, how: "placeholder-only" };
    return { n: "", how: "none" };
  }
  // contents, without aria-hidden parts
  let t = ""; const wv = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) t += c.textContent; else if (c.nodeType === 1) { if (c.getAttribute("aria-hidden") === "true" || c.tagName === "STYLE" || c.tagName === "SCRIPT") continue; if (!cs.shown(c) && !c.classList.contains("k-vh")) continue; if (c.tagName === "IMG") { t += " " + (c.getAttribute("alt") || ""); continue; } if (c.tagName === "svg" || c.tagName === "SVG") { const ti = c.querySelector("title"); t += ti ? ti.textContent : (c.getAttribute("aria-label") || ""); continue; } const cal = c.getAttribute("aria-label"); if (cal) { t += " " + cal; continue; } wv(c); } } }; wv(e);
  t = t.replace(/\s+/g, " ").trim(); if (t) return { n: t, how: "contents" };
  if (e.title) return { n: e.title, how: "title" };
  return { n: "", how: "none" };
}
const EMOJI_ONLY = /^[\p{Extended_Pictographic}\uFE0F\u200D\u2795\u2716\u2715\u2713\u2714\u25A6\u22EE\u2026\s+×✕✓⋮‹›<>←→]+$/u;
function tapOf(e, cs) {
  const disp = cs.display(e);
  const inline = disp === "inline" && !/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.tagName);
  const fs_ = cs.fontSize(e), lh = cs.lineHeight(e);
  const pt = cs.px(e, "padding-top") || 0, pb = cs.px(e, "padding-bottom") || 0, pl = cs.px(e, "padding-left") || 0, pr = cs.px(e, "padding-right") || 0;
  const H = cs.px(e, "height"), MH = cs.px(e, "min-height"), W = cs.px(e, "width"), MW = cs.px(e, "min-width");
  const svg = [...e.querySelectorAll("svg, img")].map((s) => +(s.getAttribute("height") || 0)).reduce((a, b) => Math.max(a, b), 0);
  const kids = [...e.children].filter((c) => cs.shown(c) && cs.display(c) !== "inline");
  const content = Math.max(vt(e) ? lh : 0, svg);
  let h = H != null ? H : Math.max(MH || 0, content + pt + pb);
  if (kids.length && H == null && /flex|grid|block/.test(disp)) { const kh = kids.map((k) => Math.max(cs.px(k, "height") || 0, cs.px(k, "min-height") || 0, vt(k) ? cs.lineHeight(k) : 0)); const col = /column/.test(cs.value(e, "flex-direction") || "") || disp === "block"; h = Math.max(h, (col ? kh.reduce((a, b) => a + b, 0) : Math.max(...kh, 0)) + pt + pb); }
  if (inline) h = lh;
  const txt = vt(e);
  // width: jsdom has no layout. Only judged where it decides: a control with no text (icon only), or a cell of a grid of 6+ columns
  // (the page is 412 wide less 2 x 16 margins and the card's padding: about 350 px across)
  let w = W != null ? W : MW != null && MW >= 48 ? MW : txt ? 999 : svg + pl + pr;
  const par = cs.parentOf(e); const gt = par && cs.value(par, "grid-template-columns"); const mN = gt && /repeat\(\s*(\d+)/.exec(gt);
  if (mN && +mN[1] >= 6) w = Math.min(w, Math.round((350 - (+mN[1] - 1) * 2) / +mN[1]));
  if (e.matches("input[type=checkbox], input[type=radio]")) { const l = e.closest("label"); h = Math.max(H || 0, MH || 0, 16); w = W != null ? W : 16; if (l) { const lh2 = Math.max(cs.px(l, "min-height") || 0, cs.px(l, "height") || 0, cs.lineHeight(l) + (cs.px(l, "padding-top") || 0) + (cs.px(l, "padding-bottom") || 0)); h = Math.max(h, lh2); w = 380; } }
  return { h: Math.round(h), w: Math.round(w), inline, MH, H, mhSel: (cs.cascaded(e)["min-height"] || cs.cascaded(e)["height"] || {}).sel || "", disp };
}
function partInfo(e, cs) {
  const c = cs.cascaded(e); const o = {};
  for (const p of PROPS) { const d = c[p]; let v = cs.value(e, p); if (p === "font-size") v = cs.fontSize(e).toFixed(1); if (p === "line-height") v = (cs.lineHeight(e) / cs.fontSize(e)).toFixed(2); if (/height|padding|radius|gap/.test(p) && p !== "line-height") { const n = cs.px(e, p); v = n == null ? v : Math.round(n) + "px"; } o[p] = { v: v == null ? "" : String(v).slice(0, 60), src: d ? (d.kit ? "kit" : d.sel.slice(0, 70)) : "inherited/ua", raw: d ? d.v.slice(0, 70) : "" }; }
  return o;
}
async function screen(h, app, rt, path_, cs, acc) {
  const fr = front(h, cs);
  const title = (() => { const s = fr ? [...fr.querySelectorAll(".k-sheet-title, .mtitle, h1, h2, [role=heading], .k-title")].find((x) => cs.shown(x)) : qall(h, ".k-bar .k-title").filter((x) => cs.shown(x)).pop(); return s ? vt(s).slice(0, 50) : (fr ? vt(fr).slice(0, 30) : "?"); })();
  const selTab = qall(h, '.k-tabs [aria-selected="true"]').filter((x) => cs.shown(x) && (!fr || fr.contains(x))).map(vt)[0];
  const key = `${fr ? "sheet" : "page"}:${title}${selTab ? " · " + selTab : ""}`;
  if (acc.seen.has(key)) return null;
  acc.seen.add(key);
  const sc = { key, path: path_, controls: 0, noname: [], emojiName: [], placeholderOnly: [], small: [], inlineSmall: [], norole: [] };
  const inFront = (e) => (fr ? fr.contains(e) || (fr.getRootNode() !== e.getRootNode() && false) : true);
  const ok = shownTap(h, cs);
  const pageAllowed = (e) => !fr || fr.contains(e);
  for (const e of qall(h, INTER)) {
    if (!ok(e) || !pageAllowed(e)) continue;
    if (e.closest("[aria-hidden=true]")) continue;
    if (e.matches("[tabindex]") && !e.matches("button, a, input, select, textarea, summary, [role]") && e.tabIndex < 0) continue;
    if (e.matches(".k-vh, .vh")) continue;
    sc.controls++;
    const nm = nameOf(e, cs); const id = describe(e);
    if (!nm.n) sc.noname.push(id);
    else if (nm.how === "placeholder-only") sc.placeholderOnly.push(`${id} "${nm.n}"`);
    else if (EMOJI_ONLY.test(nm.n)) sc.emojiName.push(`${id} "${nm.n}"`);
    const t = tapOf(e, cs);
    if (t.inline) { if (t.h < 44) sc.inlineSmall.push(`${id} ${t.h}px "${nm.n.slice(0, 30)}"`); }
    else if (t.h < 47.5 || t.w < 47.5) sc.small.push(`${id} ${t.w}x${t.h} "${nm.n.slice(0, 30)}" (min-height from: ${t.mhSel || "none"})`);
  }
  // clickable things that aren't controls (a tap handler on a div: no role for a screen reader)
  for (const e of qall(h, "[data-act], [data-open], [data-isotool], [data-app], [data-go], [data-tab], [data-t]")) {
    if (!ok(e) || !pageAllowed(e) || e.matches(INTER) || e.closest("button, a, [role=button]")) continue;
    if (/^(FORM|OPTION|SVG|svg)$/.test(e.tagName)) continue;
    sc.norole.push(describe(e) + ` "${vt(e).slice(0, 30)}"`);
  }
  // kit parts: the look properties and who sets them
  for (const sel of PARTS) {
    const e = qall(h, sel).find((x) => ok(x) && pageAllowed(x));
    if (!e) continue;
    if (!acc.parts[sel]) acc.parts[sel] = { where: key, info: partInfo(e, cs), cls: String(e.className).slice(0, 80), tag: e.tagName };
  }
  if (IOS) {
    sc.words = [];
    const scope = fr ? [fr] : allRoots(h).map((r) => (r.body || r));
    for (const r0 of scope) for (const e of [...(r0.nodeType === 1 ? [r0] : []), ...r0.querySelectorAll("*")]) {
      if (!cs.shown(e) || e.closest("[aria-hidden=true]") || /^(STYLE|SCRIPT)$/.test(e.tagName)) continue;
      for (const n of e.childNodes) if (n.nodeType === 3 && BADW.test(n.textContent)) sc.words.push(`${describe(e)}: "${n.textContent.trim().slice(0, 120)}"`);
      for (const a of ["aria-label", "title", "placeholder", "alt"]) { const v = e.getAttribute(a); if (v && BADW.test(v)) sc.words.push(`${describe(e)} [${a}]: "${v.slice(0, 120)}"`); }
    }
    for (const id of ["toasttext", "toastmsg"]) { const t = h.w.document.getElementById(id); if (t && BADW.test(t.textContent)) sc.words.push(`toast: "${t.textContent.trim().slice(0, 140)}"`); }
  }
  acc.screens.push(sc);
  return sc;
}
function describe(e) { const c = String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className || "").trim().split(/\s+/).slice(0, 4).join("."); const at = ["id", "data-act", "data-open", "data-isotool", "data-kdtab", "data-ttab", "aria-label"].map((a) => e.getAttribute(a) ? `[${a}=${e.getAttribute(a).slice(0, 24)}]` : "").join(""); return `${e.tagName.toLowerCase()}${c ? "." + c : ""}${at}`; }
function targets(h, cs) {
  const fr = front(h, cs);
  return qall(h, "button, [role=button], a[href], summary").filter((e) => cs.shown(e) && !e.closest("[inert]") && (!fr || fr.contains(e)) && !e.closest(".k-nav, .k-fabband") && !e.matches(".k-fab, [aria-label=Back], [aria-label=Close], .k-x, [data-kdtab], [data-ttab], [data-act=atab]"))
    .map((e, i) => ({ i, t: (e.getAttribute("aria-label") || vt(e)).slice(0, 50) })).filter((x) => x.t && !SKIP.test(x.t.replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, "")));
}
async function clickTarget(h, cs, t) {
  const fr = front(h, cs);
  const all = qall(h, "button, [role=button], a[href], summary").filter((e) => cs.shown(e) && !e.closest("[inert]") && (!fr || fr.contains(e)) && !e.closest(".k-nav, .k-fabband") && !e.matches(".k-fab, [aria-label=Back], [aria-label=Close], .k-x, [data-kdtab], [data-ttab], [data-act=atab]"));
  const e = all[t.i]; if (!e || (e.getAttribute("aria-label") || vt(e)).slice(0, 50) !== t.t) return false;
  e.click(); await tick(250); return true;
}
async function run(app) {
  const acc = { seen: new Set(), screens: [], parts: {}, log: [], toasts: [] };
  let h = await boot(app);
  const nd = qall(h, OPEN[app]).length ? null : "no item to open";
  const tmp = h; await go(tmp, app, "detail").catch((e) => acc.log.push("detail: " + e.message));
  const csT = await cascadeFor(tmp); const nt = qall(tmp, DTAB[app]).filter((e) => csT.shown(e)).length; tmp.w.close();
  const roots = ["main", "today", "log", "money", "more", "menu", "add", "logsheet", "search", "detail", ...Array.from({ length: nt }, (x, i) => `dtab:${i}`), ...(app === "siphon" ? ["dmenu"] : [])];
  for (const rt of roots) {
    h = await boot(app);
    try { await go(h, app, rt); } catch (e) { acc.log.push(`${rt}: ${e.message}`); continue; }
    let cs = await cascadeFor(h);
    await screen(h, app, rt, rt, cs, acc);
    const ts = targets(h, cs).slice(0, /^(more|menu|dmenu|money)$/.test(rt) ? 2 * DEEP : DEEP);
    h.w.close();
    for (const t of ts) {
      h = await boot(app);
      try { await go(h, app, rt); cs = await cascadeFor(h); if (await clickTarget(h, cs, t)) { cs = await cascadeFor(h); await screen(h, app, rt, `${rt} → ${t.t}`, cs, acc); for (const id of ["toasttext", "toastmsg"]) { const te = h.w.document.getElementById(id); const tx = te && te.textContent.trim(); if (tx) acc.toasts.push(`${rt} → ${t.t}: ${tx.slice(0, 160)}`); } } } catch (e) { acc.log.push(`${rt} → ${t.t}: ${e.message}`); }
      h.w.close();
    }
  }
  if (h && h.w) h.w.close();
  return acc;
}
(async () => {
  const res = {};
  for (const app of APPS.length ? APPS : ["siphon", "corkbark", "leaflitter"]) { const t0 = Date.now(); res[app] = await run(app); res[app].ms = Date.now() - t0; console.log(app, res[app].screens.length, "screens", res[app].ms + "ms", res[app].log.length, "errors"); }
  const tag = (ZOOM !== 1 ? `-zoom${ZOOM}` : "") + (IOS ? "-ios" : "");
  for (const [app, r] of Object.entries(res)) fs.writeFileSync(path.join(OUT, `crawl-${app}${tag}.json`), JSON.stringify({ screens: r.screens, parts: r.parts, log: r.log, toasts: [...new Set(r.toasts)] }, null, 1));
  process.exit(0);
})();
