// Leaflitter's store screenshots, v2 (the look Stephen approved for Siphon in scripts/store-shots-v2.js, Dec 2026), in
// Leaflitter's own colours: one specific thing only Leaflitter does per image, a concrete Title Case headline, layouts that
// change from image to image (a floating phone, cropped screen cards, a zoomed-in detail), 1 and 2 one panorama.
//   apps/isopod/store/screenshots-v2/1-8 (Google Play, 1080x1920) and compare.png (the new set over the current one)
//   store/ios-leaflitter/screenshots-v2/6.9/1-8 (1320x2868) and /6.5/1-8 (1284x2778): the same images on an iPhone frame
// Run: node scripts/isopod-store-shots-v2.js                 (everything)
//      node scripts/isopod-store-shots-v2.js play 3 5        (just Play images 3 and 5; ios = both iPhone sizes; 1 or 2 = the pair)
//      DEBUG=1 node scripts/isopod-store-shots-v2.js         (also writes the raw app captures to <tmp>/isopod-shots-v2/)
//
// Every screen part is the real current app (apps/isopod/src + the Isopod Grove card, built by apps/isopod/scripts/build.js
// as a store build: ISO_RELEASE=1, ISO_STORE=play or ios, cut by scripts/roomapp-store.js, no Home Assistant link) served
// on 127.0.0.1 in Playwright, with the made-up colonies of apps/isopod/store/make-store.js (Dairy Cow, Rubber Ducky, Zebra,
// Powder Orange, Magic Potion: no real keeper's bins or names), the clock fixed to Sun Dec 20 2026 10:00 (Arizona), and a
// stand-in for the store's billing with Pro owned (image 8: nothing bought, three colonies). The iPhone sets use the
// App Store build and an iPhone page (440x956, Dynamic Island and home indicator insets, 09:41).
// Photos: Stephen's own isopods (store/photos/isopod, Jennie's macro shots, Dec 2026), only 3, so each is used more than once
// with a different crop (see PH and photoBg): 1-orange-isopod across the 1 + 2 panorama and again on 8; 3-isopod-leaf's
// bare leaf veins (no isopod) behind 4 and the whole isopod on its leaf on 7; 2-yellow-isopod's cork bark (no isopod) behind
// 5. Where a card names one species (3: Dairy Cow and Zebra; 6: Rubber Ducky) no photo of an isopod sits beside it, so a
// photo never seems to label a species it isn't: those two keep the drawn leaf-litter pattern (drawLitter). Text sits on
// darkened parts of a photo, never on an isopod, and no screen part covers one.
// Touches to the captured screens: toasts hidden; on 3 the colony page's floating + Log button (over the form's corner) is
// hidden. The nav's tap-through guard is turned off (window.__isoTapGuardMs = 0) because the fixed clock never lets it run
// out. What each image does in the app:
//   1 the Colonies tab; 2 Today after Maintenance Days Wed + Sat are saved (More › Maintenance Days); 3 Dairy Cow's Log form
//   with Split › Into Zebra picked (the card's Keep Lines Pure check); 4 Dairy Cow's Count tile and Growth chart, and Colony
//   Tools › Split Into New Bins filled in; 5 the Sales Log's totals, the Buyer Book with two made-up people on the Waitlist,
//   and Dairy Cow's Bin Label; 6 the Species Guide on Rubber Ducky (facts, Bin Mates); 7 Money (December); 8 three colonies on
//   the free version.
// Tablet (Google Play 7" and 10") sets: node scripts/isopod-store-shots-v2.js --tablet [numbers]  writes the same eight
// images, with the same headlines and photos, in apps/isopod/store/screenshots-v2/tablet-7 (1440x2560) and /tablet-10
// (1800x3200), plus apps/isopod/store/screenshots-v2/compare-tablet.png: the Play build at an upright tablet's 800 x 1280 dp
// (its tablet layout: the wider colony grid, sheets and forms as centred dialogs), a drawn tablet with the whole screen,
// and the feature cropped from a screen beside or over it. scripts/store-shots-tablet.js has the sizes and the tablet; each
// image's tablet draw function is tdraw beside its phone one.
// iPad (App Store 13") set: node scripts/isopod-store-shots-v2.js --ipad [numbers]  writes the same eight images in
// store/ios-leaflitter/screenshots-v2/ipad-13 (2064x2752), plus compare-ipad.png beside it: the App Store build at a 13" iPad's
// 1032 x 1376 pt with an iPad's user agent (so the app says "iPad"), a drawn iPad with the whole screen and the feature cropped
// from it. scripts/store-shots-ipad.js has the size, the iPad and the rendering; each image's iPad draw function is idraw.
// They are for when Leaflitter ships on iPad (store/ipad.json, docs/launch/ipad.md); until then Leaflitter is iPhone-only.
// Needs Playwright with Chromium.
"use strict";
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http");
const { execFileSync } = require("child_process");
const L = require("../apps/isopod/store/make-store.js");
const T = require("./store-shots-tablet.js");
const I = require("./store-shots-ipad.js");

const ROOT = path.join(__dirname, "..");
const SRC = path.join(ROOT, "apps", "isopod", "src");
const OUT_PLAY = path.join(ROOT, "apps", "isopod", "store", "screenshots-v2"), OLD_PLAY = path.join(ROOT, "apps", "isopod", "store", "screenshots");
const OUT_IOS = path.join(ROOT, "store", "ios-leaflitter", "screenshots-v2");
const DEBUG = !!process.env.DEBUG, DBG = path.join(os.tmpdir(), "isopod-shots-v2");
const CFG = JSON.parse(fs.readFileSync(path.join(ROOT, "apps", "isopod", "app.config.json"), "utf8"));
const NOW = L.NOW;
const PHOTOS = path.join(ROOT, "store", "photos", "isopod");
const W = 1080; // every image is drawn 1080 wide, then scaled to the store's size

// the app's palette: its --k-* tokens (apps/isopod/src/index.html :root), read from the file so they can't drift
const K = (() => {
  const css = fs.readFileSync(path.join(SRC, "index.html"), "utf8"), v = (n) => { const m = new RegExp(`--k-${n}:\\s*([^;]+);`).exec(css); if (!m) throw new Error("no --k-" + n); return m[1].trim(); };
  return { bg: v("bg"), surface: v("surface"), surface2: v("surface-2"), surface3: v("surface-3"), line: v("line"), ink: v("ink"), muted: v("muted"), accent: v("accent"), onAccent: v("on-accent"), warn: v("warn"), late: v("late") };
})();
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const font = (f) => "data:font/woff2;base64," + fs.readFileSync(path.join(SRC, f)).toString("base64");

// the store targets: Play, then the two iPhone sizes (drawn 1080 wide at the size's own height, scaled up)
const TARGETS = {
  play: [{ key: "play", out: OUT_PLAY, W: 1080, H: 1920, store: "play", view: { width: 412, height: 870 }, ios: false }],
  ios: [{ key: "6.9", out: path.join(OUT_IOS, "6.9"), W: 1320, H: 2868, store: "ios", view: { width: 440, height: 956 }, ios: true },
    { key: "6.5", out: path.join(OUT_IOS, "6.5"), W: 1284, H: 2778, store: "ios", view: { width: 440, height: 956 }, ios: true }],
};
// (--tablet: Play's two tablet sizes, the 800 x 1280 tablet page at 2x, both drawn from one capture of each screen)
const TABLETS = T.SIZES.map((z) => ({ key: z.dir, out: path.join(OUT_PLAY, z.dir), W: z.w, H: z.h, store: "play", view: T.VIEW, dpr: T.DPR, ios: false, tablet: true }));
// (--ipad: the App Store's 13" iPad size, the 1032 x 1376 iPad page at 2x; tablet: true, so each capture keeps the whole screen)
const IPADS = [{ key: I.SIZE.dir, out: path.join(OUT_IOS, I.SIZE.dir), W: I.SIZE.w, H: I.SIZE.h, store: "ios", view: I.VIEW, dpr: I.DPR, ios: true, tablet: true, ipad: true }];
const INSETS = { top: 62, bottom: 34 };

// ---------- the store build's web files, in a temporary folder (as scripts/roomapp-ios-shots.js builds them) ----------
function buildWww(store) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "leaflitter-v2-")), www = path.join(tmp, "www");
  execFileSync(process.execPath, [path.join(ROOT, "apps", "isopod", "scripts", "build.js")], { env: { ...process.env, ISO_WWW: www, ISO_RELEASE: "1", ISO_STORE: store, ISO_PRO_FOR_ALL: "0", BUILD_NUMBER: "1", GITHUB_SHA: "" }, stdio: "pipe" });
  execFileSync(process.execPath, [path.join(ROOT, "scripts", "roomapp-store.js"), www, "--name", CFG.appName, "--id", CFG.appId], { stdio: "pipe" });
  if (fs.existsSync(path.join(www, "link.js"))) throw new Error("link.js in a store build");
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

// ---------- in the page, before the app's scripts: the platform, the insets and a stand-in for the store's billing ----------
function stub({ ios, owned, insets }) {
  const prices = { isopod_pro_yearly: ["$19.99", 19.99], isopod_pro_monthly: ["$2.99", 2.99], isopod_pro: ["$44.99", 44.99], isopod_pro_sub: ["$2.99", 2.99] };
  const NP = {
    getProducts: async ({ productIdentifiers }) => ({ products: (productIdentifiers || []).filter((id) => prices[id]).map((id) => ({ identifier: id, priceString: prices[id][0], price: prices[id][1], currencyCode: "USD", title: id })) }),
    getPurchases: async ({ productType } = {}) => ({ purchases: owned && productType !== "subs" ? [{ productIdentifier: "isopod_pro", transactionId: "1000000001", purchaseDate: "2026-11-01T17:00:00Z", purchaseState: ios ? undefined : "1", isAcknowledged: true, purchaseToken: "t" }] : [] }),
    purchaseProduct: async () => { throw Object.assign(new Error("cancelled"), { code: "USER_CANCELED" }); },
    restorePurchases: async () => ({}), acknowledgePurchase: async () => ({}), manageSubscriptions: async () => ({}), addListener: async () => ({ remove() {} }),
  };
  window.Capacitor = { getPlatform: () => (ios ? "ios" : "android"), isNativePlatform: () => false, Plugins: { NativePurchases: NP } };
  if (insets) { const set = () => { if (!document.documentElement) return; const s = document.documentElement.style; s.setProperty("--sat", insets.top + "px"); s.setProperty("--sab", insets.bottom + "px"); }; set(); document.addEventListener("DOMContentLoaded", set); }
}

// three made-up colonies only (image 8, the free version), entered the way make-store.js enters its five
async function seedThree(q) {
  const COL = [["Dairy Cow", "40", "laevis-dairy-cow", 90], ["Rubber Ducky", "12", "cubaris-rubber-ducky", 80], ["Zebra", "30", "armadillidium-maculatum", 70]];
  const LOG = [[40, { species: "Dairy Cow", event: "Count Update", quantity: "70" }], [30, { species: "Zebra", event: "Mancae Spotted" }], [12, { species: "Rubber Ducky", event: "Count Update", quantity: "18" }],
    [9, { species: "Zebra", event: "Calcium" }], [4, { species: "Dairy Cow", event: "Mancae Spotted" }], [2, { species: "Dairy Cow", event: "Misted & Fed" }], [2, { species: "Zebra", event: "Misted & Fed" }], [1, { species: "Rubber Ducky", event: "Misted & Fed" }]];
  const at = (ago) => new Date(new Date(NOW).getTime() - ago * 864e5);
  const run = (s, d) => q.evaluate(async ([s, d]) => { const r = await IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: s, service_data: d }); if (r && r.ok === false) throw new Error(JSON.stringify(d) + " " + r.error); }, [s, d]);
  await q.evaluate(async () => { const G = ARC.ISOGUIDE; for (let i = 0; i < 40 && !G.ensure(); i++) await new Promise((r) => setTimeout(r, 100)); if (!G.ensure()) throw new Error("the species guide didn't load"); });
  const steps = COL.map(([species, count, gid, ago]) => [ago, "isopod_add", { species, count, gid }]).concat(LOG.map(([ago, d]) => [ago, "isopod_log", d])).sort((x, y) => y[0] - x[0]);
  let k = 0;
  for (const [ago, s, d] of steps) {
    await q.clock.setFixedTime(new Date(at(ago).getTime() + ++k * 60e3));
    if (s === "isopod_add") { const g = await q.evaluate((id) => { const G = ARC.ISOGUIDE, e = G.byId(id); return e ? { guide: e.id, tgt: G.targets(e), care: G.careCard(e) } : null; }, d.gid); await run(s, { species: d.species, count: d.count, ...g }); }
    else await run(s, { ...d, date: at(ago).toISOString().slice(0, 10) });
  }
  await q.clock.setFixedTime(new Date(NOW));
}

// ---------- the app ----------
const CARD = "isopod-room-card";
async function openApp(browser, url, t, { owned = true, three = false } = {}) {
  // (iPad: an iPad's WebView user agent and touch screen, so the shared kit names the iPad, and the iPad's safe areas)
  const ctx = await browser.newContext({ viewport: t.view, deviceScaleFactor: t.dpr || 3, colorScheme: "dark", locale: "en-US", timezoneId: "America/Phoenix", ...(t.ipad ? { userAgent: I.UA, hasTouch: true } : {}) });
  await ctx.addInitScript(stub, { ios: t.ios, owned, insets: t.ipad ? I.INSETS : t.ios ? INSETS : null });
  const page = await ctx.newPage(), errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.clock.setFixedTime(new Date(NOW));
  await page.goto(url); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForTimeout(500);
  if (three) await seedThree(page); else await L.seed(page);
  await page.reload(); await page.waitForTimeout(700);
  // (the clock is fixed, so the nav's tap-through guard after a sheet closes would never run out: off)
  await page.evaluate(() => { window.__isoTapGuardMs = 0; });
  await page.evaluate(async () => { const G = ARC.ISOGUIDE; for (let i = 0; i < 40 && !G.ensure(); i++) await new Promise((r) => setTimeout(r, 100)); });
  const h = {
    page, ctx, errs, t,
    wait: (ms) => page.waitForTimeout(ms),
    tap: async (sel) => { await page.locator(`${CARD} >> ${sel}`).first().click(); await page.waitForTimeout(350); },
    tool: async (name) => { await page.evaluate((n) => ARC.ISOBREED.open(document.querySelector("isopod-room-card"), n), name); await page.waitForTimeout(450); },
  };
  return h;
}
const quiet = (h) => h.page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden");
  const R = document.querySelector("isopod-room-card").shadowRoot; R.querySelectorAll(".k-toast, #ctoast, .toast").forEach((e) => { e.style.display = "none"; });
  const a = R.activeElement || document.activeElement; if (a && a.blur) a.blur(); });
// the box (css px) from the top of the element `from` to the bottom of `to` (selectors or exact visible text, in the card's
// shadow root or the page); full width
async function span(h, from, to, { padTop = 14, padBot = 16, x = 0, width = null, within = null } = {}) {
  if (within) { const r = await h.page.evaluate((s) => { const e = document.querySelector(s) || document.querySelector("isopod-room-card").shadowRoot.querySelector(s); const b = e.getBoundingClientRect(); return { x: b.left, w: b.width }; }, within); x = r.x - 20; width = r.w + 40; }
  const r = await h.page.evaluate(([from, to]) => {
    const roots = [document.querySelector("isopod-room-card").shadowRoot, document];
    const find = (s) => {
      for (const R of roots) { try { const e = R.querySelector(s); if (e && e.getClientRects().length) return e; } catch (e) { /* not a selector */ } }
      const want = s.replace(/^\^/, "").toLowerCase(), pre = s.startsWith("^");
      const norm = (t) => t.replace(/\s+/g, " ").trim().toLowerCase();
      if (!pre) for (const R of roots) { const e = [...R.querySelectorAll("*")].find((e) => e.getClientRects().length && norm(e.textContent) === want && ![...e.children].some((c) => norm(c.textContent) === want)); if (e) return e; }
      // ("^Words": the smallest element whose words start so)
      if (pre) for (const R of roots) { const e = [...R.querySelectorAll("*")].filter((e) => e.getClientRects().length && norm(e.textContent).startsWith(want)).sort((a, b) => a.textContent.length - b.textContent.length)[0]; if (e) return e; }
      // (an element's own words, beside a line in a <small> or an icon)
      for (const R of roots) { const e = [...R.querySelectorAll("*")].find((e) => e.getClientRects().length && norm([...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" ")) === want); if (e) return e; }
      throw new Error("not found: " + s + " in " + (roots[0].querySelector("#isotoolov") || roots[1].body).innerText.slice(0, 300).replace(/\n/g, " | "));
    };
    const fe = find(from), a = fe.getBoundingClientRect(), b = find(to).getBoundingClientRect();
    const m = fe.closest(".modal"), mb = m && m.getBoundingClientRect();
    return { y: a.top, b: b.bottom, mx: mb && mb.width < innerWidth - 2 ? mb.left : null, mw: mb ? mb.width : null };
  }, [from, to]);
  if (!within && r.mx != null) { x = r.mx; width = r.mw; }
  return { x, y: Math.max(0, r.y - padTop), width: width || h.t.view.width - x, height: r.b - r.y + padTop + padBot };
}
const pic = (b64, clip, view) => ({ src: "data:image/png;base64," + b64, w: clip ? clip.width : view.width, h: clip ? clip.height : view.height });
async function grab(h, name, clip) {
  await quiet(h); await h.wait(200);
  const b64 = (await h.page.screenshot(clip ? { clip } : {})).toString("base64");
  if (DEBUG) { fs.mkdirSync(DBG, { recursive: true }); fs.writeFileSync(path.join(DBG, `${h.t.key}-${name}.png`), Buffer.from(b64, "base64")); }
  const p = pic(b64, clip, h.t.view);
  // (tablet: the whole screen at that moment too, and where the piece sits on it)
  if (h.t.tablet) { const f = (await h.page.screenshot()).toString("base64"); if (DEBUG) fs.writeFileSync(path.join(DBG, `${h.t.key}-${name}-full.png`), Buffer.from(f, "base64"));
    p.full = pic(f, null, h.t.view); p.r = clip ? { ...clip } : { x: 0, y: 0, ...h.t.view }; }
  return p;
}

// each returns {name: capture}; a capture is {src, w, h} (css px)
const CAP = {
  async colonies(h) { await tiles(h); return { colonies: await grab(h, "colonies") }; },
  async today(h) {
    // More › Maintenance Days: Wed and Sat, Closest (the sheet's chips, then Save), then the Today tab
    await h.tap('[data-tab="more"]'); await h.tap('[data-app="maint"]');
    for (const d of ["3", "6"]) await h.page.locator(`#sheetbody [data-md="${d}"]`).click();
    await h.wait(200);
    const chips = await grab(h, "maint", await span(h, "The days you do your care.", "#sheetbody .mdseg", { padTop: 22, padBot: 14, within: "#sheetbody" }));
    await h.page.locator("#mdsave").click(); await h.wait(1200);
    await h.tap('[data-tab="today"]'); await h.wait(400);
    // Today's Coming Up (the due dates, moved to those days)
    await h.page.evaluate(() => { const R = document.querySelector("isopod-room-card").shadowRoot, e = [...R.querySelectorAll(".k-sect")].find((e) => e.textContent.trim() === "Coming Up"); if (e) e.scrollIntoView({ block: "center" }); }); await h.wait(300);
    const tb = await todayBox(h);
    const today = await grab(h, "today", { x: 0, y: tb.y - 18, width: h.t.view.width, height: tb.b - tb.y + 22 }); // (the next card starts 6 px under the box)
    return { chips, today };
  },
  async lines(h) {
    await h.tap('[data-open="Dairy Cow"]'); await h.tap("#kdt-log");
    await h.page.locator(`${CARD} >> #ev`).selectOption("Split"); await h.wait(400);
    await h.page.locator(`${CARD} >> #qty`).fill("10").catch(() => {});
    await h.page.locator(`${CARD} >> #fsplit`).selectOption("Zebra"); await h.wait(500);
    await h.page.evaluate(() => { const e = document.querySelector("isopod-room-card").shadowRoot.getElementById("ev"); window.scrollBy(0, e.getBoundingClientRect().top - 210);
      const sc = e.closest(".modal"); if (sc && sc.scrollHeight > sc.clientHeight) sc.scrollTop += e.getBoundingClientRect().top - 210; });
    // (the colony page's floating + Log button, over the form's corner, is hidden for the crop)
    await h.page.evaluate(() => { const b = document.querySelector("isopod-room-card").shadowRoot.getElementById("isodfab"); if (b) b.style.visibility = "hidden"; });
    await h.wait(300);
    return { lines: await grab(h, "lines", await span(h, "#ev", "#fsplitwarn", { padTop: 14, padBot: 12 })) };
  },
  async counts(h) {
    await h.tap('[data-open="Dairy Cow"]');
    // the Count tile (the bin's count and when mancae were seen)
    const tile = await h.page.evaluate(() => { const R = document.querySelector("isopod-room-card").shadowRoot;
      const t = [...R.querySelectorAll("*")].filter((e) => e.getClientRects().length && /^Count/.test(e.textContent.trim()) && /Mancae Seen/.test(e.textContent)).sort((a, b) => a.textContent.length - b.textContent.length)[0];
      if (!t) return null; let el = t; while (el.parentElement && el.getBoundingClientRect().width < 120) el = el.parentElement; const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
    if (!tile) throw new Error("no Count tile");
    const count = await grab(h, "count-tile", { x: tile.x - 6, y: tile.y - 6, width: tile.width + 12, height: tile.height + 12 });
    await h.tap("#kdt-growth"); await h.wait(400);
    const growth = await grab(h, "growth", await span(h, "^Colony Size", "Sale Or Rehome", { padTop: 22, padBot: 22 }));
    await h.page.goBack().catch(() => {});
    await h.page.evaluate(() => { const c = document.querySelector("isopod-room-card"); c._state.open = null; c._render(); }); await h.wait(300);
    await h.tool("split");
    await h.page.locator(`${CARD} >> #sp_n`).fill("2"); await h.page.locator(`${CARD} >> #sp_each`).fill("10"); await h.wait(300);
    const split = await grab(h, "split", await span(h, "New Bins", "^New: Dairy Cow", { padTop: 6, padBot: 18 }));
    return { count, growth, split };
  },
  async sell(h) {
    // two made-up people waiting (Buyer Book › Add Someone, as a keeper types them)
    await h.tool("buyers");
    for (const [who, what] of [["Casey M.", "Rubber Ducky"], ["Jordan P.", "Magic Potion"]]) {
      await h.page.locator(`${CARD} >> #bb_new`).fill(who); await h.page.locator(`${CARD} >> #bb_newwant`).fill(what);
      await h.page.locator(`${CARD} >> #bb_add`).click(); await h.wait(500);
      if (!(await h.page.locator(`${CARD} >> #bb_new`).count())) await h.tool("buyers");
    }
    await h.tool("buyers"); await h.wait(300);
    const book = await grab(h, "buyers", await span(h, "Waitlist", "1 Entry · Last Dec 6", { padTop: 10, padBot: 26 }));
    await h.tool("sales");
    const sales = await grab(h, "sales", await span(h, "Sales Log", "Available List", { padTop: 20, padBot: 14 }));
    await h.page.evaluate(() => { const c = document.querySelector("isopod-room-card"); c._state.isoTool = null; c._render(); }); await h.wait(300);
    await h.tap('[data-open="Dairy Cow"]');
    await h.page.evaluate(() => document.querySelector("isopod-room-card").shadowRoot.getElementById("binlabel").click()); await h.wait(800);
    const lb = await h.page.evaluate(() => { const R = document.querySelector("isopod-room-card").shadowRoot;
      const t = [...R.querySelectorAll("*")].filter((e) => e.getClientRects().length && /Scan To Open In/.test(e.textContent) && /Dairy Cow/.test(e.textContent)).sort((a, b) => a.textContent.length - b.textContent.length)[0];
      if (!t) return null; const r = t.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
    if (!lb) throw new Error("no label preview");
    const label = await grab(h, "label", { x: lb.x - 4, y: lb.y - 4, width: lb.width + 8, height: lb.height + 8 });
    return { book, sales, label };
  },
  async guide(h) {
    const n = await h.page.evaluate(() => ARC.ISOGUIDE.count());
    await h.page.evaluate(() => { const c = document.querySelector("isopod-room-card"); ARC.ISOGUIDE.open(c, null); c._state.gSel = "cubaris-rubber-ducky"; c._render(); }); await h.wait(500);
    const facts = await grab(h, "guide", await span(h, "Rubber Ducky", "Springtails", { padTop: 18, padBot: 9 }));
    await h.page.evaluate(() => document.querySelector("isopod-room-card").shadowRoot.getElementById("gmixes").scrollIntoView({ block: "center" })); await h.wait(300);
    const mb = await h.page.evaluate(() => { const m = document.querySelector("isopod-room-card").shadowRoot.getElementById("gmixes");
      const rows = [...m.querySelectorAll("*")].filter((e) => e.getClientRects().length && /^[A-Z][\w ]* Springtails\s*Shares/.test(e.textContent.trim()) && e.getBoundingClientRect().height < 90);
      const outer = rows.filter((e) => !rows.some((o) => o !== e && o.contains(e)));
      const hd = [...m.querySelectorAll("*")].find((e) => e.textContent.trim() === "Bin Mates"), md = m.closest(".modal").getBoundingClientRect();
      if (outer.length < 2 || !hd) return null; return { y: hd.getBoundingClientRect().top, b: outer[1].getBoundingClientRect().bottom, x: md.left, w: md.width }; });
    if (!mb) throw new Error("no Bin Mates springtails");
    const mates = await grab(h, "guide-mates", { x: mb.x, y: mb.y - 6, width: mb.w, height: mb.b - mb.y + 8 }); // (the rows touch: no room under the second)
    return { facts, mates, n };
  },
  async money(h) {
    await h.tap('[data-tab="money"]'); await h.wait(400);
    const screen = await grab(h, "money");
    const tiles = await grab(h, "money-tiles", await span(h, "December 2026", "Sale Or Trade", { padTop: 16, padBot: 20 }));
    return { money: screen, tiles };
  },
  async free(h) {
    await tiles(h);
    return { free: await grab(h, "free") };
  },
};
// (tablet) the Colonies tab as tiles, its wider grid (the list keeps a phone's width there, in the left half)
const tiles = async (h) => { if (h.t.tablet) { await h.tap('[data-kview="cards"]'); await h.wait(300); } };
// the bottom of Today's Coming Up box
const todayBox = (h) => h.page.evaluate(() => { const R = document.querySelector("isopod-room-card").shadowRoot;
  const head = [...R.querySelectorAll(".k-sect")].find((e) => e.getClientRects().length && e.textContent.trim() === "Coming Up");
  if (!head) throw new Error("no Coming Up on Today");
  // (its rows follow the heading as siblings, up to the next heading or another kind of card)
  let b = head.getBoundingClientRect().bottom, n = head.nextElementSibling; const cls = n && n.className;
  for (; n && n.className === cls && !n.querySelector("button"); n = n.nextElementSibling) b = Math.max(b, n.getBoundingClientRect().bottom);
  return { y: head.getBoundingClientRect().top, b }; });

// ---------- drawing ----------
const ICONS = `<svg viewBox="0 0 92 24" width="62" height="16" fill="${K.ink}" aria-hidden="true"><path d="M2 20h3v-4H2zM7 20h3v-8H7zM12 20h3V8h-3zM17 20h3V4h-3z"/><path d="M40 20.5l-4.2-4.6a6.2 6.2 0 0 1 8.4 0zM33.3 13.4a9.8 9.8 0 0 1 13.4 0l2.2-2.4a13 13 0 0 0-17.8 0zM29 9a16 16 0 0 1 22 0l2.2-2.4a19.2 19.2 0 0 0-26.4 0z"/><rect x="61" y="6" width="25" height="13" rx="3.5" fill="none" stroke="${K.ink}" stroke-width="2"/><rect x="64" y="9" width="17" height="7" rx="1.5"/><rect x="87.5" y="10" width="2.5" height="5" rx="1"/></svg>`;
const IOS_ICONS = `<svg viewBox="0 0 80 14" width="80" height="14" fill="#fff"><path d="M0 9h3v4H0zM5 7h3v6H5zM10 4h3v9h-3zM15 1h3v12h-3z"/><path d="M34 13l-3-3.2a4.4 4.4 0 0 1 6 0zM29 7.9a7.4 7.4 0 0 1 10 0l1.7-1.9a10 10 0 0 0-13.4 0zM25.7 4.4a12.3 12.3 0 0 1 16.6 0L44 2.5a15 15 0 0 0-20 0z"/><rect x="50" y="1" width="24" height="12" rx="3.6" fill="none" stroke="#fff" stroke-opacity=".5"/><rect x="52" y="3" width="20" height="8" rx="2"/><path d="M75.5 5v4c1-.3 1.6-1.1 1.6-2s-.6-1.7-1.6-2z" opacity=".5"/></svg>`;
// a phone `w` px wide showing the whole-screen capture `p`: an Android phone with a 10:00 status bar above the app (Play), or
// an iPhone with its Dynamic Island and 09:41 over the app's top inset, and the home indicator (App Store)
function phone(p, w, { x, y, ios }) {
  const bez = Math.round(w * (ios ? 0.03 : 0.022)), sw = w - 2 * bez, k = sw / p.w, rad = Math.round(w * (ios ? 0.15 : 0.12));
  if (ios) {
    const sh = Math.round(p.h * k), u = sw / 440;
    return `<div class="phone ios" style="left:${x}px;top:${y}px;width:${w}px;height:${sh + 2 * bez}px;padding:${bez}px;border-radius:${rad}px">
      <div class="pscr" style="border-radius:${rad - bez}px"><img src="${p.src}" style="width:${sw}px;height:${sh}px">
      <div class="ist" style="height:${Math.round(54 * u)}px;padding:${Math.round(18 * u)}px ${Math.round(28 * u)}px 0 ${Math.round(46 * u)}px;font-size:${Math.round(17 * u)}px"><b>09:41</b><span style="display:block;width:${Math.round(80 * u)}px">${IOS_ICONS.replace('width="80" height="14"', `width="${Math.round(80 * u)}" height="${Math.round(14 * u)}"`)}</span></div>
      <div class="isl" style="top:${Math.round(12 * u)}px;width:${Math.round(124 * u)}px;height:${Math.round(36 * u)}px;margin-left:-${Math.round(62 * u)}px"></div>
      <div class="hbar" style="bottom:${Math.round(8 * u)}px;width:${Math.round(140 * u)}px;height:${Math.max(3, Math.round(5 * u))}px;margin-left:-${Math.round(70 * u)}px"></div></div></div>`;
  }
  const st = Math.round(24 * k), sh = Math.round(p.h * k) + st;
  return `<div class="phone" style="left:${x}px;top:${y}px;width:${w}px;height:${sh + 2 * bez}px;padding:${bez}px;border-radius:${rad}px">
    <div class="pscr" style="border-radius:${rad - bez}px"><div class="pst" style="height:${st}px;font-size:${Math.round(st * 0.5)}px;padding:0 ${Math.round(st * 1.1)}px"><span>10:00</span>${ICONS}</div>
    <div class="phole" style="width:${Math.round(st * 0.42)}px;height:${Math.round(st * 0.42)}px;top:${Math.round(st * 0.29)}px"></div>
    <img src="${p.src}" style="width:${sw}px;height:${Math.round(p.h * k)}px"></div></div>`;
}
const phoneH = (p, w, ios) => { const bez = Math.round(w * (ios ? 0.03 : 0.022)), k = (w - 2 * bez) / p.w; return Math.round(p.h * k) + (ios ? 0 : Math.round(24 * k)) + 2 * bez; };
// a cropped piece of the screen as a floating card, `w` px wide
function card(p, w, { x, y, r = 34, style = "" }) {
  return `<div class="card" style="left:${x}px;top:${y}px;width:${w}px;border-radius:${r}px;${style}"><img src="${p.src}" style="width:${w}px;height:${cardH(p, w)}px"></div>`;
}
const cardH = (p, w) => Math.round(p.h * w / p.w);

// the backdrop: a drawn leaf-litter floor (no photos of bins in the repo), leaves in the app's browns with a few in its
// leaf green, the same seed every run; `w` wide (2160 for the panorama), `h` high
function drawLitter(w, h, { seed = 7, dim = 0.55, top = 0, height = h } = {}) {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const cols = [K.surface, K.surface2, K.surface3, K.line, "#5a3d24", "#6b4a2a", "#7a5530"];
  const leaf = (cx, cy, L, ang, col, op) => {
    const wd = L * (0.32 + rnd() * 0.2);
    return `<g transform="translate(${cx.toFixed(0)} ${cy.toFixed(0)}) rotate(${ang.toFixed(0)})" opacity="${op.toFixed(2)}"><path d="M${-L / 2} 0 C ${-L / 4} ${-wd} ${L / 4} ${-wd} ${L / 2} 0 C ${L / 4} ${wd} ${-L / 4} ${wd} ${-L / 2} 0Z" fill="${col}"/><path d="M${-L / 2} 0 L ${L / 2} 0" stroke="${K.bg}" stroke-opacity=".45" stroke-width="${Math.max(2, L / 80)}"/>${[-0.25, 0, 0.25].map((f) => `<path d="M${f * L} 0 L ${f * L + L / 7} ${-wd * 0.55} M${f * L} 0 L ${f * L + L / 7} ${wd * 0.55}" stroke="${K.bg}" stroke-opacity=".3" stroke-width="${Math.max(1.5, L / 120)}"/>`).join("")}</g>`;
  };
  let g = "";
  const n = Math.round((w * height) / 9000);
  for (let i = 0; i < n; i++) { const L = 90 + rnd() * 260, green = rnd() < 0.05; g += leaf(rnd() * w, top + rnd() * height, L, rnd() * 360, green ? K.accent : cols[Math.floor(rnd() * cols.length)], green ? 0.18 + rnd() * 0.12 : 0.5 + rnd() * 0.45); }
  return `<svg class="abs" style="left:0;top:0" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><filter id="lb${seed}"><feGaussianBlur stdDeviation="2.2"/></filter></defs><rect width="${w}" height="${h}" fill="${K.bg}"/><g filter="url(#lb${seed})">${g}</g></svg>
    <div class="abs" style="left:0;top:0;width:${w}px;height:${h}px;background:${rgba(K.bg, dim)}"></div>`;
}

// the photos: each one's size and the isopod's box in it (px of the original: left, top, right, bottom, legs and antennae in)
const PH = {
  orange: { f: "1-orange-isopod.jpg", w: 1536, h: 2048, bug: [415, 960, 1060, 1345] },
  yellow: { f: "2-yellow-isopod.jpg", w: 2048, h: 1536, bug: [735, 780, 1230, 1105] },
  leaf: { f: "3-isopod-leaf.jpg", w: 2048, h: 1153, bug: [945, 385, 1240, 760] },
};
const phSrc = (k) => PH[k].src || (PH[k].src = "data:image/jpeg;base64," + fs.readFileSync(path.join(PHOTOS, PH[k].f)).toString("base64"));
// where the isopod of photo `k` lands at scale `s` with its centre at `at`: [left, top, right, bottom]
const bugAt = (k, s, at) => { const b = PH[k].bug, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; return [at[0] + (b[0] - cx) * s, at[1] + (b[1] - cy) * s, at[0] + (b[2] - cx) * s, at[1] + (b[3] - cy) * s]; };
// photo `k` in a box (x, y, w, h) at scale `s` (of the original), placed either with its isopod's centre at `at` or with the
// original's point `from` at the box's top left. Where the photo doesn't reach the box's edge it fades (`feather` px) into
// a blurred, darker copy of the same photo (its out-of-focus part, `fillPos`), so the backdrop stays one picture
function photoBg(k, { x = 0, y = 0, w, h, s, at, from, filter = "", feather = 200, fill = "blur(40px) brightness(.5) saturate(1.1)", fillPos = "50% 0%" }) {
  const P = PH[k], pw = Math.round(P.w * s), ph = Math.round(P.h * s);
  let ox, oy;
  if (at) { const b = bugAt(k, s, at); ox = b[0] - P.bug[0] * s; oy = b[1] - P.bug[1] * s; } else { ox = -from[0] * s; oy = -from[1] * s; }
  ox = Math.round(ox); oy = Math.round(oy);
  const fl = ox > 0 ? feather : 0, ft = oy > 0 ? feather : 0, fr = ox + pw < w ? feather : 0, fb = oy + ph < h ? feather : 0, covers = !(fl || ft || fr || fb);
  const mask = covers ? "" : `-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 ${fl}px,#000 calc(100% - ${fr}px),transparent 100%),linear-gradient(180deg,transparent 0,#000 ${ft}px,#000 calc(100% - ${fb}px),transparent 100%);-webkit-mask-composite:source-in;mask-composite:intersect;`;
  return `<div class="abs" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;overflow:hidden">
    ${covers ? "" : `<img src="${phSrc(k)}" style="position:absolute;display:block;left:-80px;top:-80px;width:${w + 160}px;height:${h + 160}px;object-fit:cover;object-position:${fillPos};filter:${fill}">`}
    <img src="${phSrc(k)}" style="position:absolute;display:block;left:${ox}px;top:${oy}px;width:${pw}px;height:${ph}px;filter:${filter};${mask}"></div>`;
}

const BASE = () => `
  @font-face{font-family:"Cormorant Garamond";font-weight:700;src:url(${font("cormorant-garamond-700.woff2")}) format("woff2")}
  @font-face{font-family:"Cormorant Garamond";font-weight:600;src:url(${font("cormorant-garamond-600.woff2")}) format("woff2")}
  *{box-sizing:border-box}
  html,body{margin:0;background:${K.bg};font-family:"Inter","Roboto",system-ui,sans-serif;color:${K.ink};overflow:hidden}
  #st{position:relative;overflow:hidden;transform-origin:0 0}
  .abs,.phone,.card,.hl,.kick,.sub.abs{position:absolute}
  .hl{font-family:"Cormorant Garamond",Georgia,serif;font-weight:700;letter-spacing:-1px;line-height:.98;color:${K.ink};text-wrap:balance}
  .hl em{font-style:normal;color:${K.accent}}
  .sub{font-weight:500;color:${K.muted};line-height:1.3;font-size:40px}
  .sub b{color:${K.ink};font-weight:700}
  .kick{font-weight:700;font-size:30px;color:${K.accent};letter-spacing:.5px;display:flex;align-items:center;gap:14px}
  .kick i{display:block;width:44px;height:4px;border-radius:2px;background:${K.accent}}
  .head{position:absolute;display:flex;flex-direction:column;align-items:flex-start}
  .head .kick,.head .hl,.head .sub{position:static}
  .head .kick{margin-bottom:22px}
  .head .sub{margin-top:24px}
  .phone{background:linear-gradient(160deg,#3a3026 0%,#0e0a07 20%,#070504 80%,#2e261e 100%);box-shadow:0 0 0 2px #4a3c2e,0 50px 100px rgba(0,0,0,.65),0 12px 30px rgba(0,0,0,.45)}
  .phone.ios{background:#050505;box-shadow:0 0 0 5px ${K.line},0 0 0 8px #1b1209,0 50px 100px rgba(0,0,0,.65)}
  .pscr{position:relative;overflow:hidden;background:${K.bg};width:100%;height:100%}
  .pst{display:flex;align-items:center;justify-content:space-between;color:${K.ink};font-weight:600;background:${K.bg}}
  .phole{position:absolute;left:50%;transform:translateX(-50%);border-radius:50%;background:#000}
  .ist{position:absolute;left:0;right:0;top:0;display:flex;justify-content:space-between;align-items:center;color:#fff;font-weight:600;font-family:-apple-system,"SF Pro Text","Inter",sans-serif}
  .ist b{font-weight:600}
  .isl{position:absolute;left:50%;border-radius:99px;background:#000}
  .hbar{position:absolute;left:50%;border-radius:3px;background:#fff;opacity:.85}
  .pscr img,.card img{display:block}
  .card{overflow:hidden;background:${K.bg};border:2px solid ${rgba(K.muted, 0.22)};box-shadow:0 40px 90px rgba(0,0,0,.6),0 10px 26px rgba(0,0,0,.4)}
`;
// one page: `w` wide (1080, or 2160 for the panorama) by `h` (the target's height at 1080 wide), scaled by `k` to the store size
const page = (w, h, k, body) => `<!doctype html><html><head><meta charset="utf-8"><style>${BASE()}html,body{width:${Math.ceil(w * k)}px;height:${Math.ceil(h * k)}px}#st{width:${w}px;height:${h}px;transform:scale(${k})}</style></head><body><div id="st">${body}</div></body></html>`;

// ---------- the images ----------
// each draw(c, f) gets the captures and the frame {H, ios} (H: the height at 1080 wide; 1920 for Play, ~2346 for an iPhone)
const IMAGES = [
  { n: [1, 2], files: ["1-colonies.png", "2-care-days.png"], caps: ["colonies", "today"], wide: true, draw: drawPanorama, tdraw: tPanorama, idraw: iPanorama,
    say: ["Every Colony, Every Count", "Care On Your Days"] },
  { n: [3], files: ["3-lines-pure.png"], caps: ["lines"], draw: drawLines, tdraw: tLines, idraw: iLines, say: ["Keep Lines Pure: Lines And Morphs, Never Mixed"] },
  { n: [4], files: ["4-splits.png"], caps: ["counts"], draw: drawCounts, tdraw: tCounts, idraw: iCounts, say: ["Split A Colony. Watch It Grow."] },
  { n: [5], files: ["5-selling.png"], caps: ["sell"], draw: drawSell, tdraw: tSell, idraw: iSell, say: ["Sell Starters Like A Breeder"] },
  { n: [6], files: ["6-guide.png"], caps: ["guide"], draw: drawGuide, tdraw: tGuide, idraw: iGuide, say: ["Care For {N} Species And Morphs"] },
  { n: [7], files: ["7-money.png"], caps: ["money"], draw: drawMoney, tdraw: tMoney, idraw: iMoney, say: ["Do Your Isopods Pay For Themselves?"] },
  { n: [8], files: ["8-free.png"], caps: ["free"], free: true, draw: drawFree, tdraw: tFree, idraw: iFree, say: [`Free For ${CFG.freeColonies} Colonies. No Ads.`] },
];

// the headline block: a kicker, the headline (its last words in the accent) and a line under it, in the flow so nothing overlaps
const head = ({ x = 66, top, kick, hl, size, sub, subSize = 40, width = 950 }) => `<div class="head" style="left:${x}px;top:${top}px;width:${width}px">
  ${kick ? `<div class="kick"><i></i>${kick}</div>` : ""}<div class="hl" style="font-size:${size}px;width:${width}px">${hl}</div>${sub ? `<div class="sub" style="font-size:${subSize}px;width:${width - 20}px">${sub}</div>` : ""}</div>`;
const shade = (w, h, stops) => `<div class="abs" style="left:0;top:0;width:${w}px;height:${h}px;background:linear-gradient(180deg,${stops.map(([a, p]) => `${rgba(K.bg, a)} ${p}%`).join(",")})"></div>`;

// 1 + 2: the orange isopod across both frames: frame 1 the isopod under the headline and a phone on the Colonies tab below
// it (cut by the bottom edge, clear of the isopod); frame 2 the photo's soft background with the Maintenance Days chips and
// Today's Coming Up, which lands on them
function drawPanorama(c, f) {
  const { H, ios } = f, WW = 2 * W, ex = H - 1920, top = 110 + Math.round(ex * 0.12);
  const s = 1.12, at = [560, 800 + Math.round(ex * 0.3)], bug = bugAt("orange", s, at);
  const pw = 660, px = 250, py = Math.round(bug[3]) + 46;
  const cw = 920, cx = W + 60, cy = 680 + Math.round(ex * 0.35), ch = cardH(c.chips, cw);
  const tw = 960, tx = WW - tw - 40, ty = cy + ch + 80 + Math.round(ex * 0.3);
  const y0 = Math.round(bug[1] / H * 100), y1 = Math.round(bug[3] / H * 100);
  return `${photoBg("orange", { w: WW, h: H, s, at, filter: "brightness(.9) saturate(1.12)", feather: 420, fill: "blur(22px) brightness(.7) saturate(1.15)", fillPos: "50% 30%" })}
    ${shade(WW, H, [[0.92, 0], [0.8, y0 - 14], [0.12, y0 - 2], [0.05, y1], [0.55, y1 + 8], [0.8, 100]])}
    <div class="abs" style="left:${W}px;top:0;width:${W}px;height:${H}px;background:linear-gradient(90deg,${rgba(K.bg, 0)},${rgba(K.bg, 0.2)} 40%)"></div>
    ${head({ x: 80, top, kick: "Leaflitter · Isopod Keeper", hl: "Every Colony, <em>Every Count</em>", size: 150 })}
    ${phone(c.colonies, pw, { x: px, y: py, ios })}
    ${head({ x: W + 76, top: top + 52, hl: "Care On <em>Your Days</em>", size: 150, sub: "Pick Wed And Sat: Due Dates Move To Them" })}
    ${card(c.chips, cw, { x: cx, y: cy, r: 40, style: `border-color:${rgba(K.accent, 0.5)}` })}
    ${card(c.today, tw, { x: tx, y: ty, r: 40 })}`;
}
// 3: Keep Lines Pure: big type, then the split refused, zoomed in edge to edge
function drawLines(c, f) {
  const { H } = f, ex = H - 1920, mw = W - 60, my = 700 + Math.round(ex * 0.7), mh = cardH(c.lines, mw);
  return `${drawLitter(W, H, { seed: 23, dim: 0.72 })}
    <div class="abs" style="left:0;top:0;width:${W}px;height:${H}px;background:radial-gradient(70% 30% at 85% 10%,${rgba(K.accent, 0.12)},transparent 100%)"></div>
    ${head({ top: 104 + Math.round(ex * 0.2), kick: "Keep Lines Pure", hl: "Lines And Morphs, <em>Never Mixed</em>", size: 132, sub: "A Split Into Another Line's Bin Is Stopped Before It Happens", subSize: 38 })}
    ${card(c.lines, mw, { x: 30, y: my, r: 40, style: `border-color:${rgba(K.warn, 0.55)}` })}
    <div class="sub abs" style="left:70px;top:${my + mh + 46}px;width:940px;font-size:36px">Each Bin Keeps One Line: Its Own Source And Generation</div>`;
}
// 4: the colony's growth chart, the Count tile pulled out over it, the Split sheet below, over a close crop of the bare leaf
// in 3-isopod-leaf (its veins only: the isopod is left out, so it doesn't stand for Dairy Cow)
function drawCounts(c, f) {
  const { H } = f, ex = H - 1920, gw = W - 80, gy = 490 + Math.round(ex * 0.45), gh = cardH(c.growth, gw);
  const tw = 430, ty = gy + gh - 150 + Math.round(ex * 0.15);
  const sw = 960, sh = cardH(c.split, sw), sy = Math.max(ty + cardH(c.count, tw) + 50, H - sh - 80);
  return `${photoBg("leaf", { w: W, h: H, s: H / 1100, from: [1300, 20], filter: "blur(2px) brightness(.62) saturate(1.1)" })}${shade(W, H, [[0.9, 0], [0.62, 22], [0.4, 50], [0.65, 100]])}
    ${head({ top: 96 + Math.round(ex * 0.15), kick: "Splits And Counts", hl: "Split A Colony. <em>Watch It Grow.</em>", size: 140 })}
    ${card(c.growth, gw, { x: 40, y: gy, r: 36 })}
    ${card(c.count, tw, { x: W - tw - 50, y: ty, r: 30, style: `border-color:${rgba(K.accent, 0.55)};transform:rotate(2deg)` })}
    ${card(c.split, sw, { x: 40, y: sy, r: 36 })}`;
}
// 5: selling: the Sales Log totals, the Waitlist, and a bin label with its QR code, tilted over them, on the soft bark of
// 2-yellow-isopod (the cork bark left of the isopod, which is left out: the cards name Rubber Ducky, Magic Potion and Dairy Cow)
function drawSell(c, f) {
  const { H } = f, ex = H - 1920, sw = W - 80, sy = 540 + Math.round(ex * 0.3), sh = cardH(c.sales, sw);
  const bw = 780, by = sy + sh + 40 + Math.round(ex * 0.3), bh = cardH(c.book, bw);
  const lw = 760, lh = cardH(c.label, lw), ly = Math.min(by + bh - 90 + Math.round(ex * 0.15), H - lh - 70);
  const s = Math.max(W / 690, H / 1536);
  return `${photoBg("yellow", { w: W, h: H, s, from: [0, (1536 - H / s) / 2], filter: "blur(1.5px) brightness(.6) saturate(1.1)" })}${shade(W, H, [[0.92, 0], [0.6, 28], [0.45, 60], [0.65, 100]])}
    ${head({ top: 92 + Math.round(ex * 0.15), kick: "Selling", hl: "Sell Starters <em>Like A Breeder</em>", size: 132, sub: "Buyer Book, Waitlist, Available List And QR Bin Labels", subSize: 36 })}
    ${card(c.sales, sw, { x: 40, y: sy, r: 36 })}
    ${card(c.book, bw, { x: W - bw - 40, y: by, r: 36 })}
    ${card(c.label, lw, { x: 50, y: ly, r: 26, style: "border:0;transform:rotate(-3deg);box-shadow:0 50px 100px rgba(0,0,0,.75)" })}`;
}
// 6: the guide's size, big; one species' care facts, and the springtails that suit its bin
function drawGuide(c, f) {
  const { H } = f, ex = H - 1920, fw = 940, fy = 600 + Math.round(ex * 0.4), fh = cardH(c.facts, fw);
  const mw = 800, mh = cardH(c.mates, mw), my = Math.min(fy + fh + 40 + Math.round(ex * 0.35), H - mh - 50);
  return `${drawLitter(W, H, { seed: 53, dim: 0.66 })}${shade(W, H, [[0.9, 0], [0.4, 40], [0.8, 100]])}
    <div class="kick" style="left:70px;top:${100 + Math.round(ex * 0.15)}px"><i></i>Species Guide</div>
    <div class="abs" style="left:62px;top:${140 + Math.round(ex * 0.15)}px;display:flex;align-items:flex-end;gap:30px">
      <div style="font:700 300px/0.9 'Cormorant Garamond',Georgia;color:${K.accent};letter-spacing:-6px">${c.n}</div>
      <div class="hl" style="position:static;font-size:96px;line-height:.95;padding-bottom:22px">Species<br>And Morphs</div></div>
    <div class="sub abs" style="left:70px;top:${468 + Math.round(ex * 0.2)}px;width:940px">Care For Each, And Which Springtails Suit Its Bin</div>
    ${card(c.facts, fw, { x: 40, y: fy, r: 36 })}
    ${card(c.mates, mw, { x: W - mw - 40, y: my, r: 32, style: `border-color:${rgba(K.accent, 0.5)}` })}`;
}
// 7: a phone on Money cut by the bottom edge, its In / Spent / Net row pulled out big right over the phone's own row (so it
// isn't shown twice); 3-isopod-leaf under them, the isopod on its leaf left of the phone and above the row
function drawMoney(c, f) {
  const { H, ios } = f, ex = H - 1920, pw = 600, px = 440;
  const y0 = 620 + Math.round(ex * 0.3), s = Math.min(1.12, (H - y0) / 1153), at = [222, 985 + Math.round(ex * 0.35) - y0], bug = bugAt("leaf", s, at);
  const tw = 1000, ty = Math.round(y0 + bug[3] + 56), py = ty - 120;
  const pct = (y) => Math.round(y / H * 1000) / 10;
  return `${photoBg("leaf", { y: y0, w: W, h: H - y0, s, at, filter: "brightness(.95) saturate(1.1)", fill: "blur(30px) brightness(.5) saturate(1.1)", fillPos: "80% 50%" })}
    <div class="abs" style="left:0;top:0;width:${W}px;height:${y0 + 2}px;background:${K.bg}"></div>
    ${shade(W, H, [[1, 0], [1, pct(y0 + 30)], [0.12, pct(y0 + bug[1] - 16)], [0.1, pct(y0 + bug[3])], [0.55, pct(ty + 200)], [0.7, 100]])}
    ${head({ top: 96 + Math.round(ex * 0.15), kick: "Money", hl: "Do Your Isopods <em>Pay For Themselves?</em>", size: 140, sub: "Every Sale, Purchase And Fee, Month By Month" })}
    ${phone(c.money, pw, { x: px, y: py, ios })}
    ${card(c.tiles, tw, { x: 40, y: ty, r: 36, style: "padding:20px 0" })}`;
}
// 8: the price, big, and the Colonies tab of three colonies on the free version, the orange isopod beside it (a closer,
// smaller crop than 1's)
function drawFree(c, f) {
  const { H, ios } = f, ex = H - 1920, pw = 560, px = 50, py = 930 + Math.round(ex * 0.45);
  const s = 0.62, at = [835, py + 230 + Math.round(ex * 0.1)], bug = bugAt("orange", s, at);
  const y0 = Math.round(bug[1] / H * 100), y1 = Math.round(bug[3] / H * 100);
  return `${photoBg("orange", { w: W, h: H, s, at, filter: "brightness(.92) saturate(1.12)" })}
    ${shade(W, H, [[0.9, 0], [0.82, y0 - 16], [0.12, y0 - 3], [0.08, y1 + 2], [0.6, 100]])}
    ${head({ x: 62, top: 110 + Math.round(ex * 0.2), hl: `Free For ${CFG.freeColonies} Colonies. <em>No Ads.</em>`, size: 176, sub: `No Account Needed. ${CFG.appName} Pro Adds Unlimited Colonies, Claims And Holds.` })}
    ${phone(c.free, pw, { x: px, y: py, ios })}`;
}

// ---------- the tablet images (--tablet) ----------
// The same headlines and photos as the phone images (f.H is 1920: no extra height), a drawn tablet showing the whole tablet
// screen, and the feature cropped from a screen as for the phone (at the tablet's width; the sheets are centred dialogs
// there, so their crops are narrow and come out bigger). Text never on an isopod, and no screen part covers one.
const tab = (p, w, o) => T.tablet(p, w, { ...o, icons: ICONS });
// 1 + 2: the orange isopod across both frames: frame 1 the isopod under the headline and a tablet on the Colonies tiles below
// it; frame 2 the photo's soft background with the Maintenance Days chips, and a tablet on Today (Coming Up lands on them)
function tPanorama(c, f) {
  const { H } = f, WW = 2 * W, top = 110, s = 1.12, at = [560, 800], bug = bugAt("orange", s, at);
  const tw = 840, tx = 120, ty = Math.round(bug[3]) + 46;
  const cw = 920, cx = W + 80, cy = 640, ch = cardH(c.chips, cw), dw = 860, dx = W + (W - dw) / 2, dy = cy + ch + 70;
  const y0 = Math.round(bug[1] / H * 100), y1 = Math.round(bug[3] / H * 100);
  return `${photoBg("orange", { w: WW, h: H, s, at, filter: "brightness(.9) saturate(1.12)", feather: 420, fill: "blur(22px) brightness(.7) saturate(1.15)", fillPos: "50% 30%" })}
    ${shade(WW, H, [[0.92, 0], [0.8, y0 - 14], [0.12, y0 - 2], [0.05, y1], [0.55, y1 + 8], [0.8, 100]])}
    <div class="abs" style="left:${W}px;top:0;width:${W}px;height:${H}px;background:linear-gradient(90deg,${rgba(K.bg, 0)},${rgba(K.bg, 0.2)} 40%)"></div>
    ${head({ x: 80, top, kick: "Leaflitter · Isopod Keeper", hl: "Every Colony, <em>Every Count</em>", size: 150 })}
    ${tab(c.colonies, tw, { x: tx, y: ty })}
    ${head({ x: W + 76, top: top + 52, hl: "Care On <em>Your Days</em>", size: 150, sub: "Pick Wed And Sat: Due Dates Move To Them" })}
    ${tab(c.today.full, dw, { x: dx, y: dy })}
    ${card(c.chips, cw, { x: cx, y: cy, r: 40, style: `border-color:${rgba(K.accent, 0.5)}` })}`;
}
// 3: Keep Lines Pure: big type, a tablet on Dairy Cow's Log form with the split refused, the refusal zoomed in at the bottom
function tLines(c, f) {
  const { H } = f, tw = 800, ty = 730, mw = W - 60, mh = cardH(c.lines, mw), my = H - mh - 70;
  return `${drawLitter(W, H, { seed: 23, dim: 0.72 })}
    <div class="abs" style="left:0;top:0;width:${W}px;height:${H}px;background:radial-gradient(70% 30% at 85% 10%,${rgba(K.accent, 0.12)},transparent 100%)"></div>
    ${head({ top: 104, kick: "Keep Lines Pure", hl: "Lines And Morphs, <em>Never Mixed</em>", size: 132, sub: "A Split Into Another Line's Bin Is Stopped Before It Happens", subSize: 38 })}
    ${tab(c.lines.full, tw, { x: (W - tw) / 2, y: ty })}
    ${card(c.lines, mw, { x: 30, y: my, r: 40, style: `border-color:${rgba(K.warn, 0.55)}` })}`;
}
// 4: a tablet on Dairy Cow's growth chart, the Count tile pulled out beside it and the Split sheet below, over the bare leaf
// of 3-isopod-leaf (its veins only: the isopod is left out, so it doesn't stand for Dairy Cow)
function tCounts(c, f) {
  const { H } = f, tw = 780, ty = 500, cw = 440, cy = 820, sw = 900, sh = cardH(c.split, sw), sy = H - sh - 70;
  return `${photoBg("leaf", { w: W, h: H, s: H / 1100, from: [1300, 20], filter: "blur(2px) brightness(.62) saturate(1.1)" })}${shade(W, H, [[0.9, 0], [0.62, 22], [0.4, 50], [0.65, 100]])}
    ${head({ top: 96, kick: "Splits And Counts", hl: "Split A Colony. <em>Watch It Grow.</em>", size: 140 })}
    ${tab(c.growth.full, tw, { x: 40, y: ty })}
    ${card(c.count, cw, { x: W - cw - 40, y: cy, r: 30, style: `border-color:${rgba(K.accent, 0.55)};transform:rotate(2deg)` })}
    ${card(c.split, sw, { x: W - sw - 40, y: sy, r: 36 })}`;
}
// 5: selling: a tablet with the Sales Log open, the Waitlist and a bin label with its QR code cropped big over it, on the soft
// bark of 2-yellow-isopod (the isopod left out: the cards name Rubber Ducky, Magic Potion and Dairy Cow)
function tSell(c, f) {
  const { H } = f, tw = 800, ty = 560, bw = 720, bh = cardH(c.book, bw), by = 1080, lw = 700, lh = cardH(c.label, lw), ly = H - lh - 80;
  const s = Math.max(W / 690, H / 1536);
  return `${photoBg("yellow", { w: W, h: H, s, from: [0, (1536 - H / s) / 2], filter: "blur(1.5px) brightness(.6) saturate(1.1)" })}${shade(W, H, [[0.92, 0], [0.6, 28], [0.45, 60], [0.65, 100]])}
    ${head({ top: 92, kick: "Selling", hl: "Sell Starters <em>Like A Breeder</em>", size: 132, sub: "Buyer Book, Waitlist, Available List And QR Bin Labels", subSize: 36 })}
    ${tab(c.sales.full, tw, { x: 40, y: ty })}
    ${card(c.book, bw, { x: W - bw - 40, y: Math.min(by, ly - bh + 14), r: 36 })}
    ${card(c.label, lw, { x: 50, y: ly, r: 26, style: "border:0;transform:rotate(-3deg);box-shadow:0 50px 100px rgba(0,0,0,.75)" })}`;
}
// 6: the guide's size, big; a tablet on one species' care page, and the springtails that suit its bin cropped big
function tGuide(c, f) {
  const { H } = f, tw = 800, tx = W - tw - 40, ty = 600, mw = 760, mh = cardH(c.mates, mw), my = H - mh - 80;
  return `${drawLitter(W, H, { seed: 53, dim: 0.66 })}${shade(W, H, [[0.9, 0], [0.4, 40], [0.8, 100]])}
    <div class="kick" style="left:70px;top:100px"><i></i>Species Guide</div>
    <div class="abs" style="left:62px;top:140px;display:flex;align-items:flex-end;gap:30px">
      <div style="font:700 300px/0.9 'Cormorant Garamond',Georgia;color:${K.accent};letter-spacing:-6px">${c.n}</div>
      <div class="hl" style="position:static;font-size:96px;line-height:.95;padding-bottom:22px">Species<br>And Morphs</div></div>
    <div class="sub abs" style="left:70px;top:468px;width:940px">Care For Each, And Which Springtails Suit Its Bin</div>
    ${tab(c.facts.full, tw, { x: tx, y: ty })}
    ${card(c.mates, mw, { x: 40, y: my, r: 32, style: `border-color:${rgba(K.accent, 0.5)}` })}`;
}
// 7: a tablet on Money right of the isopod on its leaf (3-isopod-leaf), its In / Spent / Net row pulled out big under the isopod
function tMoney(c, f) {
  const { H } = f, y0 = 620, s = Math.min(1.12, (H - y0) / 1153), at = [222, 985 - y0], bug = bugAt("leaf", s, at);
  const tw = 640, tx = Math.max(400, Math.round(bug[2]) + 30), tyR = Math.round(y0 + bug[3] + 56), ty = 680;
  const pct = (y) => Math.round(y / H * 1000) / 10;
  return `${photoBg("leaf", { y: y0, w: W, h: H - y0, s, at, filter: "brightness(.95) saturate(1.1)", fill: "blur(30px) brightness(.5) saturate(1.1)", fillPos: "80% 50%" })}
    <div class="abs" style="left:0;top:0;width:${W}px;height:${y0 + 2}px;background:${K.bg}"></div>
    ${shade(W, H, [[1, 0], [1, pct(y0 + 30)], [0.12, pct(y0 + bug[1] - 16)], [0.1, pct(y0 + bug[3])], [0.55, pct(tyR + 200)], [0.7, 100]])}
    ${head({ top: 96, kick: "Money", hl: "Do Your Isopods <em>Pay For Themselves?</em>", size: 140, sub: "Every Sale, Purchase And Fee, Month By Month" })}
    ${tab(c.money, tw, { x: tx, y: ty })}
    ${card(c.tiles, 1000, { x: 40, y: tyR, r: 36 })}`;
}
// 8: the price, big, and a tablet on the Colonies tiles of three colonies on the free version, the orange isopod beside it
function tFree(c, f) {
  const { H } = f, s = 0.62, at = [835, 1160], bug = bugAt("orange", s, at), tw = Math.min(600, Math.round(bug[0]) - 50), ty = 900;
  const y0 = Math.round(bug[1] / H * 100), y1 = Math.round(bug[3] / H * 100);
  return `${photoBg("orange", { w: W, h: H, s, at, filter: "brightness(.92) saturate(1.12)" })}
    ${shade(W, H, [[0.9, 0], [0.82, y0 - 16], [0.12, y0 - 3], [0.08, y1 + 2], [0.6, 100]])}
    ${head({ x: 62, top: 110, hl: `Free For ${CFG.freeColonies} Colonies. <em>No Ads.</em>`, size: 176, sub: `No Account Needed. ${CFG.appName} Pro Adds Unlimited Colonies, Claims And Holds.` })}
    ${tab(c.free, tw, { x: 30, y: ty })}`;
}

// ---------- the iPad images (--ipad) ----------
// The same headlines and backdrops as the tablet images on the 13" iPad's 1080x1440 grid (f.H is 1440): a drawn iPad showing
// the whole iPad screen (its own words: "iPad", not "phone"), and the feature cropped from a screen as cards (wide ones centred
// over the iPad's lower part, narrow ones on its other side). Text never on an isopod, and no screen part covers one.
// o: { bg, head (html), full, iw, side ("right" | "left" | "center"), cards: [{p, w, r, style}] stacked from the bottom up, extra }
function ilay(f, o) {
  const { H } = f, iw = o.iw || 720, side = o.side || "center", ih = I.ipadH(o.full, iw), iy = Math.max(o.iy || 0, H - ih - 40);
  const ix = side === "right" ? W - iw - 40 : side === "left" ? 40 : Math.round((W - iw) / 2);
  let y = H - 60, cards = "";
  for (const c of [...(o.cards || [])].reverse()) { const ch = cardH(c.p, c.w); y -= ch;
    const cx = c.x != null ? c.x : c.w >= 900 ? Math.round((W - c.w) / 2) : side === "right" ? 40 : W - c.w - 40;
    cards = card(c.p, c.w, { x: cx, y: c.y != null ? c.y : y, r: c.r || 30, style: c.style || "" }) + cards; y -= 30; }
  return `${o.bg}${o.head}${I.ipad(o.full, iw, { x: ix, y: iy })}${cards}${o.extra || ""}`;
}
// 1 + 2: the leaf litter across both frames: frame 1 an iPad on the Colonies tiles, frame 2 the Maintenance Days chips and an
// iPad on Today (Coming Up lands on them)
function iPanorama(c, f) {
  const { H } = f, WW = 2 * W, iw = 760, cw = 900;
  return `${drawLitter(WW, H, { seed: 11, dim: 0.62 })}${shade(WW, H, [[0.9, 0], [0.55, 30], [0.3, 70], [0.6, 100]])}
    ${head({ x: 66, top: 70, kick: "Leaflitter · Isopod Keeper", hl: "Every Colony, <em>Every Count</em>", size: 112 })}
    ${I.ipad(c.colonies, iw, { x: (W - iw) / 2, y: H - I.ipadH(c.colonies, iw) - 40 })}
    ${head({ x: W + 66, top: 122, hl: "Care On <em>Your Days</em>", size: 112, sub: "Pick Wed And Sat: Due Dates Move To Them", subSize: 34 })}
    ${I.ipad(c.today.full, iw, { x: W + (W - iw) / 2, y: H - I.ipadH(c.today.full, iw) - 40 })}
    ${card(c.chips, cw, { x: W + (W - cw) / 2, y: 560, r: 36, style: `border-color:${rgba(K.accent, 0.5)}` })}`;
}
function iLines(c, f) {
  return ilay(f, { bg: `${drawLitter(W, f.H, { seed: 23, dim: 0.72 })}<div class="abs" style="left:0;top:0;width:${W}px;height:${f.H}px;background:radial-gradient(70% 30% at 85% 10%,${rgba(K.accent, 0.12)},transparent 100%)"></div>`,
    head: head({ top: 70, kick: "Keep Lines Pure", hl: "Lines And Morphs, <em>Never Mixed</em>", size: 104, sub: "A Split Into Another Line's Bin Is Stopped Before It Happens", subSize: 32 }),
    full: c.lines.full, iw: 700, cards: [{ p: c.lines, w: Math.min(1000, Math.round(c.lines.w * 1.6)), r: 36, style: `border-color:${rgba(K.warn, 0.55)}` }] });
}
function iCounts(c, f) {
  const { H } = f;
  return ilay(f, { bg: `${photoBg("leaf", { w: W, h: H, s: H / 1100, from: [1300, 20], filter: "blur(2px) brightness(.62) saturate(1.1)" })}${shade(W, H, [[0.9, 0], [0.62, 22], [0.4, 50], [0.65, 100]])}`,
    head: head({ top: 70, kick: "Splits And Counts", hl: "Split A Colony. <em>Watch It Grow.</em>", size: 108 }),
    full: c.growth.full, iw: 720, side: "left",
    cards: [{ p: c.split, w: Math.min(760, Math.round(c.split.w * 1.4)) }] }); // (no Count tile card: on the iPad the tile is a wide, short strip)
}
function iSell(c, f) {
  const { H } = f, s = Math.max(W / 690, H / 1536), lw = 520, lh = cardH(c.label, lw);
  return ilay(f, { bg: `${photoBg("yellow", { w: W, h: H, s, from: [0, (1536 - H / s) / 2], filter: "blur(1.5px) brightness(.6) saturate(1.1)" })}${shade(W, H, [[0.92, 0], [0.6, 28], [0.45, 60], [0.65, 100]])}`,
    head: head({ top: 70, kick: "Selling", hl: "Sell Starters <em>Like A Breeder</em>", size: 104, sub: "Buyer Book, Waitlist, Available List And QR Bin Labels", subSize: 32 }),
    full: c.sales.full, iw: 700, side: "left",
    cards: [{ p: c.book, w: 620, y: H - lh - 120 - cardH(c.book, 620) - 30 }],
    extra: card(c.label, lw, { x: W - lw - 60, y: H - lh - 80, r: 24, style: "border:0;transform:rotate(-3deg);box-shadow:0 50px 100px rgba(0,0,0,.75)" }) });
}
function iGuide(c, f) {
  const { H } = f;
  return ilay(f, { bg: `${drawLitter(W, H, { seed: 53, dim: 0.66 })}${shade(W, H, [[0.9, 0], [0.4, 40], [0.8, 100]])}`,
    head: `<div class="kick" style="left:70px;top:70px"><i></i>Species Guide</div>
    <div class="abs" style="left:62px;top:104px;display:flex;align-items:flex-end;gap:26px">
      <div style="font:700 220px/0.9 'Cormorant Garamond',Georgia;color:${K.accent};letter-spacing:-5px">${c.n}</div>
      <div class="hl" style="position:static;font-size:76px;line-height:.95;padding-bottom:16px">Species<br>And Morphs</div></div>
    <div class="sub abs" style="left:70px;top:340px;width:940px;font-size:34px">Care For Each, And Which Springtails Suit Its Bin</div>`,
    full: c.facts.full, iw: 700, side: "right", cards: [{ p: c.mates, w: 600, r: 30, style: `border-color:${rgba(K.accent, 0.5)}` }] });
}
function iMoney(c, f) {
  const { H } = f;
  return ilay(f, { bg: `${photoBg("leaf", { w: W, h: H, s: H / 900, from: [1250, 0], filter: "blur(3px) brightness(.55) saturate(1.1)" })}${shade(W, H, [[0.95, 0], [0.6, 30], [0.4, 60], [0.7, 100]])}`,
    head: head({ top: 70, kick: "Money", hl: "Do Your Isopods <em>Pay For Themselves?</em>", size: 104, sub: "Every Sale, Purchase And Fee, Month By Month", subSize: 32 }),
    full: c.money, iw: 720, cards: [{ p: c.tiles, w: 1000, r: 34 }] });
}
// 8: the price, big, and an iPad on three colonies on the free version, the orange isopod beside it (the iPad clear of it)
function iFree(c, f) {
  const { H } = f, s = 0.5, at = [860, 1000], bug = bugAt("orange", s, at), iw = Math.min(640, Math.round(bug[0]) - 60);
  const y0 = Math.round(bug[1] / H * 100), y1 = Math.round(bug[3] / H * 100);
  return ilay(f, { bg: `${photoBg("orange", { w: W, h: H, s, at, filter: "brightness(.92) saturate(1.12)" })}${shade(W, H, [[0.9, 0], [0.82, y0 - 16], [0.12, y0 - 3], [0.08, y1 + 2], [0.6, 100]])}`,
    head: head({ x: 62, top: 80, hl: `Free For ${CFG.freeColonies} Colonies. <em>No Ads.</em>`, size: 132, sub: `No Account Needed. ${CFG.appName} Pro Adds Unlimited Colonies, Claims And Holds.`, subSize: 34 }),
    full: c.free, iw, side: "left" });
}

// ---------- contact sheet ----------
function sheet(rows) {
  const tw = 270, th = 480, gap = 24, pad = 50, lab = 70, cols = Math.max(...rows.map((r) => r.files.length));
  const w = pad * 2 + cols * tw + (cols - 1) * gap, h = rows.length * (lab + th) + pad * 2 + (rows.length - 1) * 40;
  let y = pad, body = "";
  for (const r of rows) {
    body += `<div style="position:absolute;left:${pad}px;top:${y}px;font:700 34px Inter;color:${K.accent}">${r.label}</div>`;
    r.files.forEach((f, i) => { body += `<img src="data:image/png;base64,${fs.readFileSync(f).toString("base64")}" style="position:absolute;left:${pad + i * (tw + gap)}px;top:${y + lab}px;width:${tw}px;height:${th}px;border-radius:10px;object-fit:cover">`; });
    y += lab + th + 40;
  }
  return { w, h, html: `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;width:${w}px;height:${h}px;background:#0b0603;position:relative">${body}</body></html>` };
}
// every picture: a PNG of exactly this size, RGB (no alpha)
function checkPng(f, Wd, Hd) {
  const b = fs.readFileSync(f), w = b.readUInt32BE(16), h = b.readUInt32BE(20), type = b[25];
  if (w !== Wd || h !== Hd || type !== 2) throw new Error(`${path.relative(ROOT, f)}: ${w}x${h}, PNG color type ${type} (wanted ${Wd}x${Hd}, RGB)`);
}

async function run(browser, which, want) {
  const ts = which === "ipad" ? IPADS : which === "tablet" ? TABLETS : TARGETS[which], { tmp, www } = buildWww(ts[0].store);
  const srv = await serve(www), url = `http://127.0.0.1:${srv.address().port}/index.html`;
  try {
    const list = IMAGES.filter((im) => !want.length || im.n.some((n) => want.includes(n)));
    // the captures are the same for both iPhone sizes (the same iPhone page), so they're taken once per image
    for (const im of list) {
      const caps = {};
      for (const name of im.caps) {
        const h = await openApp(browser, url, ts[0], im.free ? { owned: false, three: true } : {});
        Object.assign(caps, await CAP[name](h));
        if (h.t.ipad) await I.checkWords(h.page); // (no "phone" or "iPhone" about the device on an iPad's screen)
        if (h.errs.length) throw new Error(`${name}: page errors: ${h.errs.join("; ")}`);
        await h.ctx.close();
      }
      for (const t of ts) {
        const H = Math.round(W * t.H / t.W), k = t.W / W, f = { H, ios: t.ios };
        const ctx = await browser.newContext({ viewport: { width: (im.wide ? 2 : 1) * t.W, height: t.H }, deviceScaleFactor: 1 });
        const fp = await ctx.newPage();
        await fp.setContent(page((im.wide ? 2 : 1) * W, H, k, (t.ipad ? im.idraw : t.tablet ? im.tdraw : im.draw)(caps, f)), { waitUntil: "load" });
        await fp.evaluate(() => document.fonts.ready); await fp.waitForTimeout(250);
        fs.mkdirSync(t.out, { recursive: true });
        for (let i = 0; i < im.files.length; i++) {
          const file = path.join(t.out, im.files[i]);
          await fp.screenshot({ path: file, clip: { x: i * t.W, y: 0, width: t.W, height: t.H } }); checkPng(file, t.W, t.H); if (t.ipad) I.checkPng(file); else if (t.tablet) T.checkPng(file, t.W, t.H);
          console.log(`wrote ${path.relative(ROOT, file)}  (${im.say[i].replace("{N}", caps.n)})`);
        }
        await ctx.close();
      }
    }
  } finally { srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
}
async function main() {
  const args = process.argv.slice(2), which = args.filter((a) => TARGETS[a]), want = args.map(Number).filter(Boolean);
  const browser = await chromium.launch();
  if (args.includes("--ipad")) {
    try {
      await run(browser, "ipad", want);
      if (!want.length) {
        const set = (dir) => IMAGES.flatMap((im) => im.files).map((f) => path.join(dir, f));
        await I.compare(browser, [{ label: 'iPad 13" (store/ios-leaflitter/screenshots-v2/ipad-13)', files: set(IPADS[0].out), aspect: I.SIZE.h / I.SIZE.w },
          { label: 'iPhone 6.9" (store/ios-leaflitter/screenshots-v2/6.9)', files: set(path.join(OUT_IOS, "6.9")), aspect: 2868 / 1320 }], path.join(OUT_IOS, "compare-ipad.png"), { bg: "#0b0603", ink: K.accent });
        console.log("wrote store/ios-leaflitter/screenshots-v2/compare-ipad.png");
      }
    } finally { await browser.close(); }
    return;
  }
  if (args.includes("--tablet")) {
    try {
      await run(browser, "tablet", want);
      if (!want.length) {
        const set = (dir) => IMAGES.flatMap((im) => im.files).map((f) => path.join(dir, f));
        await T.compare(browser, [{ label: 'Tablet 7" (apps/isopod/store/screenshots-v2/tablet-7; tablet-10 is the same, larger)', files: set(TABLETS[0].out) },
          { label: "Phone (apps/isopod/store/screenshots-v2)", files: set(OUT_PLAY) }], path.join(OUT_PLAY, "compare-tablet.png"), { bg: "#0b0603", ink: K.accent });
        console.log("wrote apps/isopod/store/screenshots-v2/compare-tablet.png");
      }
    } finally { await browser.close(); }
    return;
  }
  try {
    for (const w of which.length ? which : Object.keys(TARGETS)) await run(browser, w, want);
    if (!want.length && (!which.length || which.includes("play"))) {
      const nu = IMAGES.flatMap((im) => im.files).map((f) => path.join(OUT_PLAY, f));
      const old = fs.readdirSync(OLD_PLAY).filter((f) => f.endsWith(".png")).sort().map((f) => path.join(OLD_PLAY, f));
      const s = sheet([{ label: "New (v2, apps/isopod/store/screenshots-v2)", files: nu }, { label: "Current (apps/isopod/store/screenshots)", files: old }]);
      const fp = await (await browser.newContext({ viewport: { width: s.w, height: s.h } })).newPage();
      await fp.setContent(s.html, { waitUntil: "load" }); await fp.waitForTimeout(300);
      await fp.screenshot({ path: path.join(OUT_PLAY, "compare.png") });
      console.log("wrote apps/isopod/store/screenshots-v2/compare.png");
    }
  } finally { await browser.close(); }
}

module.exports = { IMAGES, K, TARGETS, buildWww, serve, openApp, quiet };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
