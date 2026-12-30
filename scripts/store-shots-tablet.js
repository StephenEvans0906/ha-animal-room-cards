// Shared by the three v2 store screenshot scripts' --tablet sets (scripts/store-shots-v2.js, reptile-store-shots-v2.js,
// isopod-store-shots-v2.js): the Google Play tablet sizes, the app's tablet page, a drawn Android tablet, a zoomed-in piece
// of a tablet screen, the rendering and the tablet contact sheet. Each script keeps its own captures, photos, palette and
// draw functions.
//
// Sizes: Play's 7-inch and 10-inch tablet slots take 16:9 or 9:16 images, each side 1,080 to 7,680 px, so both sets are
// 9:16 portrait: 1440x2560 (tablet-7) and 1800x3200 (tablet-10). Both are laid out on the phone set's 1080x1920 grid and
// drawn at their own pixels (4/3 and 5/3 of it): the same pictures, sharp at each size.
// The app runs at 800 x 1280 dp, an upright 10-inch Android tablet (docs/launch/fold-tablet.md's tablet size), at 2x: its
// real tablet layout (two-column lists, sheets and forms as centred dialogs), not a stretched phone.
// No iPad sets: Siphon, Corkbark and Leaflitter are iPhone-only builds (TARGETED_DEVICE_FAMILY = 1 in app/ios and
// apps/reptile/ios; apps/isopod/scripts/ios.js forces it), so the App Store asks for no iPad screenshots.
"use strict";
const fs = require("fs"), path = require("path");

const SIZES = [{ dir: "tablet-7", w: 1440, h: 2560, label: '7" Tablet' }, { dir: "tablet-10", w: 1800, h: 3200, label: '10" Tablet' }];
const W = 1080, H = 1920; // the layout grid (both sizes are 9:16)
const VIEW = { width: 800, height: 1280 }, DPR = 2;
const STATUS_DP = 24; // Android's status bar, drawn above the capture (the app's page starts under it, as on a phone)

// an Android tablet `w` px wide showing the whole-screen capture `p` ({src, w, h}, css px), a 10:00 status bar over the
// app's top (`icons`: the script's status icons svg) and the front camera in the top bezel. It uses the script's own .phone,
// .pscr and .pst classes, so the frame has its phone's finish
function tablet(p, w, { x, y, icons, cls = "", style = "" }) {
  const bez = Math.round(w * 0.03), sw = w - 2 * bez, k = sw / p.w, st = Math.round(STATUS_DP * k), sh = Math.round(p.h * k) + st, rad = Math.round(w * 0.045);
  return `<div class="phone tab ${cls}" style="left:${x}px;top:${y}px;width:${w}px;height:${sh + 2 * bez}px;padding:${bez}px;border-radius:${rad}px;${style}">
    <div class="pscr" style="border-radius:${rad - bez}px"><div class="pst" style="height:${st}px;font-size:${Math.round(st * 0.52)}px;padding:0 ${Math.round(st * 0.9)}px"><span>10:00</span>${icons}</div>
    <img src="${p.src}" style="display:block;width:${sw}px;height:${Math.round(p.h * k)}px"></div>
    <div style="position:absolute;left:50%;top:${Math.round(bez / 2 - bez * 0.14)}px;width:${Math.round(bez * 0.28)}px;height:${Math.round(bez * 0.28)}px;margin-left:-${Math.round(bez * 0.14)}px;border-radius:50%;background:#1b2226;box-shadow:inset 0 0 0 1px #2c363b"></div></div>`;
}
// where a point of the capture (css px) lands on that tablet, and the tablet's height
const tabletAt = (p, w, { x, y }, px, py) => { const bez = Math.round(w * 0.03), k = (w - 2 * bez) / p.w, st = Math.round(STATUS_DP * k); return { x: x + bez + px * k, y: y + bez + st + py * k, k }; };
const tabletH = (p, w) => { const bez = Math.round(w * 0.03), k = (w - 2 * bez) / p.w; return Math.round(p.h * k) + Math.round(STATUS_DP * k) + 2 * bez; };

// a piece `r` ({x, y, width, height}, css px) of the capture `p`, `w` px wide, as a floating card (the script's .card class)
function zoom(p, r, w, { x, y, rad = 34, cls = "", style = "" }) {
  const k = w / r.width;
  return `<div class="card ${cls}" style="left:${x}px;top:${y}px;width:${w}px;height:${Math.round(r.height * k)}px;border-radius:${rad}px;${style}">
    <img src="${p.src}" style="display:block;max-width:none;width:${Math.round(p.w * k)}px;height:${Math.round(p.h * k)}px;margin:${-Math.round(r.y * k)}px 0 0 ${-Math.round(r.x * k)}px"></div>`;
}
const zoomH = (r, w) => Math.round(r.height * w / r.width);
// a box (css px) widened by `pad` (and `padY`), kept inside the page
const grow = (r, pad, padY = pad) => { const x = Math.max(0, r.x - pad), y = Math.max(0, r.y - padY); return { x, y, width: Math.min(VIEW.width, r.x + r.width + pad) - x, height: Math.min(VIEW.height, r.y + r.height + padY) - y }; };

// every picture: a PNG of exactly this size, RGB (no alpha)
function checkPng(f, w0, h0) {
  const b = fs.readFileSync(f), w = b.readUInt32BE(16), h = b.readUInt32BE(20), type = b[25];
  if (w !== w0 || h !== h0 || type !== 2) throw new Error(`${f}: ${w}x${h}, PNG color type ${type} (wanted ${w0}x${h0}, RGB)`);
  if (b.length > 8 * 1024 * 1024) throw new Error(`${f}: ${(b.length / 1048576).toFixed(1)} MB (Play takes 8 MB at most)`);
}
// draw one page (`html`, laid out `n` frames of 1080x1920 wide) at each tablet size and cut it into `files`, written to
// `outs[i]/` for SIZES[i]. `pages`: one browser page per size, made by pagesFor()
async function pagesFor(browser) {
  return Promise.all(SIZES.map(async (z) => (await browser.newContext({ viewport: { width: 2 * W, height: H }, deviceScaleFactor: z.w / W })).newPage()));
}
async function render(pages, html, files, outs, log = () => {}) {
  for (let s = 0; s < SIZES.length; s++) {
    const z = SIZES[s], fp = pages[s];
    await fp.setViewportSize({ width: files.length * W, height: H });
    await fp.setContent(html, { waitUntil: "load" }); await fp.evaluate(() => document.fonts.ready); await fp.waitForTimeout(250);
    fs.mkdirSync(outs[s], { recursive: true });
    for (let i = 0; i < files.length; i++) {
      const f = path.join(outs[s], files[i]);
      await fp.screenshot({ path: f, clip: { x: i * W, y: 0, width: W, height: H } }); checkPng(f, z.w, z.h);
      log(z, f, i);
    }
  }
}
// the tablet contact sheet: one row per set (`rows`: {label, files}), each picture 270 px wide at its own shape
async function compare(browser, rows, out, { bg = "#05090b", ink = "#5fe0d0" } = {}) {
  const tw = 270, gap = 24, pad = 50, lab = 70, cols = Math.max(...rows.map((r) => r.files.length));
  const th = (r) => Math.round(tw * (r.aspect || 16 / 9));
  const w = pad * 2 + cols * tw + (cols - 1) * gap, h = rows.reduce((a, r) => a + lab + th(r), 0) + pad * 2 + (rows.length - 1) * 40;
  let y = pad, body = "";
  for (const r of rows) {
    body += `<div style="position:absolute;left:${pad}px;top:${y}px;font:700 34px Inter;color:${ink}">${r.label}</div>`;
    r.files.forEach((f, i) => { body += `<img src="data:image/png;base64,${fs.readFileSync(f).toString("base64")}" style="position:absolute;left:${pad + i * (tw + gap)}px;top:${y + lab}px;width:${tw}px;height:${th(r)}px;border-radius:10px;object-fit:cover">`; });
    y += lab + th(r) + 40;
  }
  const p = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })).newPage();
  await p.setContent(`<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;width:${w}px;height:${h}px;background:${bg};position:relative">${body}</body></html>`, { waitUntil: "load" });
  await p.waitForTimeout(300); await p.screenshot({ path: out }); await p.context().close();
}

module.exports = { SIZES, W, H, VIEW, DPR, tablet, tabletAt, tabletH, zoom, zoomH, grow, checkPng, pagesFor, render, compare };
