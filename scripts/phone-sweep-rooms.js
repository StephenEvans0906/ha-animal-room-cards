// Phone-conditions layout sweep for Corkbark (apps/reptile) and Leaflitter (apps/isopod): every screen, sheet and popup
// under phone conditions a plain browser check misses: status bar and camera cutout, gesture bar and Samsung taskbar,
// keyboard up then closed, small/folded/unfolded/landscape sizes, 2x text with 40-character names, long popups scrolled
// with a toast showing, empty and heavy (60 records) data, Android Back. Writes a screenshot per scene and condition plus
// report.json / report.md listing inset overlaps, tap targets under 48px or covered, low contrast, toasts over buttons,
// the page showing beside a popup, keyboard jumps and Back problems.
//   node scripts/phone-sweep-rooms.js <corkbark|leaflitter> <out dir> [--quick] [--only name,name] [--conds base,big]
// Insets come the way the Android shells pass them: --sat/--sab/--sal/--sar on <html> (both apps read the larger of these
// and env(safe-area-inset-*)). Builds the app's www first (apps/reptile/scripts/configure.js, apps/isopod/scripts/build.js).
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), http = require("http"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
const APP = process.argv[2], OUT = path.resolve(process.argv[3] || path.join(require("os").tmpdir(), `sweep-${APP}`));
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const QUICK = process.argv.includes("--quick"), ONLY = (arg("--only") || "").split(",").filter(Boolean), CONDS = (arg("--conds") || "").split(",").filter(Boolean);
if (!["corkbark", "leaflitter"].includes(APP)) { console.error("usage: node scripts/phone-sweep-rooms.js <corkbark|leaflitter> <out dir> [--quick] [--only a,b] [--conds base,big]"); process.exit(2); }
const WWW = APP === "corkbark" ? path.join(ROOT, "apps/reptile/www") : path.join(ROOT, "apps/isopod/www");
cp.execFileSync(process.execPath, [path.join(ROOT, APP === "corkbark" ? "apps/reptile/scripts/configure.js" : "apps/isopod/scripts/build.js")], { stdio: "ignore" });

// ---------- conditions ----------
// t/b/l/r: the insets the shell passes (status bar, gesture bar 24 / 3-button 48 / Samsung taskbar 70, cutout in landscape)
const CONDITIONS = [
  { tag: "base", width: 412, height: 915, t: 32, b: 24, l: 0, r: 0, full: true },          // Pixel-ish, gesture bar
  { tag: "small", width: 360, height: 740, t: 24, b: 48, l: 0, r: 0 },                     // small phone, 3-button bar
  { tag: "fold", width: 344, height: 882, t: 40, b: 24, l: 0, r: 0 },                      // Z Fold folded (cover screen)
  { tag: "unfold", width: 884, height: 1104, t: 32, b: 70, l: 0, r: 0 },                   // Z Fold open, Samsung taskbar
  { tag: "land", width: 1104, height: 884, t: 24, b: 70, l: 36, r: 0 },                    // open fold landscape, cutout left
  { tag: "big", width: 360, height: 740, t: 24, b: 48, l: 0, r: 0, text: 2, long: true },  // 2x text, 40-char names
  { tag: "heavy", width: 412, height: 915, t: 48, b: 70, l: 0, r: 0, heavy: true },        // 60 records, tall status bar, taskbar
];
const LONG = "Sample: Montgomery Bartholomew Fitzgerald III".slice(0, 48); // "Sample: " + 40 characters
const LONGSP = "Northern Blue-Tongued Skink (Tiliqua Scincoides)"; // 40+ characters

// ---------- serve www ----------
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp", ".jpg": "image/jpeg" };
function serve() {
  return new Promise((res) => {
    const s = http.createServer((q, r) => {
      const p = path.join(WWW, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
      if (!p.startsWith(WWW) || !fs.existsSync(p)) { r.writeHead(404); r.end(); return; }
      r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r);
    }).listen(0, "127.0.0.1", () => res(s));
  });
}

// ---------- in the page, before the app: a phone shell stand-in (Capacitor plugins, Back, insets, a fixed clock) ----------
const INIT = String.raw`(() => {
  const C = window.__sweepCond || {};
  const RD = Date, fixed = new RD("2026-12-24T10:00:00").getTime(), t0 = RD.now();
  window.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  window.__now = () => Date.now();
  const FSK = "__sweepfs/";
  const fsGet = (p) => localStorage.getItem(FSK + p), fsSet = (p, d) => localStorage.setItem(FSK + p, d);
  const backs = (window.__sweepBacks = []);
  window.__sweepExit = 0;
  window.__noDownload = true;
  window.open = () => null;
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {
    Filesystem: {
      async readFile({ path: p }) { const d = fsGet(p); if (d == null) throw new Error("File does not exist"); return { data: d }; },
      async writeFile({ path: p, data, directory }) { if (directory === "CACHE") return { uri: "file:///cache/" + p }; fsSet(p, data); return { uri: p }; },
      async deleteFile({ path: p }) { localStorage.removeItem(FSK + p); },
      async readdir({ path: p }) { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(FSK + p + "/")) out.push({ name: k.slice((FSK + p + "/").length) }); } return { files: out }; },
      async stat({ path: p }) { if (fsGet(p) == null) throw new Error("File does not exist"); return { mtime: Date.now(), type: "file" }; }, async mkdir() {},
    },
    Share: { async share() { window.__sweepShared = (window.__sweepShared || 0) + 1; return {}; } },
    LocalNotifications: { async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; }, async cancel() {}, async schedule() { return {}; }, async getPending() { return { notifications: [] }; } },
    App: { addListener(ev, fn) { if (ev === "backButton") backs.push(fn); return { remove() {} }; }, async exitApp() { window.__sweepExit++; }, async minimizeApp() { window.__sweepExit++; } },
    Keyboard: null,
  } };
  const apply = () => { const s = document.documentElement.style;
    s.setProperty("--sat", (C.t || 0) + "px"); s.setProperty("--sab", (C.b || 0) + "px"); s.setProperty("--sal", (C.l || 0) + "px"); s.setProperty("--sar", (C.r || 0) + "px");
    if (C.text) { s.webkitTextSizeAdjust = C.text * 100 + "%"; s.textSizeAdjust = C.text * 100 + "%"; } };
  if (document.documentElement) apply(); else new MutationObserver((m, o) => { if (document.documentElement) { o.disconnect(); apply(); } }).observe(document, { childList: true });
})();`;

// ---------- in the page: the checks ----------
const AUDIT = String.raw`window.__sweepAudit = function (opts = {}) {
  const C = window.__sweepCond, W = innerWidth, H = innerHeight, out = [];
  const add = (kind, el, msg) => out.push({ kind, el: el ? label(el) : "", msg });
  function label(el) { const t = (el.getAttribute && (el.getAttribute("aria-label") || el.getAttribute("title"))) || (el.textContent || el.value || "").trim().replace(/\s+/g, " "); return el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "") + (t ? ' "' + t.slice(0, 40) + '"' : ""); }
  // every element, through shadow roots
  const all = []; (function walk(n) { for (const c of n.children || []) { all.push(c); if (c.shadowRoot) walk(c.shadowRoot); walk(c); } })(document);
  const hitAt = (x, y) => { let r = document, e = null; for (let i = 0; i < 8; i++) { const h = r.elementFromPoint(x, y); if (!h || h === e) break; e = h; if (h.shadowRoot) r = h.shadowRoot; else break; } return e; };
  const within = (a, b) => { for (let n = a; n; n = n.parentNode || n.host) if (n === b) return true; return false; };
  const cs = (e) => getComputedStyle(e);
  const shown = (e) => { const s = cs(e); return s.display !== "none" && s.visibility !== "hidden" && +s.opacity > 0.05; };
  // the part of an element its scrolling ancestors and the window let through
  function visRect(e) {
    const r = e.getBoundingClientRect(); let x1 = r.left, y1 = r.top, x2 = r.right, y2 = r.bottom;
    for (let n = e.parentNode || e.host; n && n.nodeType === 1 || (n && n.host); n = n.parentNode || n.host) {
      if (!n.getBoundingClientRect) continue; const s = cs(n);
      if (s.overflowX !== "visible" || s.overflowY !== "visible" || s.clipPath !== "none") { const p = n.getBoundingClientRect(); x1 = Math.max(x1, p.left); y1 = Math.max(y1, p.top); x2 = Math.min(x2, p.right); y2 = Math.min(y2, p.bottom); }
      if (s.position === "fixed") break;
    }
    x1 = Math.max(x1, 0); y1 = Math.max(y1, 0); x2 = Math.min(x2, W); y2 = Math.min(y2, H);
    return x2 - x1 > 0.5 && y2 - y1 > 0.5 ? { x1, y1, x2, y2 } : null;
  }
  // the top layer: the topmost open popup (and the toast), else the page
  // (a popup: a known popup class, a dialog, or anything fixed that covers the screen, like a photo-source sheet's backdrop)
  const isOverlay = (e) => { if (!e.matches || !shown(e)) return false; const r = e.getBoundingClientRect(); if (!r.height) return false; if (e.matches(".overlay, .modal-bg, #sitterov, [role=dialog]")) return true; return cs(e).position === "fixed" && r.width >= W - 2 && r.height >= H - 2 && e.id !== "toast"; };
  const overlays = all.filter((e) => isOverlay(e) && !all.some((p) => p !== e && isOverlay(p) && within(e, p)));
  const toast = all.find((e) => e.id === "toast" && !e.classList.contains("hidden") && shown(e));
  const top = overlays.length ? overlays.reduce((a, b) => (+cs(b).zIndex || 0) >= (+cs(a).zIndex || 0) ? b : a) : null;
  const inLayer = (e) => !top || within(e, top) || (toast && within(e, toast));
  // the scroller an element moves with, and whether it can still move it up (out from under a bottom bar)
  const scrollerOf = (e) => { for (let n = e.parentNode || e.host; n && n.nodeType === 1 || (n && n.host); n = n.parentNode || n.host) { if (!n.getBoundingClientRect) continue; const s = cs(n); if (s.position === "fixed" && !(n.scrollHeight > n.clientHeight + 2)) return null; if (/auto|scroll/.test(s.overflowY) && n.scrollHeight > n.clientHeight + 2) return n; } return document.scrollingElement; };
  // (a sticky or fixed part between it and its scroller never moves: a sticky Save row stays where it is)
  const stuck = (e, sc) => { for (let n = e; n && n !== sc && n.nodeType === 1; n = n.parentNode || n.host) { const p = cs(n).position; if (p === "sticky" || p === "fixed") return true; } return false; };
  const canDown = (e) => { const sc = scrollerOf(e); return !!sc && !stuck(e, sc) && sc.scrollTop + sc.clientHeight < sc.scrollHeight - 2; };
  const canUp = (e) => { const sc = scrollerOf(e); return !!sc && sc.scrollTop > 2; };
  const fixedOf = (h) => { for (let n = h; n && n.nodeType === 1; n = n.parentNode || n.host) { const p = cs(n).position; if (p === "fixed" || p === "sticky") return n; } return null; };
  const TAP = "button, a[href], input:not([type=hidden]):not([type=file]), select, textarea, [role=button], [role=tab], [data-act]:not(.overlay):not(div.sheet):not(main):not(section):not(form)";
  const taps = all.filter((e) => e.matches && e.matches(TAP) && !e.disabled && shown(e) && inLayer(e) && !(e.classList && e.classList.contains("vh")) && e.getAttribute("aria-hidden") !== "true" && !e.closest(".hidden") && !(e.closest("details:not([open])") && !e.matches("summary, summary *")));
  const bands = [["status bar", 0, 0, W, C.t], ["bottom bar", 0, H - C.b, W, H], ["left cutout", 0, 0, C.l, H], ["right cutout", W - C.r, 0, W, H]].filter((b) => b[3] - b[1] > 0 && b[4] - b[2] > 0);
  let nTap = 0;
  for (const e of taps) {
    const v = visRect(e); if (!v) continue;
    const r = e.getBoundingClientRect();
    // cut off at the side (Dec 30 2026: Corkbark's photo view Delete ran past the screen edge and nothing flagged it); a
    // sideways-scrolling row of chips is meant to run past the edge
    if (v.x2 - v.x1 < r.width - 2) { let row = false; for (let n = e.parentNode || e.host; n && n.nodeType === 1; n = n.parentNode || n.host) { const ox = cs(n).overflowX, oy = cs(n).overflowY; if ((ox === "auto" || ox === "scroll") && ((oy !== "auto" && oy !== "scroll") || (cs(n).display.includes("flex") && cs(n).flexWrap === "nowrap" && cs(n).flexDirection === "row")) && n.scrollWidth > n.clientWidth + 1) { row = true; break; } } if (!row) add("cut off", e, "only " + Math.round(v.x2 - v.x1) + " of " + Math.round(r.width) + "px wide shows"); }
    // a checkbox or radio's tap area is its label row
    const lab = e.matches("input[type=checkbox], input[type=radio]") ? e.closest("label") : null;
    const rr = lab ? lab.getBoundingClientRect() : r;
    const cx = (v.x1 + v.x2) / 2, cy = (v.y1 + v.y2) / 2, hit = hitAt(cx, cy);
    const mine = hit && (within(hit, e) || (lab && within(hit, lab)) || (e.id && hit.closest && hit.closest('label[for="' + e.id + '"]')));
    if (!mine) {
      // under a fixed or sticky bar is fine while scrolling can bring it out
      const fx = hit && fixedOf(hit), below = cy > H / 2;
      if (fx && !within(e, fx) && (below ? canDown(e) : canUp(e))) continue;
      if (toast && hit && within(hit, toast) && !top && !(cs(e).position === "fixed")) continue; // a page under the passing toast (a popup's own buttons are checked below)
      if ((v.y2 - v.y1) >= Math.min(r.height, 20) && (v.x2 - v.x1) >= Math.min(r.width, 20)) add("covered", e, "center covered by " + (hit ? label(hit) : "nothing"));
      continue;
    }
    nTap++;
    if (Math.round(rr.height) < 48 || Math.round(rr.width) < 48) { if (!(e.tagName === "A" && cs(e).display === "inline")) add("small", e, Math.round(rr.width) + "x" + Math.round(rr.height)); }
    for (const [bn, bx1, by1, bx2, by2] of bands) {
      const ix1 = Math.max(v.x1, bx1), iy1 = Math.max(v.y1, by1), ix2 = Math.min(v.x2, bx2), iy2 = Math.min(v.y2, by2);
      if (ix2 - ix1 > 1 && iy2 - iy1 > 1) { if (bn === "bottom bar" && canDown(e)) continue; const h = hitAt((ix1 + ix2) / 2, (iy1 + iy2) / 2); if (h && within(h, e)) add("inset", e, "under the " + bn + " (" + Math.round(iy2 - iy1) + "px)"); }
    }
    if (toast && !within(e, toast) && (top || cs(e).position === "fixed")) { const t = toast.getBoundingClientRect(); if ((t.top > H / 2 ? canDown(e) : canUp(e)) && cs(e).position !== "fixed") continue; if (Math.min(v.x2, t.right) - Math.max(v.x1, t.left) > 2 && Math.min(v.y2, t.bottom) - Math.max(v.y1, t.top) > 2) add("toast", e, "toast covers it"); }
  }
  // text under the status bar / bottom bar / cutout (scrolled content showing through), and contrast
  const parse = (c) => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
  const lum = ([r, g, b]) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const over = (f, b) => [0, 1, 2].map((i) => f[i] * f[3] + b[i] * (1 - f[3])).concat(1);
  // the background behind an element: its ancestors' colors (gradients: their darkest and lightest stops), composited
  function bgs(e) {
    const layers = [];
    for (let n = e; n; n = n.parentNode || n.host) {
      if (!n.nodeType || n.nodeType !== 1) continue; const s = cs(n);
      if (/url\(/.test(s.backgroundImage)) return null; // a photo: can't tell
      const g = s.backgroundImage !== "none" ? (s.backgroundImage.match(/rgba?\([^)]+\)/g) || []).map(parse) : [];
      const c = parse(s.backgroundColor);
      if (g.length) layers.push(g); else if (c && c[3] > 0) layers.push([c]);
      if ((g.length && g.every((x) => x[3] >= 0.95)) || (c && c[3] >= 0.95 && !g.length)) break;
    }
    let res = [[255, 255, 255, 1]]; // the page's white if nothing paints
    for (let i = layers.length - 1; i >= 0; i--) { const nx = []; for (const b of res) for (const f of layers[i]) nx.push(over(f, b)); res = nx.slice(0, 16); }
    return res;
  }
  const texts = all.filter((e) => shown(e) && inLayer(e) && !(e.closest("details:not([open])") && !e.closest("summary")) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && !e.closest("svg"));
  const seenC = new Set();
  for (const e of texts) {
    const v = visRect(e); if (!v) continue;
    for (const [bn, bx1, by1, bx2, by2] of bands) {
      const ix1 = Math.max(v.x1, bx1), iy1 = Math.max(v.y1, by1), ix2 = Math.min(v.x2, bx2), iy2 = Math.min(v.y2, by2);
      if (ix2 - ix1 > 1 && iy2 - iy1 > 2) { if (bn === "bottom bar" && canDown(e)) continue; if (taps.includes(e) || taps.some((t) => within(e, t))) continue; const h = hitAt((ix1 + ix2) / 2, (iy1 + iy2) / 2); if (h && within(h, e)) add("inset", e, "text under the " + bn + " (" + Math.round(iy2 - iy1) + "px)"); }
    }
    const h = hitAt((v.x1 + v.x2) / 2, (v.y1 + v.y2) / 2); if (!h || !(within(h, e) || within(e, h))) continue;
    const s = cs(e), f = parse(s.color); if (!f) continue;
    const op = [...(function* () { for (let n = e; n && n.nodeType === 1; n = n.parentNode || n.host) yield +cs(n).opacity; })()].reduce((a, b) => a * b, 1);
    if (op < 0.75 || e.closest("[disabled], [aria-disabled=true], .disabled, :disabled")) continue; // dimmed on purpose (disabled)
    const B = bgs(e); if (!B) continue;
    const px = parseFloat(s.fontSize), large = px >= 24 || (px >= 18.66 && +s.fontWeight >= 700);
    const fc = [f[0], f[1], f[2], f[3] * 1];
    const worst = Math.min(...B.map((b) => ratio(over(fc, b), b)));
    const need = large ? 3 : 4.5;
    if (worst < need - 0.05) { const k = label(e) + s.color; if (!seenC.has(k)) { seenC.add(k); add("contrast", e, worst.toFixed(2) + ":1 (needs " + need + ") " + s.color + " on " + B.map((b) => "rgb(" + b.slice(0, 3).map(Math.round).join(",") + ")").slice(0, 2).join("/")); } }
  }
  // a popup is open: the page must not show around it (backdrop covers the whole screen, the inset areas too)
  if (top) {
    const pts = [[W / 2, 1], [W / 2, H - 1], [1, H / 2], [W - 1, H / 2], [2, 2], [W - 2, H - 2], [W / 2, C.t / 2 || 1], [W / 2, H - (C.b / 2 || 1)]];
    for (const [x, y] of pts) { const h = hitAt(x, y); if (h && !within(h, top) && !(toast && within(h, toast))) add("peek", h, "page shows beside the popup at " + Math.round(x) + "," + Math.round(y)); }
  } else {
    // sticky/fixed bars: what scrolls under them stays hidden, the status bar area included
    for (const [x, y] of [[W / 2, Math.max(1, C.t / 2)], [W / 2, H - Math.max(1, C.b / 2)]]) {
      const h = hitAt(x, y); if (!h) continue; let fixed = null;
      for (let n = h; n && n.nodeType === 1; n = n.parentNode || n.host) { const p = cs(n).position; if (p === "fixed" || p === "sticky") { fixed = n; break; } }
      if (!fixed && document.documentElement.scrollHeight > H + 4 && h !== document.body && h !== document.documentElement) add("inset", h, "content scrolls visibly under the " + (y < H / 2 ? "status bar" : "bottom bar") + " area");
      else if (fixed) { const B = bgs(fixed); const c = parse(cs(fixed).backgroundColor); if (c && c[3] < 0.85 && !/blur/.test(cs(fixed).backdropFilter || "")) add("inset", fixed, "bar background lets content show through (alpha " + c[3] + ")"); }
    }
  }
  // overscroll: the html/body color matches the app's background (no white or mismatched flash at the ends)
  const hb = parse(cs(document.documentElement).backgroundColor), bb = parse(cs(document.body).backgroundColor);
  const base = hb && hb[3] > 0 ? hb : bb && bb[3] > 0 ? bb : null;
  if (!base || lum(base) > 0.2) add("overscroll", document.body, "html/body background " + (base ? "rgb(" + base.slice(0, 3) + ")" : "unset (white)"));
  // a popup with a scroll of its own: report its size for the scroll steps
  const scroller = top ? [top, ...all.filter((e) => within(e, top))].find((e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(cs(e).overflowY)) : null;
  return { issues: out, taps: nTap, popup: !!top, popups: overlays.length, scroll: scroller ? { h: scroller.scrollHeight, c: scroller.clientHeight } : null, docH: document.documentElement.scrollHeight };
};
window.__sweepScroller = function () {
  const all = []; (function walk(n) { for (const c of n.children || []) { all.push(c); if (c.shadowRoot) walk(c.shadowRoot); walk(c); } })(document);
  const vis = (e) => e.getBoundingClientRect().height > 0 && getComputedStyle(e).display !== "none";
  const cands = all.filter((e) => vis(e) && e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e !== document.body);
  return cands.sort((a, b) => b.scrollHeight - a.scrollHeight)[0] || null;
};
window.__sweepDeep = function (sel) { const r = []; (function walk(n) { for (const c of n.children || []) { if (c.matches(sel)) r.push(c); if (c.shadowRoot) walk(c.shadowRoot); walk(c); } })(document); return r; };
window.__sweepActive = function () { let a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a; };
`;

// ---------- the app scenes: how to reach every screen, sheet and popup ----------
const SC = require(`./phone-sweep-scenes-${APP}.js`);

(async () => {
  const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const browser = await chromium.launch();
  const report = { app: APP, when: new Date().toISOString(), conditions: {}, issues: [] };
  fs.mkdirSync(OUT, { recursive: true });
  const conds = CONDITIONS.filter((c) => (CONDS.length ? CONDS.includes(c.tag) : QUICK ? ["base", "big"].includes(c.tag) : true));
  for (const C of conds) {
    const dir = path.join(OUT, C.tag); fs.mkdirSync(dir, { recursive: true });
    const ctx = await browser.newContext({ viewport: { width: C.width, height: C.height }, deviceScaleFactor: +process.env.SWEEP_DSF || 1, isMobile: true, hasTouch: true });
    await ctx.addInitScript(`window.__sweepCond = ${JSON.stringify(C)};`);
    await ctx.addInitScript(INIT); await ctx.addInitScript(AUDIT);
    const page = await ctx.newPage();
    const errors = []; page.on("pageerror", (e) => errors.push(String(e.message || e)));
    const H = {
      page, C, LONG, LONGSP, url,
      wait: (ms = 250) => page.waitForTimeout(ms),
      // click the first visible match (through shadow roots), with text if given
      async tap(sel, text) {
        const ok = await page.evaluate(([sel, text]) => { const els = window.__sweepDeep(sel).filter((e) => e.getBoundingClientRect().height > 0 && (!text || (e.textContent || "").includes(text))); if (!els.length) return false; els[0].scrollIntoView({ block: "center" }); els[0].click(); return true; }, [sel, text || ""]);
        await page.waitForTimeout(260); return ok;
      },
      async has(sel, text) { return page.evaluate(([sel, text]) => window.__sweepDeep(sel).some((e) => e.getBoundingClientRect().height > 0 && (!text || (e.textContent || "").includes(text))), [sel, text || ""]); },
      async back() { await page.evaluate(() => window.__sweepBacks.forEach((f) => f({ canGoBack: false }))); await page.waitForTimeout(300); },
      async fresh(state) { await page.goto(url); await page.evaluate(() => localStorage.clear()); await page.goto(url); await page.waitForTimeout(700); if (state) await SC.setup(H, state); },
    };
    const scenes = SC.scenes(H).filter((s) => !ONLY.length || ONLY.includes(s.name));
    const cr = (report.conditions[C.tag] = { size: `${C.width}x${C.height}`, insets: `t${C.t} b${C.b} l${C.l} r${C.r}`, text: C.text || 1, scenes: [] });
    let state = null;
    for (const s of scenes) {
      if (!C.full && s.fullOnly) continue;
      const want = C.heavy ? (s.state === "empty" ? "empty" : "heavy") : C.long && s.state === "samples" ? "long" : s.state || "samples";
      const rec = { name: s.name, issues: [] };
      try {
        if (want !== state || s.fresh) { await H.fresh(want); state = want; } else await SC.home(H);
        const reached = await s.go(H);
        if (reached === false) { rec.skipped = "couldn't reach it"; cr.scenes.push(rec); continue; }
        await page.waitForTimeout(350);
        const shot = async (suffix, extra) => { const a = await page.evaluate(() => window.__sweepAudit()); await page.screenshot({ path: path.join(dir, `${s.name}${suffix}.png`) }); for (const i of a.issues) rec.issues.push({ at: suffix || "open", ...i }); if (extra) Object.assign(rec, extra(a)); return a; };
        const a = await shot("", (x) => ({ popup: x.popup, taps: x.taps }));
        // a long popup or page: scrolled to the middle and the bottom, with a toast showing
        const sc = await page.evaluateHandle(() => window.__sweepScroller());
        const hasSc = await page.evaluate((e) => !!e, sc);
        if (hasSc && (C.full || C.heavy || C.long)) {
          await SC.toast(H); // the app's own toast, as an action shows it
          await page.waitForTimeout(200);
          for (const [k, f] of [["mid", 0.5], ["end", 1]]) { await page.evaluate(([e, f]) => { e.scrollTop = (e.scrollHeight - e.clientHeight) * f; if (e === document.documentElement) window.scrollTo(0, e.scrollTop); }, [sc, f]); await page.waitForTimeout(200); await shot(`-${k}`); }
          await page.evaluate((e) => { e.scrollTop = 0; window.scrollTo(0, 0); }, sc); await SC.hideToast(H);
        }
        // keyboard up (the viewport shrinks ~45%) with the first box focused, then down again with it still focused
        if (a.popup && s.kbd !== false && (C.full || C.tag === "fold")) {
          const field = await page.evaluateHandle(() => { const t = window.__sweepDeep('.overlay input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=hidden]), .overlay textarea, [role=dialog] input:not([type=checkbox]):not([type=radio]):not([type=file]), [role=dialog] textarea').filter((e) => { const r = e.getBoundingClientRect(); if (!r.height || e.disabled || e.closest("details:not([open])")) return false; let h = document, x = null; for (let i = 0; i < 8; i++) { const n = h.elementFromPoint(r.left + r.width / 2, Math.min(innerHeight - 2, Math.max(1, r.top + r.height / 2))); if (!n || n === x) break; x = n; if (n.shadowRoot) h = n.shadowRoot; else break; } return r.top > innerHeight || r.bottom < 0 || (x && (x === e || e.contains(x) || (x.closest && x.closest(".overlay, [role=dialog], .modal") === e.closest(".overlay, [role=dialog], .modal")))); }); return t[t.length > 2 ? 1 : 0] || null; });
          if (await page.evaluate((f) => !!f, field)) {
            const pos = () => page.evaluate((f) => { const pop = f.closest(".modal, .sheet, [role=dialog]") || f; const r = f.getBoundingClientRect(), p = pop.getBoundingClientRect(); const prim = window.__sweepDeep(".overlay button.primary, .overlay .btn.acc, .overlay [data-act=save], [role=dialog] button.primary").filter((e) => e.getBoundingClientRect().height > 0)[0]; let pr = null; if (prim) { const q = prim.getBoundingClientRect(); const sc = window.__sweepScroller(); pr = { top: q.top, bottom: q.bottom, reach: q.bottom <= innerHeight && q.top >= 0 || !!(sc && sc.contains(prim)) || !!(sc && sc.shadowRoot) }; } return { ft: r.top, fb: r.bottom, pt: p.top, pb: p.bottom, h: innerHeight, act: window.__sweepActive() === f, prim: pr }; }, field);
            await page.evaluate((f) => { f.scrollIntoView({ block: "nearest" }); f.focus(); }, field); await page.waitForTimeout(150);
            const p0 = await pos();
            await page.evaluate(() => document.documentElement.style.setProperty("--sab", "0px")); // the WebView ends at the keyboard: no bottom bar under it
            await page.evaluate(() => { window.__sweepCond = { ...window.__sweepCond, b: 0 }; });
            await page.setViewportSize({ width: C.width, height: Math.round(C.height * 0.55) }); await page.waitForTimeout(80);
            await page.evaluate((f) => f.scrollIntoView({ block: "nearest" }), field); await page.waitForTimeout(300); // Android scrolls the focused box into view
            const p1 = await pos(); await shot("-kbd");
            await page.evaluate((b) => { document.documentElement.style.setProperty("--sab", b + "px"); window.__sweepCond = { ...window.__sweepCond, b }; }, C.b);
            await page.setViewportSize({ width: C.width, height: C.height }); await page.waitForTimeout(400);
            const p2 = await pos(); await shot("-kbdclosed");
            const kh = C.height * 0.45;
            if (p1.fb > p1.h + 1 || p1.ft < C.t) rec.issues.push({ at: "kbd", kind: "keyboard", msg: `focused box out of view with the keyboard up (${Math.round(p1.ft)}..${Math.round(p1.fb)} of ${p1.h})` });
            if (p1.prim && !p1.prim.reach) rec.issues.push({ at: "kbd", kind: "keyboard", msg: "primary button out of reach with the keyboard up" });
            if (p2.fb > p2.h - C.b || p2.ft < C.t) rec.issues.push({ at: "kbdclosed", kind: "keyboard", msg: `focused box out of view after the keyboard closed (${Math.round(p2.ft)}..${Math.round(p2.fb)})` });
            if (!p2.act) rec.issues.push({ at: "kbdclosed", kind: "keyboard", msg: "the box lost focus when the keyboard closed" });
            const jump = Math.abs(p2.pt - p1.pt);
            rec.kbd = { before: Math.round(p0.pt), up: Math.round(p1.pt), closed: Math.round(p2.pt), fieldMoved: Math.round(p2.ft - p1.ft) };
            if (jump > kh * 0.8 && p2.pb >= p2.h - 2) rec.issues.push({ at: "kbdclosed", kind: "keyboard", msg: `the popup dropped ${Math.round(jump)}px to the bottom when the keyboard closed` });
            await page.evaluate((f) => f.blur(), field);
          }
        }
        // Android Back closes the topmost popup first (and only that)
        if (a.popup && s.back !== false) {
          const sig = () => page.evaluate(() => { const a = window.__sweepAudit(); const d = window.__sweepDeep(".overlay h2, .overlay .mtitle, [role=dialog] h2, #sitterov h1, .overlay h3").filter((e) => e.getBoundingClientRect().height > 0).map((e) => e.textContent.trim()).join("|"); return { n: a.popups, d }; });
          const b0 = await sig(), before = b0.n, ex0 = await page.evaluate(() => window.__sweepExit); // (the exit count runs on across scenes)
          await H.back();
          const after = await page.evaluate(() => ({ p: window.__sweepAudit().popups, exit: window.__sweepExit }));
          if (after.exit > ex0) rec.issues.push({ at: "back", kind: "back", msg: "Back left the app with a popup open" });
          else if (after.p !== before - 1 && !(s.backTo && (await H.has(s.backTo))) && !(after.p === before && (await sig()).d !== b0.d)) rec.issues.push({ at: "back", kind: "back", msg: `Back went from ${before} popups to ${after.p}` });
        }
      } catch (e) { rec.issues.push({ kind: "error", msg: String(e.message || e).slice(0, 200) }); state = null; }
      if (errors.length) { rec.issues.push(...errors.splice(0).map((m) => ({ kind: "script error", msg: m.slice(0, 200) }))); }
      cr.scenes.push(rec);
      for (const i of rec.issues) report.issues.push({ cond: C.tag, scene: s.name, ...i });
      process.stdout.write(`${C.tag} ${s.name}: ${rec.skipped || rec.issues.length + " issues"}\n`);
    }
    await ctx.close();
  }
  await browser.close(); srv.close();
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 1));
  // report.md: issues grouped by kind and element, with where they were seen
  const groups = {};
  for (const i of report.issues) { const k = `${i.kind}|${i.el || ""}|${i.msg.replace(/\d+(\.\d+)?/g, "#")}`; (groups[k] = groups[k] || { ...i, where: [] }).where.push(`${i.cond}/${i.scene}${i.at && i.at !== "open" ? "-" + i.at : ""}`); }
  const kinds = ["inset", "peek", "toast", "keyboard", "back", "covered", "small", "contrast", "overscroll", "script error", "error"];
  let md = `# Phone sweep: ${APP}\n\n${report.when}. Conditions: ${conds.map((c) => `${c.tag} ${c.width}x${c.height} (t${c.t} b${c.b}${c.l ? ` l${c.l}` : ""}${c.text ? `, ${c.text}x text` : ""}${c.heavy ? ", 60 records" : ""})`).join("; ")}.\n\n`;
  for (const k of kinds) { const g = Object.values(groups).filter((x) => x.kind === k); if (!g.length) continue; md += `## ${k} (${g.length})\n\n`; for (const x of g) md += `- ${x.el ? `\`${x.el}\` ` : ""}${x.msg} — ${[...new Set(x.where)].slice(0, 8).join(", ")}${x.where.length > 8 ? ` +${x.where.length - 8}` : ""}\n`; md += "\n"; }
  const skipped = Object.entries(report.conditions).flatMap(([c, r]) => r.scenes.filter((s) => s.skipped).map((s) => `${c}/${s.name}`));
  if (skipped.length) md += `## not reached\n\n${skipped.join(", ")}\n`;
  fs.writeFileSync(path.join(OUT, "report.md"), md);
  console.log(`\n${report.issues.length} issues → ${path.join(OUT, "report.md")}`);
})().catch((e) => { console.error(e); process.exit(1); });
