// Shared by the three v2 store screenshot scripts' --ipad sets (scripts/store-shots-v2.js, reptile-store-shots-v2.js,
// isopod-store-shots-v2.js), as scripts/store-shots-tablet.js is for --tablet: the App Store's 13" iPad size, the app's iPad
// page, a drawn iPad, one composition every image uses, the rendering and the contact sheet. Each script keeps its own
// captures, photos, palette and headlines. docs/launch/ipad.md says when the sets are used (iPad is off until store/ipad.json).
//
// Size: App Store Connect's 13" iPad slot (APP_IPAD_PRO_3GEN_129) takes 2064x2752 (or 2048x2732) portrait. The images are laid
// out on a 1080x1440 grid (the same 1080 width as the phone sets, 3:4 like the iPad) and drawn at 2064/1080 of it.
// The app runs as the iPad build would: 1032 x 1376 pt (a 13" iPad upright, its expanded layout: the side rail, wider grids,
// list + detail, forms as centred windows) at 2x, Capacitor saying "ios" with an iPad's WebView user agent (Macintosh with a
// touch screen, so the shared kit says "iPad", not "phone"), and the iPad's safe areas (24 pt status bar, 20 pt home indicator).
"use strict";
const fs = require("fs"), path = require("path");
const T = require("./store-shots-tablet.js");

const SIZE = { dir: "ipad-13", w: 2064, h: 2752, label: '13" iPad' };
const W = 1080, H = 1440, K = SIZE.w / W; // (1440 * 2064 / 1080 = 2752 exactly)
const VIEW = { width: 1032, height: 1376 }, DPR = 2;
const INSETS = { top: 24, bottom: 20 };
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)";
// an iOS status bar's icons (signal, wifi, battery) in white, and the iPad's date beside the time
const STATUS = `<svg viewBox="0 0 80 14" width="80" height="14" fill="#fff"><path d="M0 9h3v4H0zM5 7h3v6H5zM10 4h3v9h-3zM15 1h3v12h-3z"/><path d="M34 13l-3-3.2a4.4 4.4 0 0 1 6 0zM29 7.9a7.4 7.4 0 0 1 10 0l1.7-1.9a10 10 0 0 0-13.4 0zM25.7 4.4a12.3 12.3 0 0 1 16.6 0L44 2.5a15 15 0 0 0-20 0z"/><rect x="52" y="2" width="23" height="11" rx="3" fill="none" stroke="#fff" stroke-width="1.2"/><rect x="54" y="4" width="17" height="7" rx="1.5"/><rect x="76.5" y="5.5" width="1.6" height="4" rx=".8"/></svg>`;

// a drawn iPad `w` px wide showing the whole-screen capture `p` ({src, w, h}, css px of the 1032 x 1376 page): a thin black
// bezel, round corners, the time and date over the app's status-bar room, and the home indicator over its bottom room
function ipad(p, w, { x, y, cls = "", style = "" }) {
  const bez = Math.round(w * 0.032), sw = w - 2 * bez, k = sw / p.w, sh = Math.round(p.h * k), rad = Math.round(w * 0.05);
  const st = INSETS.top * k, fs1 = Math.max(9, Math.round(13 * k));
  return `<div class="ipad ${cls}" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${sh + 2 * bez}px;padding:${bez}px;box-sizing:border-box;border-radius:${rad}px;background:#0a0a0b;box-shadow:0 0 0 ${Math.max(2, Math.round(w / 300))}px #3d4448,0 50px 110px rgba(0,0,0,.6),0 14px 32px rgba(0,0,0,.45);${style}">
    <div style="position:relative;overflow:hidden;width:${sw}px;height:${sh}px;border-radius:${rad - bez}px"><img src="${p.src}" style="display:block;width:${sw}px;height:${sh}px">
    <div style="position:absolute;left:0;top:0;right:0;height:${st}px;display:flex;align-items:center;justify-content:space-between;padding:0 ${Math.round(22 * k)}px;color:#fff;font:600 ${fs1}px/1 Inter,system-ui,sans-serif;letter-spacing:-.2px"><span>10:00&nbsp;&nbsp;Sun Dec 20</span><span style="display:block;width:${Math.round(80 * k * 0.95)}px">${STATUS.replace('width="80" height="14"', `width="${Math.round(80 * k * 0.95)}" height="${Math.round(14 * k * 0.95)}"`)}</span></div>
    <div style="position:absolute;left:50%;bottom:${Math.round(7 * k)}px;width:${Math.round(320 * k)}px;height:${Math.max(3, Math.round(5 * k))}px;margin-left:-${Math.round(160 * k)}px;border-radius:9px;background:#fff;opacity:.85"></div></div>
    <div style="position:absolute;left:50%;top:${Math.round(bez / 2 - bez * 0.12)}px;width:${Math.round(bez * 0.24)}px;height:${Math.round(bez * 0.24)}px;margin-left:-${Math.round(bez * 0.12)}px;border-radius:50%;background:#1b1f22"></div></div>`;
}
// where a point of the capture (css px) lands on that iPad, and the iPad's height
const ipadAt = (p, w, { x, y }, px, py) => { const bez = Math.round(w * 0.032), k = (w - 2 * bez) / p.w; return { x: x + bez + px * k, y: y + bez + py * k, k }; };
const ipadH = (p, w) => { const bez = Math.round(w * 0.032); return Math.round(p.h * (w - 2 * bez) / p.w) + 2 * bez; };
// a box (css px) widened by `pad`, kept inside the iPad page
const grow = (r, pad, padY = pad) => { const x = Math.max(0, r.x - pad), y = Math.max(0, r.y - padY); return { x, y, width: Math.min(VIEW.width, r.x + r.width + pad) - x, height: Math.min(VIEW.height, r.y + r.height + padY) - y }; };

// One composition for every iPad image (the v2 look: the app's headline type, its photo behind, a drawn iPad with the whole
// screen and the feature zoomed out of that same screen beside it):
//   o.bg      html behind everything (the script's photo and its fade), drawn on the 1080x1440 frame
//   o.head    the kicker / headline / sub html (absolutely placed by the script, at the top)
//   o.full    the whole-screen capture for the iPad
//   o.zoom    optional {p (a capture with .full and .r, or a whole screen and a box r), r, w, side: "left"|"right", style}
//   o.ipadW / o.ipadY / o.ipadX  the iPad's size and place (defaults: 700 wide, under the headline, away from the zoom)
// returns the frame's inner html (the script wraps it in its own page with its fonts and classes)
function frame(o) {
  const iw = o.ipadW || 700, ih = ipadH(o.full, iw), iy = o.ipadY != null ? o.ipadY : Math.max(420, H - ih - 40);
  const z = o.zoom, side = z && z.side || "left";
  const ix = o.ipadX != null ? o.ipadX : !z ? Math.round((W - iw) / 2) : side === "left" ? W - iw - 50 : 50;
  let zoomHtml = "";
  if (z) {
    const zw = z.w || 620, zh = T.zoomH(z.r, zw), at = ipadAt(o.full, iw, { x: ix, y: iy }, 0, z.r.y + z.r.height / 2);
    const zy = Math.round(Math.min(H - zh - 40, Math.max(iy + 40, at.y - zh / 2)));
    const zx = side === "left" ? 40 : W - zw - 40;
    zoomHtml = T.zoom(z.p, z.r, zw, { x: zx, y: zy, rad: 30, style: z.style || "" });
  }
  return `${o.bg || ""}${o.head || ""}${ipad(o.full, iw, { x: ix, y: iy })}${zoomHtml}`;
}

// every picture: a PNG of exactly 2064x2752, RGB (no alpha: the App Store refuses transparency)
function checkPng(f) {
  const b = fs.readFileSync(f), w = b.readUInt32BE(16), h = b.readUInt32BE(20), type = b[25];
  if (w !== SIZE.w || h !== SIZE.h || type !== 2) throw new Error(`${f}: ${w}x${h}, PNG color type ${type} (wanted ${SIZE.w}x${SIZE.h}, RGB)`);
  if (b.length > 10 * 1024 * 1024) throw new Error(`${f}: ${(b.length / 1048576).toFixed(1)} MB (keep App Store screenshots under 10 MB)`);
}
// the page that draws the frames (one browser page, 2064/1080 scale)
const pageFor = async (browser) => (await browser.newContext({ viewport: { width: 2 * W, height: H }, deviceScaleFactor: K })).newPage();
// draw one page (`html`, `files.length` frames of 1080x1440 side by side) and cut it into `files` in `out`
async function render(fp, html, files, out, log = () => {}) {
  await fp.setViewportSize({ width: files.length * W, height: H });
  await fp.setContent(html, { waitUntil: "load" }); await fp.evaluate(() => document.fonts.ready); await fp.waitForTimeout(250);
  fs.mkdirSync(out, { recursive: true });
  for (let i = 0; i < files.length; i++) {
    const f = path.join(out, files[i]);
    await fp.screenshot({ path: f, clip: { x: i * W, y: 0, width: W, height: H } }); checkPng(f);
    log(f, i);
  }
}
// the iPad contact sheet: the iPad set over the iPhone set (T.compare, each at its own shape)
const compare = (browser, rows, out, colors) => T.compare(browser, rows, out, colors);

// in the page, before the app's scripts (Corkbark's and Leaflitter's openApp): the iPad's safe areas as the app's --sat / --sab
const insetsInit = () => { const set = () => { if (!document.documentElement) return; const s = document.documentElement.style; s.setProperty("--sat", "24px"); s.setProperty("--sab", "20px"); }; set(); document.addEventListener("DOMContentLoaded", set); };
// the page's kit must have taken the iPad's words (the shared kit's deviceKind)
async function checkWords(page) {
  const k = await page.evaluate(() => window.APPKIT && window.APPKIT.deviceKind && window.APPKIT.deviceKind());
  if (k !== "ipad") throw new Error(`the app doesn't see an iPad (deviceKind: ${k})`);
  const left = await page.evaluate(() => { const out = []; const walk = (r) => { const tw = document.createTreeWalker(r, 5); for (let n = tw.currentNode; n; n = tw.nextNode()) { if (n.nodeType === 3) { if (/\b(this|your) phone\b|\bPhone Data\b|\biPhone\b/i.test(n.data) && n.parentElement && n.parentElement.getClientRects().length && !/^(TEXTAREA|SCRIPT|STYLE)$/.test(n.parentElement.tagName)) out.push(n.data.trim()); } else if (n.shadowRoot) walk(n.shadowRoot); } }; walk(document.body); return out; });
  if (left.length) throw new Error("phone words on an iPad screen: " + left.join(" | "));
}

module.exports = { SIZE, W, H, K, VIEW, DPR, INSETS, UA, STATUS, ipad, ipadAt, ipadH, grow, frame, checkPng, pageFor, render, compare, insetsInit, checkWords };
