// Makes the App Store iPhone pictures of Corkbark (apps/reptile/www) or Leaflitter (apps/isopod/src) from the real app, as
// store/ios-<app>/screenshots.md plans them:
//   store/ios-<app>/screenshots/6.9/1-8 (1320x2868: the page at 440x956, scale 3), screenshots/6.5/1-8 (1284x2778: 428x926),
//   store/ios-<app>/pro-sheet.png (1320x2868, the Pro sheet as an iPhone build shows it, Free, for App Review: no frame).
//   node scripts/roomapp-ios-shots.js corkbark|leaflitter [shot numbers...]
// The same shots and made-up collection as the Google Play pictures (scripts/reptile-store-shots.js,
// apps/isopod/store/make-store.js). The web files are built the way scripts/roomapp-ios/web.sh builds an iPhone build
// (stamped "store": "ios", cut by scripts/roomapp-store.js, no Home Assistant link) into a temporary folder and served on
// 127.0.0.1, so every price and store word is the App Store's. The store itself is a stand-in for StoreKit
// (window.Capacitor.Plugins.NativePurchases) with the App Store Connect prices from store/ios-<app>/listing.md: Pro owned
// for the listing pictures, nothing bought for pro-sheet.png. The page gets the iPhone's insets (Dynamic Island 62, home
// indicator 34), a 09:41 status bar and the home indicator; each listing picture is then drawn in an iPhone under its Title
// Case caption (the layout of Siphon's scripts/store-shots-ios.js) in the app's own colors. Clock: Sun Dec 20 2026 10:00 AM
// (America/Phoenix). Needs Playwright with Chromium. SHOTS_NOTRIM=1 keeps rows the tabs would cut; SHOTS_DEBUG=1 says more.
// Shot 9 on the command line is just pro-sheet.png.
"use strict";
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const APP = process.argv[2];
const WANT = process.argv.slice(3).map(Number).filter(Boolean);
const NOW = "2026-12-20T10:00:00";
const SIZES = [{ dir: "6.9", W: 1320, H: 2868, vw: 440, vh: 956 }, { dir: "6.5", W: 1284, H: 2778, vw: 428, vh: 926 }];
const INSETS = { top: 62, bottom: 34 };

const APPS = {
  corkbark: {
    dir: "apps/reptile", out: "store/ios-corkbark",
    files: ["1-animals", "2-animal", "3-prey-size", "4-today", "5-log", "6-care-guide", "7-freezer", "8-money"],
    products: { reptile_pro_yearly: ["$29.99", 29.99, true], reptile_pro_monthly: ["$3.99", 3.99], reptile_pro: ["$69.99", 69.99] }, lifetime: "reptile_pro",
    bg: "radial-gradient(ellipse at 50% 0%,#1f4a2a 0%,#0d2215 50%,#06140a 100%)", ink: "#f3e3c4", edge: "#4d6b52",
  },
  leaflitter: {
    dir: "apps/isopod", out: "store/ios-leaflitter",
    files: ["1-colonies", "2-bin", "3-today", "4-log", "5-guide", "6-split", "7-sales", "8-money"],
    products: { isopod_pro_yearly: ["$19.99", 19.99, true], isopod_pro_monthly: ["$2.99", 2.99], isopod_pro: ["$44.99", 44.99] }, lifetime: "isopod_pro",
    bg: "radial-gradient(ellipse at 30% 0%,#4a3020,#140b06 70%)", ink: "#b9eaa0", edge: "#6b5a44",
  },
};
const A = APPS[APP];
if (!A) { console.error("node scripts/roomapp-ios-shots.js corkbark|leaflitter [shot numbers...]"); process.exit(1); }

// ---------- the iPhone build's web files, in a temporary folder ----------
function buildWww() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), APP + "-ios-")), www = path.join(tmp, "www");
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, A.dir, "app.config.json"), "utf8"));
  if (APP === "corkbark") {
    // apps/reptile/scripts/configure.js's copies with REPTILE_RELEASE=1 (no link.js), without touching apps/reptile/www
    fs.cpSync(path.join(ROOT, A.dir, "www"), www, { recursive: true });
    fs.rmSync(path.join(www, "link.js"), { force: true });
    for (const [from, to] of [["app/www/reptilelogic.js", "reptilelogic.js"], ["app/www/sitter.js", "sitter.js"], ["cards/journal.js", "journal.js"], ["app/www/importer.js", "importer.js"], ["app/www/appupdate.js", "appupdate.js"], ["apps/shared/appkit.js", "appkit.js"], ["apps/shared/ownspkit.js", "ownspkit.js"], ["apps/shared/autobackup.js", "autobackup.js"], ["app/www/drivebackup.js", "drivebackup.js"], ["apps/shared/cloudui.js", "cloudui.js"]])
      fs.copyFileSync(path.join(ROOT, from), path.join(www, to));
    fs.writeFileSync(path.join(www, "build.json"), JSON.stringify({ number: 1, commit: "", date: NOW.slice(0, 10), store: "ios", proForAll: false }) + "\n");
  } else {
    execFileSync(process.execPath, [path.join(ROOT, A.dir, "scripts", "build.js")], { env: { ...process.env, ISO_WWW: www, ISO_RELEASE: "1", ISO_STORE: "ios", ISO_PRO_FOR_ALL: "0", BUILD_NUMBER: "1", GITHUB_SHA: "" }, stdio: "pipe" });
  }
  execFileSync(process.execPath, [path.join(ROOT, "scripts", "roomapp-store.js"), www, "--name", cfg.appName, "--id", cfg.appId], { stdio: "pipe" });
  if (fs.existsSync(path.join(www, "link.js"))) throw new Error("link.js in the iPhone build");
  return { tmp, www };
}
function serve(dir) {
  const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain" };
  const srv = http.createServer((req, res) => {
    const f = path.join(dir, decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res);
  });
  return new Promise((r) => srv.listen(0, "127.0.0.1", () => r(srv)));
}

// ---------- in the page, before the app's own scripts: an iPhone (insets, the platform) and a stand-in for StoreKit ----------
function iphone({ products, lifetime, owned, insets }) {
  const ids = Object.keys(products);
  const product = (id) => { const [priceString, price, trial] = products[id];
    return { identifier: id, priceString, price, currencyCode: "USD", title: id, ...(trial ? { introEligibility: 2, introductoryPrice: { paymentMode: 0, numberOfPeriods: 1, subscriptionPeriod: { unit: 1, numberOfUnits: 1 }, price: 0, priceString: "$0.00" } } : {}) }; };
  const NP = {
    getProducts: async ({ productIdentifiers }) => ({ products: (productIdentifiers || ids).filter((id) => products[id]).map(product) }),
    getPurchases: async () => ({ purchases: owned ? [{ productIdentifier: lifetime, transactionId: "1000000001", purchaseDate: "2026-11-01T17:00:00Z" }] : [] }),
    purchaseProduct: async () => { throw Object.assign(new Error("cancelled"), { code: "USER_CANCELED" }); },
    restorePurchases: async () => ({}),
    acknowledgePurchase: async () => ({}),
    manageSubscriptions: async () => ({}),
    addListener: async () => ({ remove() {} }),
  };
  window.Capacitor = { getPlatform: () => "ios", isNativePlatform: () => false, Plugins: { NativePurchases: NP } };
  const set = () => { if (!document.documentElement) return; const s = document.documentElement.style; s.setProperty("--sat", insets.top + "px"); s.setProperty("--sab", insets.bottom + "px"); };
  set(); document.addEventListener("DOMContentLoaded", set);
}
// the 09:41 status bar and the home indicator, drawn over the page (the iPhone draws them over the app)
const STATUS = `<svg viewBox="0 0 80 14" width="80" height="14" fill="#fff"><path d="M0 9h3v4H0zM5 7h3v6H5zM10 4h3v9h-3zM15 1h3v12h-3z"/><path d="M34 13l-3-3.2a4.4 4.4 0 0 1 6 0zM29 7.9a7.4 7.4 0 0 1 10 0l1.7-1.9a10 10 0 0 0-13.4 0zM25.7 4.4a12.3 12.3 0 0 1 16.6 0L44 2.5a15 15 0 0 0-20 0z"/><rect x="50" y="1" width="24" height="12" rx="3.6" fill="none" stroke="#fff" stroke-opacity=".5"/><rect x="52" y="3" width="20" height="8" rx="2"/><path d="M75.5 5v4c1-.3 1.6-1.1 1.6-2s-.6-1.7-1.6-2z" opacity=".5"/></svg>`;
async function chrome(page) {
  await page.evaluate((svg) => {
    const d = document.createElement("div"); d.id = "__iosbar";
    d.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483647";
    d.innerHTML = `<div style="position:absolute;left:0;right:0;top:0;display:flex;justify-content:space-between;align-items:center;padding:22px 30px 0 50px;height:22px;color:#fff;font:600 17px -apple-system,'SF Pro Text','Inter',system-ui,sans-serif">
      <b style="width:54px;text-align:center">09:41</b>${svg}</div>
      <div style="position:absolute;left:50%;bottom:8px;width:140px;height:5px;margin-left:-70px;border-radius:3px;background:#fff;opacity:.85"></div>`;
    document.body.appendChild(d);
  }, STATUS);
}
// Leaflitter's screens are inside the card's shadow root: rows and cards the bottom tabs or an
// open sheet's button bar would cut are left out (a row in a grouped box is taken out, so the box ends at its last whole row)
async function trimDeep(page) {
  const info = await page.evaluate((sab) => {
    const roots = [document]; for (let k = 0; k < roots.length; k++) roots[k].querySelectorAll("*").forEach((e) => { if (e.shadowRoot) roots.push(e.shadowRoot); });
    const q = (sel) => roots.flatMap((r) => [...r.querySelectorAll(sel)]);
    const shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
    const sheet = q(".k-sheet").find(shown);
    const bars = sheet ? q(".k-sheet-foot").filter((e) => shown(e) && sheet.contains(e)) : q(".k-nav").filter(shown);
    // (a sheet that scrolls on past the screen: its content stops above the home indicator)
    const limit = Math.min(sheet ? innerHeight - sab : innerHeight, ...bars.map((e) => e.getBoundingClientRect().top));
    const log = [];
    // rows first; then whatever else is left cut (a chart's card), whole
    for (const UNIT of [".k-krow, .k-kv, .k-row, .k-card, .k-tile, .k-stat, .k-field, label, button", ".iso-wrap > *, .k-sheet-body > *, .k-sheet > *"]) for (let n = 0; n < 60; n++) {
      const cut = q(UNIT).filter((e) => shown(e) && getComputedStyle(e).position !== "fixed" && !e.closest(".k-nav") && (!sheet || sheet.contains(e)) && !bars.some((b) => b.contains(e)) && e.getBoundingClientRect().bottom > limit + 1 && e.getBoundingClientRect().top < innerHeight);
      const outer = cut.filter((e) => !cut.some((o) => o !== e && o.contains(e)));
      if (!outer.length) break;
      log.push(outer.map((e) => e.className + "@" + Math.round(e.getBoundingClientRect().top) + ":" + getComputedStyle(e).display).join(","));
      outer.forEach((e) => { if (e.parentElement && e.parentElement.matches(".k-rows, .k-group")) e.style.setProperty("display", "none", "important"); else e.style.setProperty("visibility", "hidden", "important"); });
    }
    q(".k-rows, .k-group").forEach((g) => { if (g.children.length && [...g.children].every((c) => !shown(c))) g.style.setProperty("visibility", "hidden", "important"); });
    // a heading with nothing showing under it (a Log day), or cut itself
    q(".k-sect").forEach((h) => { const n = h.nextElementSibling; if ((n && !shown(n)) || h.getBoundingClientRect().bottom > limit + 1) h.style.setProperty("visibility", "hidden", "important"); });
    return { log, roots: roots.length, limit, sheet: !!sheet, bars: bars.map((b) => b.className) };
  }, INSETS.bottom);
  if (process.env.SHOTS_DEBUG) console.log("trim", JSON.stringify(info));
}
const hideToast = (page) => page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden"); });

// ---------- the frame: the caption on top, the screen inside a drawn iPhone with its Dynamic Island ----------
function frameHtml(sz, caption, raw) {
  const { W, H, vw } = sz, k = W / 1320, sw = Math.round(1050 * k), sh = Math.round(sw * H / W), bz = Math.round(23 * k), u = sw / vw;
  return `<!doctype html><meta charset="utf-8"><style>
  html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:${A.bg};font-family:Georgia,"Iowan Old Style","Palatino Linotype",serif}
  .cap{position:absolute;left:${Math.round(70 * k)}px;right:${Math.round(70 * k)}px;top:${Math.round(30 * k)}px;height:${Math.round(380 * k)}px;display:flex;align-items:center;justify-content:center;text-align:center;text-wrap:balance;font-weight:700;font-size:${Math.round(96 * k)}px;line-height:1.1;color:${A.ink}}
  .ph{position:absolute;left:${(W - sw - 2 * bz) / 2}px;top:${Math.round(430 * k)}px;width:${sw + 2 * bz}px;height:${sh + 2 * bz}px;box-sizing:border-box;padding:${bz}px;border-radius:${Math.round(168 * k)}px;background:#050505;box-shadow:0 0 0 ${Math.round(5 * k)}px ${A.edge},0 0 0 ${Math.round(8 * k)}px #1b1712,0 40px 100px rgba(0,0,0,.6)}
  .sc{position:relative;width:${sw}px;height:${sh}px;border-radius:${Math.round(146 * k)}px;overflow:hidden;background:#000}
  .sc>img{display:block;width:100%;height:100%}
  .isl{position:absolute;left:50%;top:${14 * u}px;width:${125 * u}px;height:${37 * u}px;margin-left:-${62.5 * u}px;border-radius:99px;background:#000}
  </style><div class="cap" id="cap">${caption}</div><div class="ph"><div class="sc"><img src="data:image/png;base64,${raw.toString("base64")}"><div class="isl"></div></div></div>
  <script>const c = document.getElementById("cap"); let f = parseFloat(getComputedStyle(c).fontSize); while (c.scrollHeight > c.clientHeight + 1 && f > 40) { f -= 4; c.style.fontSize = f + "px"; }</script>`;
}

// ---------- each app: open it with the made-up collection, then take a shot ----------
async function newPage(browser, url, sz, owned) {
  const ctx = await browser.newContext({ viewport: { width: sz.vw, height: sz.vh }, deviceScaleFactor: 3, colorScheme: "dark", locale: "en-US", timezoneId: "America/Phoenix", hasTouch: false });
  await ctx.addInitScript(iphone, { products: A.products, lifetime: A.lifetime, owned, insets: INSETS });
  const page = await ctx.newPage();
  const errs = []; page.on("pageerror", (e) => errs.push(e.message + (process.env.SHOTS_DEBUG ? " " + e.stack : "")));
  await page.clock.setFixedTime(new Date(NOW));
  return { ctx, page, errs };
}
async function corkbark(browser, url, sz, i, owned) {
  const R = require("./reptile-store-shots.js");
  const { ctx, page, errs } = await newPage(browser, url, sz, owned);
  await page.goto(url); await page.waitForTimeout(400);
  await page.evaluate(R.seed); await page.reload(); await page.waitForTimeout(600);
  const h = {
    page, ctx, errs,
    tap: async (sel) => { await page.click(sel); await page.waitForTimeout(250); },
    showTop: async (sel) => { await page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(), bar = Math.max(...[...document.querySelectorAll(".appbar, .k-tabs")].filter((e) => getComputedStyle(e).position === "sticky").map((e) => (parseFloat(getComputedStyle(e).top) || 0) + e.getBoundingClientRect().height)); // (under the app bar and the sticky tabs)
      window.scrollBy(0, r.top - bar - 8); }, sel); await page.waitForTimeout(150); },
    blur: async () => { await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.waitForTimeout(100); },
  };
  let cap = null;
  if (i === "pro") { await h.tap('[data-act="tab"][data-t="more"]'); await h.tap('[data-act="more:pro"]'); await page.waitForTimeout(800); }
  else {
    const s = R.SHOTS[i];
    // 5: Pip's feeding (feeder, prey weight, the freezer count) fits the iPhone's sheet whole; the frog's long food list didn't
    cap = i === 4 ? (await h.tap(".fab"), await page.selectOption("#f_animal", "pip"), await page.waitForTimeout(300), await h.blur(), s.caption) : (await s.run(h)) || s.caption;
    await page.waitForTimeout(300); await hideToast(page);
    if (!s.keepCut && !process.env.SHOTS_NOTRIM) await R.trimRows(page);
    // in a sheet, whatever its button bar would cut is left out (a comparison card, a field)
    await page.evaluate(() => { const f = document.querySelector(".k-sheet-foot"); if (!f) return; const top = f.getBoundingClientRect().top;
      document.querySelectorAll(".k-sheet .cmp-row, .k-sheet label, .k-sheet .row2").forEach((e) => { if (e.getBoundingClientRect().bottom > top + 1) e.style.visibility = "hidden"; }); });
  }
  return { ctx, page, errs, cap };
}
async function leaflitter(browser, url, sz, i, owned) {
  const L = require("../apps/isopod/store/make-store.js");
  const { ctx, page, errs } = await newPage(browser, url, sz, owned);
  await page.goto(url); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForTimeout(500);
  await L.seed(page);
  await page.reload(); await page.waitForTimeout(600);
  let cap = null;
  if (i === "pro") {
    await page.locator('isopod-room-card >> [data-tab="more"]').first().click(); await page.waitForTimeout(300);
    await page.locator('isopod-room-card >> [data-app="pro"]').first().click(); await page.waitForTimeout(800);
  } else {
    const [c, , steps] = L.SHOTS[i]; await steps(page);
    if (i === 7) await page.evaluate(() => { // 8: the year's chart, its heading just under the app bar
      const R = document.querySelector("isopod-room-card").shadowRoot, ch = R.querySelector(".k-chart"), h = ch && ch.previousElementSibling;
      const bar = [...R.querySelectorAll(".k-bar, header")].map((e) => e.getBoundingClientRect().bottom).filter((b) => b < 200);
      if (h) window.scrollBy(0, h.getBoundingClientRect().top - Math.max(0, ...bar) - 12); });
    cap = c || `Which Springtails Suit Each Of ${await page.evaluate(() => ARC.ISOGUIDE.count())} Species And Morphs`;
  }
  await hideToast(page);
  return { ctx, page, errs, cap };
}

// every picture: a PNG of exactly this size, RGB (color type 2: no alpha channel, so no transparency)
function checkPng(f, W, H) {
  const b = fs.readFileSync(f), w = b.readUInt32BE(16), h = b.readUInt32BE(20), type = b[25];
  if (w !== W || h !== H || type !== 2) throw new Error(`${path.relative(ROOT, f)}: ${w}x${h}, PNG color type ${type} (wanted ${W}x${H}, RGB)`);
}
async function main() {
  const { tmp, www } = buildWww();
  const srv = await serve(www), url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const browser = await chromium.launch();
  const open = APP === "corkbark" ? corkbark : leaflitter;
  try {
    for (const sz of SIZES) {
      const dir = path.join(ROOT, A.out, "screenshots", sz.dir); fs.mkdirSync(dir, { recursive: true });
      const fpage = await (await browser.newContext({ viewport: { width: sz.W, height: sz.H }, deviceScaleFactor: 1 })).newPage();
      for (let i = 0; i < A.files.length; i++) {
        if (WANT.length && !WANT.includes(i + 1)) continue;
        const h = await open(browser, url, sz, i, true);
        await chrome(h.page); await h.page.waitForTimeout(150);
        // (Leaflitter's card draws again when the page changes: trimmed last, once it has settled)
        if (APP === "leaflitter" && !process.env.SHOTS_NOTRIM) { await h.page.waitForTimeout(600); await hideToast(h.page); await trimDeep(h.page); await h.page.waitForTimeout(100); }
        const raw = await h.page.screenshot();
        if (h.errs.length) throw new Error(A.files[i] + ": page errors: " + h.errs.join("; "));
        await h.ctx.close();
        await fpage.setContent(frameHtml(sz, h.cap, raw), { waitUntil: "load" }); await fpage.waitForTimeout(100);
        await fpage.screenshot({ path: path.join(dir, A.files[i] + ".png") }); checkPng(path.join(dir, A.files[i] + ".png"), sz.W, sz.H);
        console.log(`wrote ${A.out}/screenshots/${sz.dir}/${A.files[i]}.png  (${h.cap})`);
      }
    }
    if (!WANT.length || WANT.includes(9)) { // (9: just the Pro sheet)
      const h = await open(browser, url, SIZES[0], "pro", false);
      await chrome(h.page); await h.page.waitForTimeout(150);
      await h.page.screenshot({ path: path.join(ROOT, A.out, "pro-sheet.png") }); checkPng(path.join(ROOT, A.out, "pro-sheet.png"), 1320, 2868);
      if (h.errs.length) throw new Error("pro-sheet: page errors: " + h.errs.join("; "));
      await h.ctx.close();
      console.log(`wrote ${A.out}/pro-sheet.png`);
    }
  } finally { await browser.close(); srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
}
main().catch((e) => { console.error(e); process.exit(1); });
