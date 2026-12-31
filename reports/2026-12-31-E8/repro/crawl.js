// E8 (1): walks every screen and sheet the taps reach in Siphon, Corkbark and Leaflitter (jsdom, the shared kit loaded, sample
// data), breadth first from the 5 tabs, the header buttons, + Log, Search, an item's page and its tabs, two taps deep
// (destructive and outward taps skipped: SKIP). On each screen, by the CSS cascade (cascade.js) and the DOM / ARIA (a11ylib.js):
//  - the reading order a screen reader gets: role, name and states of every item, and nothing outside an open aria-modal dialog
//  - controls with no name, a symbol-only name, a placeholder-only name, nested controls, words glued by inline markup
//  - taps on things that are no control (no role, no tabindex: a keyboard can't reach them), clickable cells with tabindex -1
//  - tap targets under 48px (from min-height / height / padding / line-height: an estimate, there's no layout)
//  - text contrast (color.js) in the dark palette (the apps are dark only: <meta name="color-scheme" content="dark">)
//  - axe-core 4 (WCAG 2.0-2.2 A / AA and best practice) without its layout rules, on what is shown
// REPO=<checkout> node crawl.js [siphon|corkbark|leaflitter] [--deep=N] [--depth=2] [--zoom=2] [--scheme=light]
const fs = require("fs"), path = require("path");
const { BOOT, REPO, tick } = require("./boot");
const { cascadeFor } = require("./csfor");
const A = require("./a11ylib"); const C = require("./color");
const OUT = path.resolve(__dirname, "../out");
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const APPS = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const DEEP = +arg("deep", 30), DEPTH = +arg("depth", 2), ZOOM = +arg("zoom", 1), SCHEME = arg("scheme", "dark"), NOAXE = process.argv.includes("--noaxe");
const AXE = fs.readFileSync(path.join(REPO, "node_modules/axe-core/axe.min.js"), "utf8");
const LAYOUT_RULES = ["color-contrast", "color-contrast-enhanced", "target-size", "scrollable-region-focusable", "region", "link-in-text-block", "frame-focusable-content", "css-orientation-lock", "meta-viewport", "meta-viewport-large", "landmark-one-main", "page-has-heading-one", "bypass", "document-title", "html-has-lang", "landmark-unique", "landmark-no-duplicate-main", "landmark-complementary-is-top-level", "landmark-main-is-top-level", "landmark-no-duplicate-banner", "landmark-no-duplicate-contentinfo"];
const MENU = { siphon: "#appmenu", corkbark: "[data-act=mainmenu]", leaflitter: "[data-isotool=tools]" };
const OPEN = { siphon: "[data-open]", corkbark: "[data-act=animal]", leaflitter: "[data-open]" };
const ADD = { siphon: "#addtankbtn", corkbark: "[data-act=addanimal]", leaflitter: "#addbtn" };
const LOG = { siphon: "#appfab", corkbark: ".fab", leaflitter: "#isofab" };
const SEARCH = { siphon: "#searchbtn", corkbark: "[data-act=search]", leaflitter: "#searchbtn" };
const SKIP = /delete|remove|archive|clear|reset|replace|erase|wipe|sign (in|out)|log out|^done|^fed|refused|^misted|cleaned|dose given|^logged|keep them|unlock|^buy|purchase|restore purchase|subscribe|^send|share|print|copy|undo|tap again|^save|^log it|^yes|report a problem|^rate|privacy|terms|website|app store|play store|github|email|feedback|visit|our apps|reload|update now|install|^cancel|start over|demo|try it|download|export|backup to|back up|photo|camera|scan|import|restore|connect|sync|^end |^stop|^pause|^arrived|^sold|^mark|tend all|log all|done for all|^water change$|^top off|^feed all/i;
const INTER = "button, [role=button], a[href], input:not([type=hidden]), select, textarea, summary, [role=tab], [role=menuitem], [role=menuitemradio], [role=switch], [role=checkbox], [role=radio], [role=option], [role=slider], [tabindex]:not([tabindex='-1'])";
const TAPPY = "[data-act], [data-open], [data-isotool], [data-app], [data-go], [data-tab], [data-t], [data-more], [data-kdtab], [data-ttab], [onclick]";

function tapOf(e, cs) {
  const vt = (x) => A.vtext(x, cs);
  const disp = cs.display(e);
  const inline = disp === "inline" && !/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.tagName);
  const lh = cs.lineHeight(e);
  const pt = cs.px(e, "padding-top") || 0, pb = cs.px(e, "padding-bottom") || 0, pl = cs.px(e, "padding-left") || 0, pr = cs.px(e, "padding-right") || 0;
  const H = cs.px(e, "height"), MH = cs.px(e, "min-height"), W = cs.px(e, "width"), MW = cs.px(e, "min-width");
  const svg = [...e.querySelectorAll("svg, img")].map((s) => +(s.getAttribute("height") || 0)).reduce((a, b) => Math.max(a, b), 0);
  const kids = [...e.children].filter((c) => cs.shown(c) && cs.display(c) !== "inline");
  const content = Math.max(vt(e) ? lh : 0, svg);
  let h = H != null ? H : Math.max(MH || 0, content + pt + pb);
  if (kids.length && H == null && /flex|grid|block/.test(disp)) { const kh = kids.map((k) => Math.max(cs.px(k, "height") || 0, cs.px(k, "min-height") || 0, vt(k) ? cs.lineHeight(k) : 0)); const col = /column/.test(cs.value(e, "flex-direction") || "") || disp === "block"; h = Math.max(h, (col ? kh.reduce((a, b) => a + b, 0) : Math.max(...kh, 0)) + pt + pb); }
  if (inline) h = lh;
  const txt = vt(e);
  let w = W != null ? W : MW != null && MW >= 48 ? MW : txt ? 999 : svg + pl + pr;
  const par = cs.parentOf(e); const gt = par && cs.value(par, "grid-template-columns"); const mN = gt && /repeat\(\s*(\d+)/.exec(gt);
  if (mN && +mN[1] >= 6) w = Math.min(w, Math.round((350 - (+mN[1] - 1) * 2) / +mN[1]));
  if (e.matches("input[type=checkbox], input[type=radio]")) { const l = e.closest("label"); h = Math.max(H || 0, MH || 0, 16); w = W != null ? W : 16; if (l) { const lh2 = Math.max(cs.px(l, "min-height") || 0, cs.px(l, "height") || 0, cs.lineHeight(l) + (cs.px(l, "padding-top") || 0) + (cs.px(l, "padding-bottom") || 0)); h = Math.max(h, lh2); w = 380; } }
  // a ::before / ::after hit area (Siphon's 48px extensions): the cascade skips pseudo-elements, so read the app's rule text
  return { h: Math.round(h), w: Math.round(w), inline, src: (cs.cascaded(e)["min-height"] || cs.cascaded(e)["height"] || {}).sel || "" };
}
// a ::before hit area in the CSS for this element (Siphon: applayout.js "48px ::before" rules)
function hitArea(e, h) { const txt = h.__css || (h.__css = [...A.allRoots(h.w.document)].flatMap((r) => [...r.querySelectorAll("style")].map((s) => s.textContent)).join("\n") + (h.w.APPKIT ? h.w.APPKIT.css : "")); for (const m of txt.matchAll(/([^{}]+)::?(before|after)\s*\{([^}]*)\}/g)) { if (!/(min-)?height\s*:\s*(4[8-9]|[5-9]\d)px|inset\s*:\s*-/.test(m[3])) continue; for (const sel of m[1].split(",")) { const s = sel.trim().replace(/::?(before|after).*$/, ""); try { if (s && e.matches(s)) return true; } catch (x) {} } } return false; }
// glued words in a name from content: two inline parts with letters on both sides and no space between, where the screen
// shows a gap (a margin or a block) — Chromium reads them as one word
function glued(e, cs) {
  const out = []; let prev = null;
  const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) { const t = c.textContent; if (!t.trim()) { if (/\s/.test(t)) prev = " "; continue; } if (prev && prev !== " " && /[\p{L}\p{N})]$/u.test(prev.t) && /^[\p{L}\p{N}(~]/u.test(t) && prev.node !== c.parentNode) out.push(`"${prev.t.slice(-12)}|${t.trim().slice(0, 14)}"`); prev = { t, node: c.parentNode }; } else if (c.nodeType === 1) { if (c.getAttribute("aria-hidden") === "true" || /^(STYLE|SCRIPT)$/.test(c.tagName) || (!cs.shown(c) && !/\b(vh|k-vh)\b/.test(String(c.className)))) continue; const d = cs.display(c) || "inline"; const pd = cs.display(n) || ""; const blk = !/^inline/.test(d) || /flex|grid/.test(pd); if (blk) prev = " "; walk(c); if (blk) prev = " "; } } };
  walk(e); return out;
}
function front(h, cs) { const ms = A.modals(h.w.document, cs); return ms[ms.length - 1] || null; }
function titleOf(h, cs, fr) {
  const sel = ".k-sheet-title, .mtitle, h1, h2, [role=heading], .k-title, .tptitle";
  const s = fr ? [...fr.querySelectorAll(sel)].find((x) => cs.shown(x)) : A.qDeep(h.w.document, ".k-bar .k-title, h1").filter((x) => cs.shown(x) && !A.hiddenFromAT(x, cs)).pop();
  const lab = fr && (fr.getAttribute("aria-label") || (fr.getAttribute("aria-labelledby") && (fr.getRootNode().getElementById(fr.getAttribute("aria-labelledby")) || {}).textContent));
  return ((s ? A.vtext(s, cs) : "") || lab || (fr ? A.vtext(fr, cs).slice(0, 30) : "?")).slice(0, 50);
}
async function go(h, app, rt) {
  const [kind, a] = rt.split(":");
  const tabs = A.qDeep(h.w.document, ".k-nav .k-tab"); const ti = ["main", "today", "log", "money", "more"].indexOf(kind);
  if (ti >= 0) { if (!tabs[ti]) throw new Error("no tab " + kind); tabs[ti].click(); await tick(220); return; }
  if (tabs[0]) { tabs[0].click(); await tick(150); }
  const click = async (sel, ms = 260) => { const e = A.qDeep(h.w.document, sel)[0]; if (!e) throw new Error("nothing at " + sel); e.click(); await tick(ms); };
  if (kind === "menu") return click(MENU[app]);
  if (kind === "add") return click(ADD[app]);
  if (kind === "logsheet") return click(LOG[app]);
  if (kind === "search") return click(SEARCH[app]);
  if (kind === "detail") return click(OPEN[app], 320);
  if (kind === "detail2") { const e = A.qDeep(h.w.document, OPEN[app])[1]; if (!e) throw new Error("no 2nd item"); e.click(); await tick(320); return; }
}
function candidates(h, cs) {
  const fr = front(h, cs);
  return A.qDeep(h.w.document, "button, [role=button], a[href], summary, [role=tab], [role=menuitem], [role=menuitemradio], [role=option], [role=radio]").filter((e) => cs.shown(e) && !A.hiddenFromAT(e, cs) && !e.disabled && (!fr || A.within(e, fr)) && !e.closest(".k-nav") && !e.matches(".k-fab, #toastact, #toastgo"));
}
const labelOf = (e, cs) => (e.getAttribute("aria-label") || A.vtext(e, cs) || e.getAttribute("title") || "").replace(/\s+/g, " ").trim().slice(0, 60);
async function tapStep(h, step) {
  const cs = cascadeFor(h, { zoom: ZOOM }); const all = candidates(h, cs); const e = all.filter((x) => (step.re ? step.re.test(labelOf(x, cs)) : labelOf(x, cs) === step.t))[step.k || 0];
  if (!e) return false; e.click(); await tick(260); return true;
}
function targetsOf(h, cs) {
  const cnt = {}; return candidates(h, cs).map((e) => { const t = labelOf(e, cs); const k = (cnt[t] = (cnt[t] || 0) + 1) - 1; return { t, k }; }).filter((x) => x.t && !SKIP.test(x.t.replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, "")));
}
async function check(h, app, pathStr, acc) {
  const cs = cascadeFor(h, { zoom: ZOOM });
  const fr = front(h, cs);
  const title = titleOf(h, cs, fr);
  const selTab = A.qDeep(h.w.document, '[role=tab][aria-selected="true"], .k-tabs [aria-pressed="true"], [data-kdtab][aria-selected="true"]').filter((x) => cs.shown(x) && (!fr || A.within(x, fr)) && !x.closest(".k-nav")).map((x) => A.vtext(x, cs))[0];
  const navSel = A.qDeep(h.w.document, '.k-nav [aria-selected="true"], .k-nav [aria-current="page"]').map((x) => A.vtext(x, cs).split(",")[0])[0];
  const key = `${fr ? "sheet" : "page " + (navSel || "")}:${title}${selTab ? " · " + selTab : ""}`;
  if (acc.seen.has(key)) return null;
  acc.seen.add(key);
  const tr = A.tree(h.w.document, cs);
  const sc = { key, path: pathStr, items: tr.items.length, top: fr ? A.describe(fr) : null, issues: [] };
  const I = (kind, msg) => sc.issues.push({ kind, msg });
  // the reading order
  acc.trees.push(`\n### ${key}   (path: ${pathStr})${fr ? `  [modal ${A.describe(fr)} "${fr.getAttribute("aria-label") || ""}"]` : ""}`);
  for (const it of tr.items) acc.trees.push(`  ${it.nested ? "NESTED " : ""}${A.say(it)}`);
  if (fr) { const nm = A.nameOf(fr, cs).n || (fr.getAttribute("aria-labelledby") && A.vtext(fr.getRootNode().getElementById(fr.getAttribute("aria-labelledby")) || fr, cs)); if (!nm) I("dialog-noname", A.describe(fr)); }
  const names = {};
  for (const it of tr.items) {
    if (it.role === "heading" && it.how === "contents") { const g = glued(it.e, cs); if (g.length) I("glued-heading", `${A.describe(it.e)} heading "${it.name.slice(0, 70)}": ${g.join(", ")}`); }
    if (!A.CONTROL.has(it.role)) continue;
    const id = A.describe(it.e);
    if (it.nested) I("nested", `${id} "${it.name}" inside another control`);
    if (!it.name) I("noname", `${it.role} ${id}`);
    else if (it.how === "placeholder-only") I("placeholder-only", `${id} "${it.name}"`);
    else if (A.EMOJI_ONLY.test(it.name)) I("symbol-name", `${id} "${it.name}"`);
    if (it.how === "contents" && it.role !== "heading") { const g = glued(it.e, cs); if (g.length) I("glued", `${id} name "${it.name.slice(0, 70)}": ${g.join(", ")}`); }
    if (it.name) (names[it.name.toLowerCase()] = names[it.name.toLowerCase()] || []).push(id);
    // label in name (WCAG 2.5.3): a control with an aria-label whose visible words aren't in it can't be spoken to by
    // Voice Access / Voice Control ("tap <what you see>"), and a reader says other words than the screen shows
    if ((it.how === "aria-label" || it.how === "labelledby") && !/^(SELECT|INPUT|TEXTAREA)$/.test(it.e.tagName)) { const norm = (x) => x.toLowerCase().replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, " ").replace(/[^\p{L}\p{N}%$.]+/gu, " ").replace(/\s+/g, " ").trim(); const c = it.e.cloneNode(true); const vis = norm(A.vtext(it.e, { shown: (x) => cs.shown(x), display: (x) => cs.display(x) }) || ""); const lab = norm(it.name);
      if (vis && vis.length > 1 && !lab.includes(vis)) { const vw = vis.split(" ").filter((x) => x.length > 1); const miss = vw.filter((x) => !lab.split(" ").includes(x)); if (miss.length) I("label-not-in-name", `${id} shows "${vis.slice(0, 50)}" but is named "${it.name.slice(0, 60)}" (missing: ${miss.slice(0, 6).join(" ")})`); } }
    // keyboard: role given but not focusable
    if (it.e.tabIndex < 0 && !it.e.disabled && !/^(INPUT|SELECT|TEXTAREA|BUTTON|A|SUMMARY)$/.test(it.e.tagName)) I("not-focusable", `${it.role} ${id} "${it.name.slice(0, 40)}" has no tabindex: a keyboard can't reach it`);
    if (it.e.tabIndex < 0 && /^(BUTTON|INPUT|SELECT|TEXTAREA|A)$/.test(it.e.tagName) && it.e.getAttribute("tabindex") === "-1") I("tabindex-1", `${it.role} ${id} "${it.name.slice(0, 40)}" has tabindex=-1`);
    // tap target
    const t = tapOf(it.e, cs);
    if (it.e.matches(".k-bar-m")) { I("small-known", "Money chart month bars (accepted in docs/launch/notes/a11y.md: 28-30px, the table has the same months)"); continue; }
    if (!t.inline && (t.h < 47.5 || t.w < 47.5) && !hitArea(it.e, h)) I("small", `${id} ${t.w >= 999 ? "text" : t.w}x${t.h} "${it.name.slice(0, 30)}" (size from: ${t.src.slice(0, 70) || "content"})`);
    if (t.inline && t.h < 44 && !hitArea(it.e, h)) I("small-inline", `${id} inline, ${t.h}px tall "${it.name.slice(0, 30)}"`);
  }
  for (const [n, ids] of Object.entries(names)) if (ids.length >= 3 && !/^(edit|✏️|delete|remove|more|open|change)$/.test(n)) I("dup-name", `${ids.length} controls named "${n}"`);
  // taps that a keyboard / reader can't reach as a control
  for (const e of A.qDeep(h.w.document, TAPPY)) {
    if (!cs.shown(e) || A.hiddenFromAT(e, cs) || (fr && !A.within(e, fr)) || e.matches(INTER) || e.closest("button, a[href], [role=button], [role=tab], [role=menuitem], label")) continue;
    if (/^(FORM|OPTION|svg|SVG|INPUT|SELECT|TEXTAREA|BODY|HTML)$/.test(e.tagName) || e.matches("[role=tablist], [role=group], [role=dialog], nav, .k-nav")) continue;
    if (e.getAttribute("role") && A.CONTROL.has(e.getAttribute("role"))) continue;
    // a container whose data-* only scopes the buttons inside it is fine: only flag one with text of its own and no control inside
    if (e.querySelector(INTER)) continue;
    I("tap-no-role", `${A.describe(e)} "${A.vtext(e, cs).slice(0, 40)}"`);
  }
  // reading order against what the screen shows: CSS order / reversed rows around controls
  for (const e of A.qDeep(h.w.document, "*")) { if (!cs.shown(e) || (fr && !A.within(e, fr))) continue; const o = cs.value(e, "order"); const fd = cs.value(e, "flex-direction") || ""; if ((o && o !== "0" && e.matches(INTER + ", :has(button)")) || (/reverse/.test(fd) && e.querySelector("button, input, a"))) I("order", `${A.describe(e)} order=${o || 0} flex-direction=${fd}`); }
  // contrast
  const seenTxt = new Set();
  for (const e of A.qDeep(h.w.document, "*")) {
    if (/^(STYLE|SCRIPT|svg|path|SVG|OPTION|HTML|HEAD|TITLE)$/.test(e.tagName) || e.closest("svg")) continue; // (SVG text is painted with fill: the label previews)
    if (fr && !A.within(e, fr) && !e.closest(".k-nav, #toast, .k-toast")) continue;
    const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").trim();
    if (!own || !/[\p{L}\p{N}]/u.test(own)) continue;
    if (!cs.shown(e) || /\b(vh|k-vh)\b/.test(String(e.className)) || e.closest(".vh, .k-vh")) continue;
    if (e.closest("[disabled], [aria-disabled=true]")) continue;
    if (e.closest("#toast.hidden, .k-toast.hidden")) continue;
    const r = C.textContrast(e, cs);
    if (r.image || r.unknown) continue;
    if (r.ratio + 1e-9 < r.need) { const k = `${r.fg}/${r.bg}/${own.slice(0, 20)}`; if (seenTxt.has(k)) continue; seenTxt.add(k); I("contrast", `${r.ratio.toFixed(2)}:1 < ${r.need} "${own.slice(0, 40)}" ${r.fg} on ${r.bg}, ${r.fs.toFixed(0)}px/${r.fw}${r.opacity < 1 ? ` opacity ${r.opacity.toFixed(2)}` : ""}${r.grad ? " (gradient: worst stop)" : ""} <${A.describe(e)}> color from "${((cs.cascaded(e).color || {}).sel || "inherited").slice(0, 60)}", fill from <${r.from && r.from[0] ? A.describe(r.from[0]) : "page"}>`); }
    acc.pairs[`${r.fg} on ${r.bg}`] = Math.min(acc.pairs[`${r.fg} on ${r.bg}`] || 99, r.ratio);
  }
  // axe-core
  if (!NOAXE) {
    if (!h.w.axe) h.w.eval(AXE);
    try {
      const res = await h.w.axe.run(fr || h.w.document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] }, rules: Object.fromEntries(LAYOUT_RULES.map((r) => [r, { enabled: false }])), resultTypes: ["violations"], elementRef: true });
      for (const v of res.violations) for (const n of v.nodes) { const el = n.element; if (el && el.nodeType === 1 && (!cs.shown(el) || A.hiddenFromAT(el, cs))) continue; I("axe:" + v.id, `${el ? A.describe(el) : n.target.join(" ")} ${(n.failureSummary || "").split("\n").slice(1, 2).join(" ").trim().slice(0, 120)}`); }
    } catch (e) { I("axe-error", e.message.slice(0, 120)); }
  }
  // toast text now showing (and what it is in)
  for (const id of ["toasttext", "toastmsg", "toast"]) { const te = h.w.document.getElementById(id); const tx = te && te.textContent.trim(); if (tx && te.closest && !te.closest(".hidden")) { acc.toasts.push(`${pathStr}: "${tx.slice(0, 120)}"`); break; } }
  acc.screens.push(sc);
  return sc;
}
async function replay(app, rt, steps) {
  const h = await BOOT[app]({ scheme: SCHEME });
  await go(h, app, rt);
  for (const s of steps) { if (!(await tapStep(h, s))) { h.w.close(); return null; } }
  return h;
}
async function run(app) {
  const acc = { seen: new Set(), screens: [], trees: [], toasts: [], log: [], pairs: {} };
  const roots = ["main", "today", "log", "money", "more", "menu", "add", "logsheet", "search", "detail", "detail2"];
  // --extra: the More pages the skip list leaves out (their names hold words like backup, restore, send, archive, print), one more tap under each
  const EXTRA = { siphon: [/^Siphon Pro/, /^Backup & Restore/, /^Import From A Spreadsheet/, /^Help & Feedback/], corkbark: [/^Corkbark Pro/, /^Archived Animals/, /^Pet Sitter Sheet/, /^Backup & Restore/, /^Send Feedback/], leaflitter: [/^Pro\b/, /^Pet Sitter Sheet/, /^Export CSV/, /^Save A Backup/, /^Daily Reminder/, /^Away Mode/, /^Species Guide/, /^Add Supply/, /^Maintenance Days/, /^(Help|Send Feedback|Report)/, /^Backup/, /^Cloud Backup/, /^Restore/] };
  const queue = process.argv.includes("--extra") ? EXTRA[app].map((re) => ({ rt: "more", steps: [{ t: re.source, re, k: 0 }] })) : roots.map((rt) => ({ rt, steps: [] }));
  let boots = 0; const t0 = Date.now();
  while (queue.length) {
    const job = queue.shift(); let h;
    try { h = await replay(app, job.rt, job.steps); boots++; } catch (e) { acc.log.push(`${job.rt} ${job.steps.map((s) => s.t).join(" → ")}: ${e.message}`); continue; }
    if (!h) { acc.log.push(`gone: ${job.rt} ${job.steps.map((s) => s.t).join(" → ")}`); continue; }
    const pathStr = [job.rt, ...job.steps.map((s) => s.t + (s.k ? `#${s.k + 1}` : ""))].join(" → ");
    let sc = null; try { sc = await check(h, app, pathStr, acc); } catch (e) { acc.log.push(`${pathStr}: check ${e.stack.split("\n").slice(0, 2).join(" ")}`); }
    if (sc && job.steps.length < DEPTH) { const cs = cascadeFor(h); const ts = targetsOf(h, cs).slice(0, job.steps.length ? Math.ceil(DEEP / 2) : (/^(more|menu|money)$/.test(job.rt) ? 2 * DEEP : DEEP)); for (const t of ts) queue.push({ rt: job.rt, steps: [...job.steps, t] }); }
    h.w.close();
    if (Date.now() - t0 > 17 * 60e3) { acc.log.push(`time limit: ${queue.length} left`); break; }
  }
  acc.boots = boots; acc.ms = Date.now() - t0;
  return acc;
}
(async () => {
  for (const app of APPS.length ? APPS : ["siphon", "corkbark", "leaflitter"]) {
    const r = await run(app);
    const tag = (ZOOM !== 1 ? `-zoom${ZOOM}` : "") + (SCHEME !== "dark" ? `-${SCHEME}` : "") + (process.argv.includes("--extra") ? "-extra" : "");
    const by = {}; for (const s of r.screens) for (const i of s.issues) (by[i.kind] = by[i.kind] || new Map()).set(i.msg, (by[i.kind].get(i.msg) || []).concat(s.key));
    const lines = [`${app}: ${r.screens.length} screens, ${r.boots} boots, ${Math.round(r.ms / 1000)}s, ${r.log.length} notes`, ""];
    for (const [k, m] of Object.entries(by).sort()) { lines.push(`== ${k} (${m.size} distinct)`); for (const [msg, ks] of m) lines.push(`  ${msg}    ← ${ks.length} screen(s): ${ks.slice(0, 3).join(" | ")}${ks.length > 3 ? " …" : ""}`); }
    lines.push("", "== screens", ...r.screens.map((s) => `  ${s.key}  (${s.items} items, ${s.issues.length} issues)  path: ${s.path}`));
    lines.push("", "== toasts seen", ...[...new Set(r.toasts)].map((x) => "  " + x), "", "== notes", ...r.log.map((x) => "  " + x));
    fs.writeFileSync(path.join(OUT, `crawl-${app}${tag}.txt`), lines.join("\n") + "\n");
    fs.writeFileSync(path.join(OUT, `tree-${app}${tag}.txt`), r.trees.join("\n") + "\n");
    console.log(lines[0]);
  }
  process.exit(0);
})();
