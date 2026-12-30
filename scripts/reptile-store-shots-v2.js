// Corkbark's v2 store screenshots, in the look Stephen approved for Siphon (scripts/store-shots-v2.js → store/screenshots-v2/):
//   store/reptile/screenshots-v2/1-8 (Google Play, 1080x1920) and compare.png (the new set over the live one),
//   store/ios-corkbark/screenshots-v2/6.9/1-8 (1320x2868) and 6.5/1-8 (1284x2778), with the iPhone drawn the way
//   scripts/roomapp-ios-shots.js draws it (black bezel, Dynamic Island, 09:41 status bar).
// Run: node scripts/reptile-store-shots-v2.js            (every set and compare.png)
//      node scripts/reptile-store-shots-v2.js play 3 5   (just the Play set's 3 and 5; "ios" for both iPhone sizes; 1 or 2
//                                                        makes the panorama pair)
//      DEBUG=1 ... also writes the raw app captures to <tmp>/reptile-store-shots-v2/
// The live sets (scripts/reptile-store-shots.js, scripts/roomapp-ios-shots.js) are left alone.
//
// What's different from the live set: no centred phone under a caption. Each image is one thing only Corkbark does, with a
// concrete Title Case headline, and the layout changes from image to image (a floating phone, cropped screen cards, a
// zoomed detail, a big number); 1 and 2 are one panorama across two frames. As on Siphon's, Stephen's own photos
// (store/photos/reptile) are part of each picture: 1 + 2 the day gecko vivarium, 3 and 5 the tree python, 4 the tree frog,
// 6 the day gecko close up, 7 the small vivarium, 8 the bromeliad vivarium. Photos under words are darkened there, and no
// words or screen parts lie over an animal's face (each draw function says where its animal is on the photo).
// Every screen part is the real current app (apps/reptile/www, built the way a store build is: stamped "store": "play" or
// "ios", cut by scripts/roomapp-store.js, no link.js), served on 127.0.0.1, the clock fixed to Sun Dec 20 2026 10:00 AM
// (Arizona), with the made-up collection of scripts/reptile-store-shots.js written through ReptileLogic plus a few more
// made-up entries (Duchess refusing, a UVB bulb on Ziggy). Pro comes from a stand-in for the store plugin (owned, except
// on 8, Free with five animals). Colours are the app's own --k-* tokens (apps/reptile/www/styles.css). Toasts are hidden.
// Tablet (Google Play 7" and 10") sets: node scripts/reptile-store-shots-v2.js --tablet [numbers]  writes the same eight
// images, with the same headlines and photos, in store/reptile/screenshots-v2/tablet-7 (1440x2560) and /tablet-10
// (1800x3200), plus store/reptile/screenshots-v2/compare-tablet.png: the Play build at an upright tablet's 800 x 1280 dp
// (its tablet layout: two-column Animals, sheets as centred dialogs), a drawn tablet with the whole screen, and the feature
// cropped from that same screen beside or over it. scripts/store-shots-tablet.js has the sizes, the tablet and the
// rendering; each image's tablet draw function is tdraw beside its phone one.
// iPad (App Store 13") set: node scripts/reptile-store-shots-v2.js --ipad [numbers]  writes the same eight images in
// store/ios-corkbark/screenshots-v2/ipad-13 (2064x2752), plus compare-ipad.png beside it: the App Store build at a 13" iPad's
// 1032 x 1376 pt with an iPad's user agent (so the app says "iPad"), a drawn iPad with the whole screen and the feature cropped
// from it. scripts/store-shots-ipad.js has the size, the iPad and the rendering; each image's iPad draw function is idraw.
// They are for when Corkbark ships on iPad (store/ipad.json, docs/launch/ipad.md); until then Corkbark is iPhone-only.
// Needs Playwright with Chromium.
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http");
const { execFileSync } = require("child_process");
const R = require("./reptile-store-shots.js"); // (the made-up collection: seed())
const T = require("./store-shots-tablet.js");
const TABLET = process.argv.includes("--tablet"), IPAD = process.argv.includes("--ipad");
const WIDE = TABLET || IPAD; // (tablet and iPad: each crop keeps the whole screen too)
const I = require("./store-shots-ipad.js");

const ROOT = path.join(__dirname, "..");
const NOW = "2026-12-20T10:00:00";
const DEBUG = !!process.env.DEBUG, DBG = process.env.DEBUG_DIR || path.join(os.tmpdir(), "reptile-store-shots-v2");
// the app's palette (apps/reptile/www/styles.css, --k-*)
const K = { bg: "#06140a", surface: "#0d2013", surface2: "#112918", surface3: "#173822", line: "#1e4129", ink: "#f6eadb", muted: "#8ca995",
  accent: "#f0a344", onAccent: "#1f1004", warn: "#e8a640", late: "#dc664d", ok: "#93b46c" };
const CFG = JSON.parse(fs.readFileSync(path.join(ROOT, "apps/reptile/app.config.json"), "utf8"));
const FREE = +CFG.freeAnimalLimit || 5;
// the care guide's size (apps/reptile/www/rguide-data.js), so the headline's number is the real one
const SPECIES = (() => { const w = {}; new Function("window", fs.readFileSync(path.join(ROOT, "apps/reptile/www/rguide-data.js"), "utf8"))(w);
  const d = Object.values(w).find((v) => Array.isArray(v) || (v && Array.isArray(v.list))); return Array.isArray(d) ? d.length : d.list.length; })();
const fmt = (n) => n.toLocaleString("en-US");

// the sets: Play (an Android phone, 412 dp at 3x) and the two iPhone sizes (roomapp-ios-shots.js's pages and insets)
const SETS = {
  play: [{ key: "play", store: "play", W: 1080, H: 1920, vw: 412, vh: 870, out: "store/reptile/screenshots-v2" }],
  ios: [{ key: "ios69", store: "ios", W: 1320, H: 2868, vw: 440, vh: 956, out: "store/ios-corkbark/screenshots-v2/6.9" },
    { key: "ios65", store: "ios", W: 1284, H: 2778, vw: 428, vh: 926, out: "store/ios-corkbark/screenshots-v2/6.5" }],
};
const INSETS = { top: 62, bottom: 34 };
const PRODUCTS = { reptile_pro_yearly: ["$29.99", 29.99], reptile_pro_monthly: ["$3.99", 3.99], reptile_pro: ["$69.99", 69.99] };

// ---------- the store build's web files, in a temporary folder (apps/reptile/scripts/configure.js's copies, REPTILE_RELEASE=1) ----------
function buildWww(store) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "corkbark-v2-")), www = path.join(tmp, "www");
  fs.cpSync(path.join(ROOT, "apps/reptile/www"), www, { recursive: true });
  fs.rmSync(path.join(www, "link.js"), { force: true });
  for (const [from, to] of [["app/www/reptilelogic.js", "reptilelogic.js"], ["app/www/sitter.js", "sitter.js"], ["cards/journal.js", "journal.js"], ["app/www/importer.js", "importer.js"],
    ["app/www/appupdate.js", "appupdate.js"], ["apps/shared/appkit.js", "appkit.js"], ["app/www/carejobs.js", "carejobs.js"], ["apps/shared/ownspkit.js", "ownspkit.js"], ["apps/shared/autobackup.js", "autobackup.js"], ["app/www/drivebackup.js", "drivebackup.js"], ["apps/shared/cloudui.js", "cloudui.js"]])
    fs.copyFileSync(path.join(ROOT, from), path.join(www, to));
  fs.writeFileSync(path.join(www, "build.json"), JSON.stringify({ number: 1, commit: "", date: NOW.slice(0, 10), store, proForAll: false }) + "\n");
  execFileSync(process.execPath, [path.join(ROOT, "scripts/roomapp-store.js"), www, "--name", CFG.appName, "--id", CFG.appId], { stdio: "pipe" });
  if (fs.existsSync(path.join(www, "link.js"))) throw new Error("link.js in the store build");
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

// ---------- in the page, before the app's scripts: the platform, its insets, and a stand-in for the store plugin ----------
function device({ products, owned, ios, insets }) {
  const ids = Object.keys(products);
  const product = (id) => ({ identifier: id, priceString: products[id][0], price: products[id][1], currencyCode: "USD", title: id });
  const lifetime = [{ productIdentifier: "reptile_pro", transactionId: "1000000001", purchaseToken: "tok", isAcknowledged: true, purchaseDate: "2026-11-01T17:00:00Z" }];
  const NP = {
    getProducts: async ({ productIdentifiers }) => ({ products: (productIdentifiers || ids).filter((id) => products[id]).map(product) }),
    getPurchases: async ({ productType } = {}) => ({ purchases: owned && productType !== "subs" ? lifetime : [] }),
    purchaseProduct: async () => { throw Object.assign(new Error("cancelled"), { code: "USER_CANCELED" }); },
    restorePurchases: async () => ({}), acknowledgePurchase: async () => ({}), manageSubscriptions: async () => ({}), addListener: async () => ({ remove() {} }),
  };
  window.Capacitor = { getPlatform: () => (ios ? "ios" : "android"), isNativePlatform: () => false, Plugins: { NativePurchases: NP } };
  if (ios) { const set = () => { if (!document.documentElement) return; const s = document.documentElement.style; s.setProperty("--sat", insets.top + "px"); s.setProperty("--sab", insets.bottom + "px"); };
    set(); document.addEventListener("DOMContentLoaded", set); }
}

// ---------- more made-up entries on top of the shared collection (runs in the page, after seed()) ----------
function extras(free) {
  const L = window.ReptileLogic, db = window.__reptile.db, NOWMS = Date.now();
  let t = 7000;
  const d = (n) => { const x = new Date(NOWMS - n * 864e5 - 7 * 36e5); return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, "0")}-${String(x.getUTCDate()).padStart(2, "0")}`; };
  const lg = (x, ago) => { const p = L.log(db.forLogic(), { source: "app", ...x, date: d(ago) }, NOWMS - ago * 864e5 + (++t % 1000));
    if (!p.result.ok) throw new Error("extras: " + JSON.stringify(x) + " " + p.result.error);
    p.adds.forEach((a) => { const e = JSON.parse(a.description); e.id = "app-x" + (++t); a.description = JSON.stringify(e); }); db.apply(p); };
  const upd = (name, changes) => { const p = L.update(db.forLogic(), { animal: name, changes }, NOWMS - 864e5 + (++t % 1000)); if (!p.result.ok) throw new Error("extras: " + name + " " + p.result.error); db.apply(p); };
  if (free) return db.save();
  // Duchess, a ball python off her food: refused twice more since the one in the shared collection, and a little lighter
  lg({ type: "refuse", animal: "Duchess" }, 9); lg({ type: "refuse", animal: "Duchess" }, 2);
  lg({ type: "weight", animal: "Duchess", grams: 1795 }, 2);
  // Ziggy's UVB tube as a bulb (T5 HO 12%, in for 11 months and a bit: its Replace By comes in under 3 weeks) and his basking bulb
  upd("Ziggy", { gear: [], bulbs: [{ id: "b1", kind: "uvb", type: "t5", brand: "Arcadia", strength: "12%", installed: d(348), months: 12 }, { id: "b2", kind: "heat", name: "Basking Bulb", installed: d(40) }] });
  // Add A Job: a job of the keeper's own on Bowser
  upd("Bowser", { jobs: [{ id: "j-spot", name: "Deep Clean Enclosure", every: 1, unit: "m", start: d(0) }] });
  return db.save();
}

// open the app on a phone of this set, with the collection (free: only the first five animals, nothing bought)
async function openApp(browser, url, { vw, vh, dpr = 3, store, owned = true, free = false, ipad = false }) {
  const ios = store === "ios";
  // (iPad: an iPad's WebView user agent, so the shared kit names the iPad, and the iPad's safe areas)
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dpr, colorScheme: "dark", locale: "en-US", timezoneId: "America/Phoenix", ...(ipad ? { userAgent: I.UA, hasTouch: true } : {}) });
  await ctx.addInitScript(device, { products: PRODUCTS, owned, ios, insets: ipad ? I.INSETS : INSETS });
  const page = await ctx.newPage();
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.clock.setFixedTime(new Date(NOW));
  await page.goto(url); await page.waitForTimeout(400);
  await page.evaluate(R.seed);
  if (free) await page.evaluate(() => { // Free: five animals (the free limit), Pro off
    const db = window.__reptile.db, keep = ["Pip", "Jade", "Ziggy", "Mango", "Azul"];
    db.settings.pro = false; db.lists.animals = db.lists.animals.filter((it) => keep.includes(it.summary));
    const ids = new Set(db.lists.animals.map((it) => JSON.parse(it.description).id));
    db.lists.log = db.lists.log.filter((it) => { const e = JSON.parse(it.description); return !e.animalId || ids.has(e.animalId); }); return db.save(); });
  await page.evaluate(extras, free);
  await page.reload(); await page.waitForTimeout(700);
  const h = {
    page, ctx, errs, ios, ipad,
    wait: (ms) => page.waitForTimeout(ms),
    tap: async (sel) => { await page.click(sel); await page.waitForTimeout(300); },
    blur: async () => { await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.waitForTimeout(100); },
  };
  return h;
}

// ---------- the iPhone's 09:41 status bar and home indicator, drawn over the page (as scripts/roomapp-ios-shots.js draws them) ----------
const IOS_STATUS = `<svg viewBox="0 0 80 14" width="80" height="14" fill="#fff"><path d="M0 9h3v4H0zM5 7h3v6H5zM10 4h3v9h-3zM15 1h3v12h-3z"/><path d="M34 13l-3-3.2a4.4 4.4 0 0 1 6 0zM29 7.9a7.4 7.4 0 0 1 10 0l1.7-1.9a10 10 0 0 0-13.4 0zM25.7 4.4a12.3 12.3 0 0 1 16.6 0L44 2.5a15 15 0 0 0-20 0z"/><rect x="50" y="1" width="24" height="12" rx="3.6" fill="none" stroke="#fff" stroke-opacity=".5"/><rect x="52" y="3" width="20" height="8" rx="2"/><path d="M75.5 5v4c1-.3 1.6-1.1 1.6-2s-.6-1.7-1.6-2z" opacity=".5"/></svg>`;
const iosChrome = (h, on) => h.page.evaluate(([svg, on]) => {
  const old = document.getElementById("__iosbar"); if (old) old.remove(); if (!on) return;
  const d = document.createElement("div"); d.id = "__iosbar"; d.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483647";
  d.innerHTML = `<div style="position:absolute;left:0;right:0;top:0;display:flex;justify-content:space-between;align-items:center;padding:22px 30px 0 50px;height:22px;color:#fff;font:600 17px -apple-system,'SF Pro Text','Inter',system-ui,sans-serif"><b style="width:54px;text-align:center">09:41</b>${svg}</div>
    <div style="position:absolute;left:50%;bottom:8px;width:140px;height:5px;margin-left:-70px;border-radius:3px;background:#fff;opacity:.85"></div>`;
  document.body.appendChild(d); }, [IOS_STATUS, on]);

// ---------- captures (each returns {name: {src, w, h}}, w and h in css px) ----------
const noToast = (h) => h.page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden"); document.querySelectorAll(".k-toast").forEach((e) => { e.style.display = "none"; }); });
// for a crop: the sticky app bar, the bottom tabs and + Log are hidden, so nothing lies over the part cut out
const bare = (h, on) => h.page.evaluate((on) => { document.querySelectorAll(".appbar, .nav, .fab").forEach((e) => { e.style.visibility = on ? "hidden" : ""; }); }, on);
const dbg = (name, buf) => { if (DEBUG) { fs.mkdirSync(DBG, { recursive: true }); fs.writeFileSync(path.join(DBG, name + ".png"), buf); } };
const pic = (buf, w, h) => ({ src: "data:image/png;base64," + buf.toString("base64"), w, h });
// the whole screen, for a drawn phone (an iPhone's with its status bar)
async function screen(h, name) {
  const chrome = h.ios && !h.ipad; // (the iPad draws its own status bar)
  await noToast(h); if (chrome) await iosChrome(h, true); await h.wait(150);
  const vp = h.page.viewportSize(), b = await h.page.screenshot(); dbg(name, b); if (chrome) await iosChrome(h, false); return pic(b, vp.width, vp.height);
}
// the part of the screen from the top of `top` to the bottom of `bot` (elements, found in the page by fn), full width,
// scrolled to the middle of the screen first
async function crop(h, name, find, { pad = 14, padB = pad, x0 = 0, x1 = null, tight = false } = {}) {
  await noToast(h); await bare(h, true);
  const r = await h.page.evaluate(([src]) => { const f = new Function("return (" + src + ")")(); const [a, b] = f(); if (!a || !b) return null;
    const mid = (a.getBoundingClientRect().top + b.getBoundingClientRect().bottom) / 2; window.scrollBy(0, mid - innerHeight / 2);
    const sc = a.closest(".k-sheet, .sheet"); if (sc && sc.scrollHeight > sc.clientHeight) sc.scrollTop += mid - sc.getBoundingClientRect().height / 2 - sc.getBoundingClientRect().top;
    return true; }, [find.toString()]);
  if (!r) throw new Error(name + ": not found");
  await h.wait(250);
  const bx = await h.page.evaluate(([src]) => { const [a, b] = new Function("return (" + src + ")")()(); return { y: a.getBoundingClientRect().top, b: b.getBoundingClientRect().bottom, l: a.getBoundingClientRect().left, r: a.getBoundingClientRect().right }; }, [find.toString()]);
  if (tight) { x0 = Math.ceil(bx.l + 1); x1 = Math.floor(bx.r - 1); } // (just the element, inside its group's border)
  const vp = h.page.viewportSize(), w = (x1 == null ? vp.width : x1) - x0;
  const clip = { x: x0, y: Math.max(0, bx.y - pad), width: w, height: Math.min(vp.height, bx.b + padB) - Math.max(0, bx.y - pad) };
  const b = await h.page.screenshot({ clip }); dbg(name, b); await bare(h, false);
  const p = pic(b, clip.width, clip.height);
  if (WIDE) await full(h, name, p, clip); // (tablet and iPad: the whole screen too, and where the piece sits on it)
  return p;
}
// (tablet) the whole screen as it is now, kept on the piece p with the piece's box r (css px)
async function full(h, name, p, r) { await h.wait(100); const b = await h.page.screenshot(); dbg(name + "-full", b); const vp = h.page.viewportSize(); p.full = pic(b, vp.width, vp.height); p.r = { ...r }; }
// (in the page) the last visible element matching sel whose own text starts with `text`
const FIND = `const vis = (e) => e && e.getClientRects().length && getComputedStyle(e).visibility !== "hidden";
  const by = (sel, text) => [...document.querySelectorAll(sel)].filter((e) => vis(e) && e.textContent.trim().startsWith(text)).pop();`;
const finder = (body) => new Function(FIND + "return " + body);

const CAP = {
  // 1: the Animals tab (the whole screen, for a phone)
  async animals(h) { return { animals: await screen(h, "animals") }; },
  // 2: Today's Needs Doing, with Bowser's Fed menu open (Fed, Refused, Fed With…)
  async today(h) {
    await h.tap('[data-act="tab"][data-t="today"]');
    await h.page.evaluate(() => window.scrollTo(0, 0));
    // (the rows after the sixth are left out, so the list ends on a whole row; Refused is lit as a finger on it lights it)
    await h.page.evaluate(() => { [...document.querySelectorAll(".k-group > .trow")].slice(6).forEach((e) => { e.style.display = "none"; }); });
    await h.page.click('[data-kqm="kqm-today-feed-bowser"]'); await h.wait(300); await h.blur();
    await h.page.evaluate(() => { const r = [...document.querySelectorAll("#kqm-today-feed-bowser button")].find((b) => b.textContent.trim() === "Refused");
      r.style.background = "rgba(240,163,68,.2)"; r.style.boxShadow = "inset 0 0 0 2px #f0a344"; });
    await noToast(h); await bare(h, true);
    const bx = await h.page.evaluate(() => { const vis = (e) => e && e.getClientRects().length;
      const head = [...document.querySelectorAll(".sect, .k-sect")].find((e) => vis(e) && e.textContent.trim() === "Needs Doing");
      const rows = [...document.querySelectorAll(".k-group > .trow")].filter(vis), m = document.getElementById("kqm-today-feed-bowser");
      return { y: head.getBoundingClientRect().top, b: Math.max(rows[5].closest(".k-group").getBoundingClientRect().bottom, m.getBoundingClientRect().bottom) }; });
    const vp = h.page.viewportSize(), clip = { x: 0, y: bx.y - 14, width: vp.width, height: bx.b - bx.y + 26 };
    const b = await h.page.screenshot({ clip }); dbg("today", b); await bare(h, false);
    const p = pic(b, clip.width, clip.height); if (WIDE) await full(h, "today", p, clip);
    return { today: p };
  },
  // 3: Pip's Prey Size card and the Time To Size Up line, then the Weight chart
  async prey(h) {
    await h.tap('[data-act="animal"][data-id="pip"]');
    const alert = await crop(h, "prey-alert", finder(`[by(".trow", "⚠️ Time To Size Up"), by(".trow", "⚠️ Time To Size Up")]`), { pad: 0, tight: true });
    const card = await crop(h, "prey-card", finder(`[by(".sect", "Prey Size"), by(".sect", "Prey Size").nextElementSibling]`), { pad: 10 });
    const weight = await crop(h, "prey-weight", finder(`[by(".sect", "Weight"), by(".sect", "Weight").nextElementSibling]`), { pad: 10 });
    return { alert, card, weight };
  },
  // 4: the care guide's Ball Python page, from its name down to UVB
  async guide(h) {
    const vp = h.page.viewportSize(); if (!WIDE) await h.page.setViewportSize({ width: vp.width, height: Math.round(vp.width * 3.4) }); // (tablet, iPad: the page as it is)
    await h.tap('[data-act="tab"][data-t="more"]'); await h.tap('[data-act="more:guide"]'); await h.wait(400);
    await h.page.evaluate(() => document.querySelector('[data-act="gshow"][data-id="ball-python"]').click()); await h.wait(600);
    // (its Use These Settings and Compare buttons are left out of the picture, so the ranges are bigger)
    await h.page.evaluate(() => { document.querySelector(".k-sheet .gacts").style.display = "none"; });
    const g = await crop(h, "guide", finder(`[document.querySelector(".k-sheet .sh"), by(".k-sheet .kv span", "Recommended")]`), { pad: 8, padB: 6 });
    return { guide: g };
  },
  // 5: Duchess off her food: the Refusals row and its warning, and the Weight chart going down
  async refuse(h) {
    await h.tap('[data-act="animal"][data-id="duchess"]');
    const rows = await crop(h, "refuse-rows", finder(`[by(".kv", "Refusals"), by(".trow", "⚠️ 3 Refusals")]`), { pad: 10 });
    const weight = await crop(h, "refuse-weight", finder(`[by(".sect", "Weight"), by(".sect", "Weight").nextElementSibling]`), { pad: 10 });
    return { rows, weight };
  },
  // 6: Ziggy's UVB & Heat Bulbs, then the UVB bulb's row on Today
  async bulb(h) {
    await h.tap('[data-act="animal"][data-id="ziggy"]');
    const list = await crop(h, "bulb-list", finder(`[by(".sect", "UVB & Heat Bulbs"), by(".trow", "🔥 Basking Bulb") || by(".trow", "Basking Bulb")]`), { pad: 12 });
    await h.tap('[data-act="tab"][data-t="today"]');
    const row = await crop(h, "bulb-today", finder(`[by(".trow", "ZiggyArcadia"), by(".trow", "ZiggyArcadia")]`), { pad: 3, tight: true });
    return { list, row };
  },
  // 7: the log sheet's Feeder and Take One Out Of The Freezer Count, and the Freezer & Feeders page
  async freezer(h) {
    await h.tap('[data-act="tab"][data-t="more"]'); await h.tap('[data-act="more:freezer"]');
    // (scrolled so Frozen, the counts, sits just under the app bar)
    await h.page.evaluate(() => { const f = [...document.querySelectorAll(".sect")].find((e) => e.textContent.trim() === "Frozen"), bar = document.querySelector(".appbar");
      window.scrollBy(0, f.getBoundingClientRect().top - bar.getBoundingClientRect().bottom - 8); }); await h.wait(200);
    const page = await screen(h, "freezer");
    await h.tap('[data-act="tab"][data-t="animals"]');
    const vp = h.page.viewportSize(); if (!WIDE) await h.page.setViewportSize({ width: vp.width, height: Math.round(vp.width * 3.4) });
    await h.tap(".fab"); await h.page.selectOption("#f_animal", "pip"); await h.wait(300); await h.blur();
    // (iPad: just the log window's width; it is a centred window there)
    const win = h.ipad ? await h.page.evaluate(() => { const r = document.querySelector(".k-sheet").getBoundingClientRect(); return { x0: Math.round(r.left), x1: Math.round(r.right) }; }) : {};
    const sheet = await crop(h, "freezer-log", finder(`[by(".k-sheet label", "Feeder"), by(".k-sheet label", "Take One Out")]`), { pad: 6, padB: 10, ...win });
    return { page, sheet };
  },
  // 8: Corkbark Free with five animals (the whole screen, for a phone)
  async free(h) { return { free: await screen(h, "free") }; },
};

// ---------- drawing ----------
// s: the set ({W, H}); k: its scale against the 1080 wide Play frame; ex: the height an iPhone frame has over that (shared out
// between the gaps, so the pieces keep their size and the space between them grows)
const scale = (s) => { const k = s.W / 1080; return { k, ex: s.H - 1920 * k }; };
const ANDROID_ICONS = `<svg viewBox="0 0 92 24" width="62" height="16" fill="${K.ink}" aria-hidden="true"><path d="M2 20h3v-4H2zM7 20h3v-8H7zM12 20h3V8h-3zM17 20h3V4h-3z"/><path d="M40 20.5l-4.2-4.6a6.2 6.2 0 0 1 8.4 0zM33.3 13.4a9.8 9.8 0 0 1 13.4 0l2.2-2.4a13 13 0 0 0-17.8 0zM29 9a16 16 0 0 1 22 0l2.2-2.4a19.2 19.2 0 0 0-26.4 0z"/><rect x="61" y="6" width="25" height="13" rx="3.5" fill="none" stroke="${K.ink}" stroke-width="2"/><rect x="64" y="9" width="17" height="7" rx="1.5"/><rect x="87.5" y="10" width="2.5" height="5" rx="1"/></svg>`;
// a phone `w` px wide showing the capture `p`: on Play an Android phone with a drawn 10:00 status bar and punch hole (as
// scripts/store-shots-v2.js draws it); on an iPhone set the iPhone of scripts/roomapp-ios-shots.js (black bezel, the
// edge ring, the Dynamic Island; the capture carries its own 09:41 status bar)
function phone(s, p, w, { x, y }) {
  const { k } = scale(s);
  if (s.store === "ios") {
    const bz = Math.round(w * 0.021), sw = w - 2 * bz, u = sw / p.w, sh = Math.round(p.h * u);
    return `<div class="phone ios" style="left:${x}px;top:${y}px;width:${w}px;height:${sh + 2 * bz}px;padding:${bz}px;border-radius:${Math.round(w * 0.153)}px;box-shadow:0 0 0 ${Math.round(5 * k)}px #4d6b52,0 0 0 ${Math.round(8 * k)}px #1b1712,0 50px 110px rgba(0,0,0,.6)">
      <div class="pscr" style="border-radius:${Math.round(sw * 0.139)}px"><img src="${p.src}" style="width:${sw}px;height:${sh}px">
      <div class="isl" style="top:${14 * u}px;width:${125 * u}px;height:${37 * u}px;margin-left:-${62.5 * u}px"></div></div></div>`;
  }
  const bez = Math.round(w * 0.022), sw = w - 2 * bez, kk = sw / p.w, st = Math.round(24 * kk), sh = Math.round(p.h * kk) + st, rad = Math.round(w * 0.12);
  return `<div class="phone" style="left:${x}px;top:${y}px;width:${w}px;height:${sh + 2 * bez}px;padding:${bez}px;border-radius:${rad}px">
    <div class="pscr" style="border-radius:${rad - bez}px"><div class="pst" style="height:${st}px;font-size:${Math.round(st * 0.5)}px;padding:0 ${Math.round(st * 1.1)}px"><span>10:00</span>${ANDROID_ICONS}</div>
    <div class="phole" style="width:${Math.round(st * 0.42)}px;height:${Math.round(st * 0.42)}px;top:${Math.round(st * 0.29)}px"></div>
    <img src="${p.src}" style="width:${sw}px;height:${Math.round(p.h * kk)}px"></div></div>`;
}
// a cropped piece of the screen as a floating card, `w` px wide
const cardH = (p, w) => Math.round(p.h * w / p.w);
const card = (p, w, { x, y, r = 34, cls = "", style = "" }) =>
  `<div class="card ${cls}" style="left:${x}px;top:${y}px;width:${w}px;border-radius:${r}px;${style}"><img src="${p.src}" style="width:${w}px;height:${cardH(p, w)}px"></div>`;
// Stephen's own photos (store/photos/reptile): each photo as a data URL with its size, read from the JPEG
const PHOTO_DIR = path.join(ROOT, "store/photos/reptile"), PHOTOS = {};
function photo(f) {
  if (PHOTOS[f]) return PHOTOS[f];
  const b = fs.readFileSync(path.join(PHOTO_DIR, f));
  for (let i = 2; i + 9 < b.length;) { // (the first SOFn frame header holds the height and width)
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1]; if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return (PHOTOS[f] = { src: "data:image/jpeg;base64," + b.toString("base64"), w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) });
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error(f + ": no JPEG size");
}
// the photo `P`, `w` px wide, its top left corner at x, y (an animal's place on it is given as fractions of its width and height)
const shot = (P, { x, y, w, filter = "", mask = "" }) =>
  `<img class="abs" src="${P.src}" style="left:${x}px;top:${y}px;width:${w}px;height:${Math.round(w * P.h / P.w)}px;${filter ? "filter:" + filter + ";" : ""}${mask ? "-webkit-mask-image:" + mask : ""}">`;
// the photo, blurred and dark, over the whole page `w` wide (under a sharp copy that fades out)
const blurred = (P, s, w, { b = 0.45 } = {}) => { const { k } = scale(s);
  return `<img class="abs" src="${P.src}" style="left:-${Math.round(90 * k)}px;top:-${Math.round(90 * k)}px;width:${w + Math.round(180 * k)}px;height:${s.H + Math.round(180 * k)}px;object-fit:cover;filter:blur(${Math.round(46 * k)}px) brightness(${b}) saturate(1.2)">`; };
function base(s) {
  const { k } = scale(s);
  return `*{box-sizing:border-box}
  html,body{margin:0;background:${K.bg};font-family:"Inter","Roboto",system-ui,sans-serif;color:${K.ink};overflow:hidden;position:relative}
  .abs,.phone,.card,.hl,.kick,.sub.abs{position:absolute}
  .hl{font-family:"Inter Display","Inter",sans-serif;font-weight:800;letter-spacing:${(-1.5 * k).toFixed(1)}px;line-height:1.02;color:${K.ink};text-wrap:balance}
  .hl em{font-style:normal;color:${K.accent}}
  .sub{font-weight:500;color:${K.muted};line-height:1.3;font-size:${Math.round(40 * k)}px}
  .kick{font-weight:700;font-size:${Math.round(30 * k)}px;color:${K.accent};letter-spacing:.5px;display:flex;align-items:center;gap:${Math.round(14 * k)}px}
  .kick i{display:block;width:${Math.round(44 * k)}px;height:${Math.round(4 * k)}px;border-radius:2px;background:${K.accent}}
  .phone{background:linear-gradient(160deg,#35302b 0%,#0d0c0b 18%,#060505 80%,#2b2722 100%);box-shadow:0 0 0 2px #4a4038,0 50px 100px rgba(0,0,0,.6),0 12px 30px rgba(0,0,0,.45)}
  .phone.ios{background:#050505}
  .pscr{position:relative;overflow:hidden;background:${K.bg};width:100%;height:100%}
  .pst{display:flex;align-items:center;justify-content:space-between;color:${K.ink};font-weight:600;background:${K.bg}}
  .phole{position:absolute;left:50%;transform:translateX(-50%);border-radius:50%;background:#000}
  .isl{position:absolute;left:50%;border-radius:99px;background:#000}
  .pscr img,.card img{display:block}
  .card{overflow:hidden;background:${K.bg};border:2px solid rgba(140,169,149,.24);box-shadow:0 40px 90px rgba(0,0,0,.55),0 10px 26px rgba(0,0,0,.35)}
  .sh{text-shadow:0 ${Math.round(2 * k)}px ${Math.round(28 * k)}px rgba(0,0,0,.6),0 0 ${Math.round(6 * k)}px rgba(0,0,0,.35)}`;
}
const page = (s, w, body) => `<!doctype html><html><head><meta charset="utf-8"><style>${base(s)}html,body{width:${w}px;height:${s.H}px}</style></head><body>${body}</body></html>`;
const kick = (s, x, y, t) => { const { k } = scale(s); return `<div class="kick" style="left:${Math.round(x * k)}px;top:${Math.round(y)}px"><i></i>${t}</div>`; };

// ---------- the images ----------
const IMAGES = [
  { n: [1, 2], files: ["1-glance.png", "2-fed-refused.png"], caps: ["animals", "today"], wide: true, draw: drawPanorama, tdraw: tPanorama, idraw: iPanorama,
    say: ["Every Snake, Lizard And Frog, At A Glance", "Fed Or Refused, One Tap"] },
  { n: [3], files: ["3-prey-size.png"], caps: ["prey"], draw: drawPrey, tdraw: tPrey, idraw: iPrey, say: ["Is It Time To Size Up? (Prey Size By Body Weight)"] },
  { n: [4], files: ["4-care-guide.png"], caps: ["guide"], draw: drawGuide, tdraw: tGuide, idraw: iGuide, say: [`Temps To UVB, Species By Species (${fmt(SPECIES)} Species)`] },
  { n: [5], files: ["5-refusals.png"], caps: ["refuse"], draw: drawRefuse, tdraw: tRefuse, idraw: iRefuse, say: ["Refused Again? See The Streak"] },
  { n: [6], files: ["6-uvb-bulb.png"], caps: ["bulb"], draw: drawBulb, tdraw: tBulb, idraw: iBulb, say: ["UVB Bulbs Fade. Know When To Swap."] },
  { n: [7], files: ["7-freezer.png"], caps: ["freezer"], draw: drawFreezer, tdraw: tFreezer, idraw: iFreezer, say: ["Every Feeding Comes Out Of The Freezer"] },
  { n: [8], files: ["8-free.png"], caps: ["free"], free: true, draw: drawFree, tdraw: tFree, idraw: iFree, say: [`Free For ${FREE} Animals. No Ads.`] },
];

// 1 + 2: the day gecko vivarium across both frames (wider than the two, its edge and the room cut off, so the gecko on the
// bamboo sits whole in frame 2, between its headline and the Today card); frame 1 a phone on the Animals tab, frame 2 Today with the Fed menu open
function drawPanorama(c, s) {
  const { W, H } = s, { k, ex } = scale(s), WW = 2 * W, P = photo("1-day-gecko-vivarium.jpg");
  const pw = Math.round(680 * k), px = Math.round(330 * k), py = Math.round(800 * k + ex * 0.2);
  const hy = Math.round(176 * k + ex * 0.04), h2b = hy + Math.round(240 * k); // (frame 2's headline: two lines)
  const tw = Math.round(820 * k), th = cardH(c.today, tw), tx = W + Math.round(130 * k), ty = H - th - Math.round(70 * k + ex * 0.08);
  // the gecko is 49-61% across the photo and 55-65% down it
  const gw = Math.round(WW * 1.3), gh = Math.round(gw * P.h / P.w), gx = -Math.round(0.07 * gw), gy = Math.round((h2b + ty) / 2), y0 = Math.round(gy - 0.6 * gh);
  return page(s, WW, `
    ${blurred(P, s, WW, { b: 0.42 })}
    ${shot(P, { x: gx, y: y0, w: gw, filter: "saturate(1.12) contrast(1.04)", mask: `linear-gradient(180deg,#000 0,#000 ${Math.round(100 - 22000 * k / gh)}%,transparent 100%)` })}
    <div class="abs" style="left:0;top:0;width:${WW}px;height:${H}px;background:linear-gradient(180deg,rgba(6,20,10,.86) 0,rgba(6,20,10,.62) ${h2b}px,rgba(6,20,10,0) ${gy - Math.round(70 * k)}px,rgba(6,20,10,0) ${gy + Math.round(130 * k)}px,rgba(6,20,10,.4) ${ty + Math.round(200 * k)}px,rgba(6,20,10,.75) ${H}px)"></div>
    ${kick(s, 84, Math.round(118 * k + ex * 0.03), "Corkbark · Reptile &amp; Amphibian Care")}
    <div class="hl sh" style="left:${Math.round(80 * k)}px;top:${hy}px;width:${Math.round(940 * k)}px;font-size:${Math.round(108 * k)}px">Every Snake, Lizard And Frog, <em>At A Glance</em></div>
    <div class="hl sh" style="left:${tx}px;top:${hy}px;width:${Math.round(880 * k)}px;font-size:${Math.round(104 * k)}px">Fed Or Refused, <em>One Tap</em></div>
    ${phone(s, c.animals, pw, { x: px, y: py })}
    ${card(c.today, tw, { x: tx, y: ty, r: Math.round(40 * k) })}
  `);
}
// 3: the tree python coiled on its branch along the top, the headline under it, then the Time To Size Up line zoomed in edge
// to edge and the Prey Size card (and the weight chart, where it fits)
function drawPrey(c, s) {
  const { W, H } = s, { k, ex } = scale(s), P = photo("3-tree-python.jpg");
  // the coil is 24-76% across the photo and 42-67% down it
  const gw = Math.round(W + ex * 0.7), gx = -Math.round((gw - W) / 2), gh = Math.round(gw * P.h / P.w);
  const aw = Math.round(1000 * k), ah = cardH(c.alert, aw), cw = Math.round(940 * k), ch = cardH(c.card, cw), ww = Math.round(800 * k), wh = cardH(c.weight, ww);
  // (laid out from the coil down; where the weight chart doesn't fit, what's left at the bottom goes half above the coil)
  const lay = (coil) => { const y0 = Math.round(coil - 0.545 * gh), coilB = y0 + Math.round(0.67 * gh), hy = coilB + Math.round(70 * k + ex * 0.05);
    const ay = hy + Math.round(290 * k + ex * 0.08), cy = ay + ah + Math.round(40 * k + ex * 0.05), wy = cy + ch + Math.round(50 * k + ex * 0.05);
    const subY = cy + ch + Math.round(34 * k), fits = wy + wh < H - 40 * k, subFits = subY + 108 * k < H - 16 * k; // (the line: two lines)
    return { y0, coilB, hy, ay, cy, wy, subY, fits, subFits, end: fits ? wy + wh : subFits ? subY + 108 * k : cy + ch }; };
  let L = lay(Math.round(280 * k + ex * 0.1));
  if (!L.fits) L = lay(Math.round(280 * k + ex * 0.1 + Math.max(0, H - 40 * k - L.end) * 0.5));
  const { y0, coilB, hy, ay, cy, wy, subY, fits, subFits } = L;
  return page(s, W, `
    ${shot(P, { x: gx, y: y0, w: gw, filter: "saturate(1.1) contrast(1.05)", mask: `linear-gradient(180deg,#000 0,#000 ${Math.round((coilB - y0 + 20 * k) * 100 / gh)}%,transparent ${Math.round((hy + 200 * k - y0) * 100 / gh)}%)` })}
    <div class="abs" style="left:0;top:0;width:${W}px;height:${hy + Math.round(300 * k)}px;background:linear-gradient(180deg,rgba(6,20,10,0) 0,rgba(6,20,10,0) ${coilB}px,rgba(6,20,10,.8) ${hy + Math.round(40 * k)}px,${K.bg} 100%)"></div>
    ${kick(s, 66, hy - Math.round(54 * k), "Prey Size")}
    <div class="hl sh" style="left:${Math.round(62 * k)}px;top:${hy}px;width:${Math.round(960 * k)}px;font-size:${Math.round(116 * k)}px">Is It Time To <em>Size Up?</em></div>
    ${card(c.alert, aw, { x: Math.round(40 * k), y: ay, r: Math.round(14 * aw / c.alert.w), style: "border:0" })}
    ${card(c.card, cw, { x: Math.round((W - cw) / 2), y: cy, r: Math.round(36 * k) })}
    ${fits ? card(c.weight, ww, { x: W - ww - Math.round(40 * k), y: wy, r: Math.round(36 * k), style: "border-color:rgba(240,163,68,.45)" })
    : subFits ? `<div class="sub abs" style="left:${Math.round(66 * k)}px;top:${subY}px;width:${Math.round(940 * k)}px">Prey Weight Against Body Weight, Snake By Snake</div>` : ""}
  `);
}
// 4: the guide's Ball Python page tilted a little, the guide's size beside it, over the blue light of the tree frog's photo;
// the frog itself along the bottom, under nothing
function drawGuide(c, s) {
  const { W, H } = s, { k, ex } = scale(s), P = photo("4-tree-frog.jpg");
  // the frog's head is 29-100% across the photo and 54-85% down it
  const fw = W, fh = Math.round(fw * P.h / P.w), y0 = Math.round(H - 0.86 * fh - 10 * k), face = y0 + Math.round(0.54 * fh);
  const cy = Math.round(440 * k + ex * 0.12), room = face - Math.round(60 * k) - cy;
  const cw = Math.min(Math.round(660 * k + ex * 0.15), Math.round(room * c.guide.w / c.guide.h)), cx = Math.round(40 * k), nx = cx + cw + Math.round(36 * k);
  return page(s, W, `
    ${blurred(P, s, W, { b: 0.5 })}
    ${shot(P, { x: 0, y: y0, w: fw, filter: "saturate(1.08)", mask: `linear-gradient(180deg,transparent 0,#000 ${Math.round((face - y0 - 260 * k) * 100 / fh)}%,#000 100%)` })}
    <div class="abs" style="left:0;top:0;width:${W}px;height:${H}px;background:linear-gradient(180deg,rgba(6,20,10,.88) 0,rgba(6,20,10,.55) ${cy}px,rgba(6,20,10,.35) ${face - Math.round(200 * k)}px,rgba(6,20,10,0) ${face}px)"></div>
    ${kick(s, 66, Math.round(96 * k + ex * 0.03), "Care Guide")}
    <div class="hl sh" style="left:${Math.round(62 * k)}px;top:${Math.round(150 * k + ex * 0.04)}px;width:${Math.round(980 * k)}px;font-size:${Math.round(108 * k)}px">Temps To UVB, <em>Species By Species</em></div>
    ${card(c.guide, cw, { x: cx, y: cy, r: Math.round(40 * k), style: "transform:rotate(-1.2deg)" })}
    <div class="abs sh" style="left:${nx}px;top:${cy + Math.round(30 * k)}px;width:${W - nx - Math.round(30 * k)}px">
      <div style="font:800 ${Math.round(104 * k)}px/1 'Inter Display',Inter;color:${K.accent};letter-spacing:${-3 * k}px">${fmt(SPECIES)}</div>
      <div class="sub" style="margin-top:${Math.round(16 * k)}px;font-size:${Math.round(42 * k)}px;line-height:1.15;color:${K.ink};font-weight:700">Reptiles And Amphibians<br><span style="color:${K.muted};font-weight:500">In The Care Guide</span></div>
    </div>
  `);
}
// 5: Duchess's Refusals row and warning zoomed in, her weight chart under it, offset, over the cork bark of the tree python's
// enclosure; the python coiled on its branch at the bottom
function drawRefuse(c, s) {
  const { W, H } = s, { k, ex } = scale(s), P = photo("3-tree-python.jpg");
  // the coil is 24-76% across the photo and 42-67% down it
  const gw = Math.round(1300 * k), gh = Math.round(gw * P.h / P.w), gx = -Math.round(110 * k), y0 = Math.round(H - 40 * k - 0.67 * gh), coilT = y0 + Math.round(0.42 * gh);
  const rw = Math.round(1000 * k), ry = Math.round(470 * k + ex * 0.12), rh = cardH(c.rows, rw);
  const ww = Math.round(760 * k), wy = ry + rh + Math.round(40 * k + ex * 0.08), wh = cardH(c.weight, ww);
  const subY = wy + wh + Math.round(40 * k), fits = subY + 110 * k < coilT;
  return page(s, W, `
    ${blurred(P, s, W, { b: 0.4 })}
    ${shot(P, { x: gx, y: y0, w: gw, filter: "saturate(1.1) contrast(1.05)", mask: `linear-gradient(180deg,transparent 0,#000 ${Math.round(500 * k * 100 / gh)}%)` })}
    <div class="abs" style="left:0;top:0;width:${W}px;height:${H}px;background:linear-gradient(180deg,rgba(6,20,10,.9) 0%,rgba(6,20,10,.6) ${ry}px,rgba(6,20,10,.5) ${coilT - Math.round(160 * k)}px,rgba(6,20,10,0) ${coilT - Math.round(30 * k)}px)"></div>
    ${kick(s, 66, Math.round(100 * k + ex * 0.03), "Fed / Refused")}
    <div class="hl sh" style="left:${Math.round(62 * k)}px;top:${Math.round(154 * k + ex * 0.04)}px;width:${Math.round(960 * k)}px;font-size:${Math.round(116 * k)}px">Refused Again? <em>See The Streak</em></div>
    ${card(c.rows, rw, { x: Math.round(40 * k), y: ry, r: Math.round(36 * k), style: "padding:" + Math.round(10 * k) + "px 0" })}
    ${card(c.weight, ww, { x: W - ww - Math.round(40 * k), y: wy, r: Math.round(36 * k), style: "border-color:rgba(240,163,68,.45)" })}
    ${fits ? `<div class="sub abs sh" style="left:${Math.round(66 * k)}px;top:${subY}px;width:${Math.round(940 * k)}px;color:${K.ink}">Every Refusal Logged, With Her Weight Since The Last Meal</div>` : ""}
  `);
}
// 6: the day gecko close up along the top, big type over the rock it lies on, then Ziggy's bulbs and the bulb's row on Today
function drawBulb(c, s) {
  const { W, H } = s, { k, ex } = scale(s), P = photo("2-day-gecko.jpg");
  // the gecko's head is 28-52% across the photo and 34-61% down it; the rock starts at 58%
  const gw = Math.round(1180 * k + ex * 0.6), gh = Math.round(gw * P.h / P.w), gx = -Math.round(gw * 0.064), y0 = 0, rock = y0 + Math.round(0.62 * gh);
  const hy = rock + Math.round(10 * k), hb = hy + Math.round(330 * k);
  // (the bulbs and the row as wide as fits above the bottom edge)
  const my = hb + Math.round(30 * k + ex * 0.06), gap = Math.round(30 * k + ex * 0.05);
  const mw = Math.min(Math.round(940 * k), Math.floor((H - Math.round(50 * k) - my - gap) / (c.list.h / c.list.w + c.row.h / c.row.w))), mh = cardH(c.list, mw);
  const tw = mw, ty = my + mh + gap, th = cardH(c.row, tw), subY = ty + th + Math.round(36 * k), fits = subY + 60 * k < H - 30 * k;
  return page(s, W, `
    ${shot(P, { x: gx, y: y0, w: gw, filter: "saturate(1.08) contrast(1.04)" })}
    <div class="abs" style="left:0;top:0;width:${W}px;height:${H}px;background:linear-gradient(180deg,rgba(6,20,10,0) 0,rgba(6,20,10,0) ${rock - Math.round(30 * k)}px,rgba(6,20,10,.8) ${hy + Math.round(110 * k)}px,${K.bg} ${y0 + gh}px)"></div>
    <div class="hl sh" style="left:${Math.round(70 * k)}px;top:${hy}px;font-size:${Math.round(104 * k)}px;line-height:1.04">UVB Bulbs Fade.<br>Know When<br><em>To Swap.</em></div>
    ${card(c.list, mw, { x: Math.round((W - mw) / 2), y: my, r: Math.round(34 * k) })}
    ${card(c.row, tw, { x: Math.round((W - tw) / 2), y: ty, r: Math.round(30 * k), style: "border-color:rgba(240,163,68,.45)" })}
    ${fits ? `<div class="sub abs" style="left:${Math.round(70 * k)}px;top:${subY}px;width:${Math.round(940 * k)}px;font-size:${Math.round(38 * k)}px">On Today 3 Weeks Before The Replace By Date</div>` : ""}
  `);
}
// 7: a phone on Freezer & Feeders, the log sheet's Feeder and freezer count over it, over a small planted vivarium
function drawFreezer(c, s) {
  const { W, H } = s, { k, ex } = scale(s), pw = Math.round(640 * k), px = W - pw - Math.round(50 * k), py = Math.round(640 * k + ex * 0.25);
  const sw = Math.round(780 * k), sy = H - cardH(c.sheet, sw) - Math.round(90 * k + ex * 0.15), P = photo("7-small-vivarium.jpg");
  const gw = Math.round(1240 * k + ex * 0.2), gh = Math.round(gw * P.h / P.w);
  return page(s, W, `
    ${shot(P, { x: -Math.round((gw - W) / 2), y: H - gh + Math.round(120 * k), w: gw, filter: "blur(" + (2 * k).toFixed(1) + "px) brightness(.72) saturate(1.1)" })}
    <div class="abs" style="left:0;top:0;width:${W}px;height:${H}px;background:linear-gradient(180deg,${K.bg} 0,rgba(6,20,10,.92) ${Math.round(H - gh + 300 * k)}px,rgba(6,20,10,.3) ${py + Math.round(200 * k)}px,rgba(6,20,10,.2) ${sy}px,rgba(6,20,10,.6) 100%)"></div>
    ${kick(s, 66, Math.round(96 * k + ex * 0.03), "Freezer &amp; Feeders")}
    <div class="hl" style="left:${Math.round(62 * k)}px;top:${Math.round(150 * k + ex * 0.04)}px;width:${Math.round(960 * k)}px;font-size:${Math.round(108 * k)}px">Every Feeding Comes <em>Out Of The Freezer</em></div>
    ${phone(s, c.page, pw, { x: px, y: py })}
    ${card(c.sheet, sw, { x: Math.round(40 * k), y: sy, r: Math.round(36 * k), style: "border-color:rgba(240,163,68,.5)" })}
  `);
}
// 8: the price, big, over the bromeliad vivarium; Corkbark Free's Animals tab below
function drawFree(c, s) {
  const { W, H } = s, { k, ex } = scale(s), pw = Math.round(640 * k), P = photo("6-bromeliad-vivarium.jpg"), band = Math.round(1100 * k + ex * 0.35);
  const gw = W, gh = Math.round(gw * P.h / P.w);
  return page(s, W, `
    ${shot(P, { x: 0, y: band - gh, w: gw, filter: "brightness(.72) saturate(1.12)" })}
    <div class="abs" style="left:0;top:0;width:${W}px;height:${band + 2}px;background:linear-gradient(180deg,rgba(6,20,10,.78) 0%,rgba(6,20,10,.5) 40%,rgba(6,20,10,.55) 70%,${K.bg} 100%)"></div>
    <div class="hl sh" style="left:${Math.round(62 * k)}px;top:${Math.round(110 * k + ex * 0.05)}px;width:${Math.round(960 * k)}px;font-size:${Math.round(150 * k)}px;line-height:.98">Free For ${FREE}&nbsp;Animals.<br><em>No Ads.</em></div>
    <div class="sub abs sh" style="left:${Math.round(66 * k)}px;top:${Math.round(612 * k + ex * 0.1)}px;width:${Math.round(940 * k)}px;color:${K.ink}">Everything Else Included. No Account Needed. Corkbark Pro Removes The Limit.</div>
    ${phone(s, c.free, pw, { x: Math.round((W - pw) / 2), y: Math.round(960 * k + ex * 0.35) })}
  `);
}

// ---------- the tablet images (--tablet) ----------
// The same headlines and photos as the phone images (s: the 1080x1920 grid, so k = 1 and there's no extra height), a drawn
// tablet showing the whole tablet screen, and the feature cropped from a screen the same way as for the phone (at the
// tablet's width, so a crop drawn 1000 wide is bigger than on the tablet). No words or screen parts over an animal's face.
const tab = (p, w, o) => T.tablet(p, w, { ...o, icons: ANDROID_ICONS });
// 1 + 2: the day gecko vivarium across both frames; frame 1 a tablet on the Animals tab, frame 2 Today with the Fed menu open
// under the gecko on the bamboo
function tPanorama(c, s) {
  const { W, H } = s, WW = 2 * W, P = photo("1-day-gecko-vivarium.jpg"), hy = 176, h2b = hy + 240;
  const tw = 1000, th = cardH(c.today, tw), tx = W + 40, ty = H - th - 70;
  // the gecko is 49-61% across the photo and 55-65% down it
  const gw = Math.round(WW * 1.3), gh = Math.round(gw * P.h / P.w), gx = -Math.round(0.07 * gw), gy = Math.round((h2b + ty) / 2), y0 = Math.round(gy - 0.6 * gh);
  return page(s, WW, `
    ${blurred(P, s, WW, { b: 0.42 })}
    ${shot(P, { x: gx, y: y0, w: gw, filter: "saturate(1.12) contrast(1.04)", mask: `linear-gradient(180deg,#000 0,#000 ${Math.round(100 - 22000 / gh)}%,transparent 100%)` })}
    <div class="abs" style="left:0;top:0;width:${WW}px;height:${H}px;background:linear-gradient(180deg,rgba(6,20,10,.86) 0,rgba(6,20,10,.62) ${h2b}px,rgba(6,20,10,0) ${gy - 70}px,rgba(6,20,10,0) ${gy + 130}px,rgba(6,20,10,.4) ${ty + 200}px,rgba(6,20,10,.75) ${H}px)"></div>
    ${kick(s, 84, 118, "Corkbark · Reptile &amp; Amphibian Care")}
    <div class="hl sh" style="left:80px;top:${hy}px;width:940px;font-size:108px">Every Snake, Lizard And Frog, <em>At A Glance</em></div>
    <div class="hl sh" style="left:${tx + 30}px;top:${hy}px;width:880px;font-size:104px">Fed Or Refused, <em>One Tap</em></div>
    ${tab(c.animals, 840, { x: 120, y: 760 })}
    ${card(c.today, tw, { x: tx, y: ty, r: 40 })}
  `);
}
// 3: the tree python coiled along the top, the headline under it, a tablet on Pip's page, and its Time To Size Up line and
// Prey Size card cropped big over the tablet's lower half
function tPrey(c, s) {
  const { W, H } = s, P = photo("3-tree-python.jpg"), gw = W, gh = Math.round(gw * P.h / P.w);
  // the coil is 24-76% across the photo and 42-67% down it
  const y0 = Math.round(40 - 0.42 * gh), coilB = y0 + Math.round(0.67 * gh), hy = coilB + 50, tw = 800, ty = hy + 300;
  const cw = 1000, ch = cardH(c.card, cw), cy = H - ch - 60, aw = 1000, ay = cy - cardH(c.alert, aw) - 30;
  return page(s, W, `
    ${shot(P, { x: 0, y: y0, w: gw, filter: "saturate(1.1) contrast(1.05)", mask: `linear-gradient(180deg,#000 0,#000 ${Math.round((coilB - y0 + 20) * 100 / gh)}%,transparent ${Math.round((hy + 200 - y0) * 100 / gh)}%)` })}
    <div class="abs" style="left:0;top:0;width:${W}px;height:${hy + 300}px;background:linear-gradient(180deg,rgba(6,20,10,0) 0,rgba(6,20,10,0) ${coilB}px,rgba(6,20,10,.8) ${hy + 40}px,${K.bg} 100%)"></div>
    ${kick(s, 66, hy - 54, "Prey Size")}
    <div class="hl sh" style="left:62px;top:${hy}px;width:960px;font-size:112px">Is It Time To <em>Size Up?</em></div>
    ${tab(c.card.full, tw, { x: (W - tw) / 2, y: ty })}
    ${card(c.alert, aw, { x: (W - aw) / 2, y: ay, r: Math.round(14 * aw / c.alert.w), style: "border:0" })}
    ${card(c.card, cw, { x: (W - cw) / 2, y: cy, r: 36, style: "border-color:rgba(240,163,68,.45)" })}
  `);
}
// 4: a tablet with the guide's Ball Python page, the guide's size beside it, over the blue light of the tree frog's photo; the
// frog itself along the bottom, under nothing
function tGuide(c, s) {
  const { W, H } = s, P = photo("4-tree-frog.jpg"), fw = W, fh = Math.round(fw * P.h / P.w);
  // the frog's head is 29-100% across the photo and 54-85% down it
  const y0 = Math.round(H - 0.86 * fh - 10), face = y0 + Math.round(0.54 * fh), tw = 620, ty = 400, nx = 40 + tw + 36;
  if (ty + T.tabletH(c.guide.full, tw) > face - 30) throw new Error("4: the tablet would cover the frog");
  return page(s, W, `
    ${blurred(P, s, W, { b: 0.5 })}
    ${shot(P, { x: 0, y: y0, w: fw, filter: "saturate(1.08)", mask: `linear-gradient(180deg,transparent 0,#000 ${Math.round((face - y0 - 260) * 100 / fh)}%,#000 100%)` })}
    <div class="abs" style="left:0;top:0;width:${W}px;height:${H}px;background:linear-gradient(180deg,rgba(6,20,10,.88) 0,rgba(6,20,10,.55) ${ty}px,rgba(6,20,10,.35) ${face - 200}px,rgba(6,20,10,0) ${face}px)"></div>
    ${kick(s, 66, 96, "Care Guide")}
    <div class="hl sh" style="left:62px;top:150px;width:980px;font-size:108px">Temps To UVB, <em>Species By Species</em></div>
    ${tab(c.guide.full, tw, { x: 40, y: ty })}
    <div class="abs sh" style="left:${nx}px;top:${ty + 40}px;width:${W - nx - 30}px">
      <div style="font:800 100px/1 'Inter Display',Inter;color:${K.accent};letter-spacing:-3px">${fmt(SPECIES)}</div>
      <div class="sub" style="margin-top:16px;font-size:40px;line-height:1.15;color:${K.ink};font-weight:700">Reptiles And Amphibians<br><span style="color:${K.muted};font-weight:500">In The Care Guide</span></div>
    </div>
  `);
}
// 5: the tree python's coil under the headline, a tablet on Duchess's page (her weight chart going down on it), her Refusals
// row and its warning cropped big over it
function tRefuse(c, s) {
  const { W, H } = s, P = photo("3-tree-python.jpg"), gw = Math.round(W * 0.9), gh = Math.round(gw * P.h / P.w);
  // the coil is 24-76% across the photo and 42-67% down it (here on the right, under the headline's last line)
  const coilT = 430, y0 = Math.round(coilT - 0.42 * gh), coilB = y0 + Math.round(0.67 * gh), tw = 800, ty = coilB + 30;
  // (the zoom right over the tablet's own Refusals row and warning, as a magnifier)
  const rw = 1000, at = T.tabletAt(c.rows.full, tw, { x: 40, y: ty }, 0, c.rows.r.y + c.rows.r.height / 2), ry = Math.round(at.y - (cardH(c.rows, rw) + 20) / 2);
  return page(s, W, `
    ${blurred(P, s, W, { b: 0.38 })}
    ${shot(P, { x: W - gw + 60, y: y0, w: gw, filter: "saturate(1.1) contrast(1.05)", mask: `linear-gradient(180deg,transparent 0,#000 ${Math.round((coilT - y0 - 120) * 100 / gh)}%,#000 ${Math.round((coilB - y0) * 100 / gh)}%,transparent ${Math.round((coilB - y0 + 120) * 100 / gh)}%)` })}
    <div class="abs" style="left:0;top:0;width:${W}px;height:${H}px;background:linear-gradient(180deg,rgba(6,20,10,.9) 0,rgba(6,20,10,.55) ${coilT - 40}px,rgba(6,20,10,0) ${coilT + 10}px)"></div>
    ${kick(s, 66, 100, "Fed / Refused")}
    <div class="hl sh" style="left:62px;top:154px;width:960px;font-size:116px">Refused Again? <em>See The Streak</em></div>
    ${tab(c.rows.full, tw, { x: 40, y: ty })}
    ${card(c.rows, rw, { x: (W - rw) / 2, y: ry, r: 36, style: "padding:10px 0" })}
  `);
}
// 6: the day gecko close up along the top, big type over the rock it lies on, a tablet on Ziggy's page, and the bulb's row on
// Today and Ziggy's bulbs cropped big over it
function tBulb(c, s) {
  const { W, H } = s, P = photo("2-day-gecko.jpg");
  // the gecko's head is 28-52% across the photo and 34-61% down it; the rock starts at 58%
  const gw = 1180, gh = Math.round(gw * P.h / P.w), gx = -Math.round(gw * 0.064), rock = Math.round(0.62 * gh), hy = rock + 10, tw = 820, ty = hy + 350;
  const mw = 1000, mh = cardH(c.list, mw), my = H - mh - 60, rw = 1000, ry = my - cardH(c.row, rw) - 40;
  return page(s, W, `
    ${shot(P, { x: gx, y: 0, w: gw, filter: "saturate(1.08) contrast(1.04)" })}
    <div class="abs" style="left:0;top:0;width:${W}px;height:${H}px;background:linear-gradient(180deg,rgba(6,20,10,0) 0,rgba(6,20,10,0) ${rock - 30}px,rgba(6,20,10,.8) ${hy + 110}px,${K.bg} ${gh}px)"></div>
    <div class="hl sh" style="left:70px;top:${hy}px;font-size:104px;line-height:1.04">UVB Bulbs Fade.<br>Know When<br><em>To Swap.</em></div>
    ${tab(c.list.full, tw, { x: W - tw - 40, y: ty })}
    ${card(c.row, rw, { x: (W - rw) / 2, y: ry, r: 30, style: "border-color:rgba(240,163,68,.45)" })}
    ${card(c.list, mw, { x: (W - mw) / 2, y: my, r: 34 })}
  `);
}
// 7: a tablet on Freezer & Feeders, the log dialog's Feeder and freezer count zoomed in over it, over a small planted vivarium
function tFreezer(c, s) {
  const { W, H } = s, P = photo("7-small-vivarium.jpg"), tw = 820, tx = W - tw - 40, ty = 560;
  const r = { ...c.sheet.r, x: 82, width: 636 }, sw = 860, sy = H - T.zoomH(r, sw) - 110;
  const gw = 1240, gh = Math.round(gw * P.h / P.w);
  return page(s, W, `
    ${shot(P, { x: -Math.round((gw - W) / 2), y: H - gh + 120, w: gw, filter: "blur(2px) brightness(.72) saturate(1.1)" })}
    <div class="abs" style="left:0;top:0;width:${W}px;height:${H}px;background:linear-gradient(180deg,${K.bg} 0,rgba(6,20,10,.92) ${H - gh + 300}px,rgba(6,20,10,.3) ${ty + 200}px,rgba(6,20,10,.2) ${sy}px,rgba(6,20,10,.6) 100%)"></div>
    ${kick(s, 66, 96, "Freezer &amp; Feeders")}
    <div class="hl" style="left:62px;top:150px;width:960px;font-size:108px">Every Feeding Comes <em>Out Of The Freezer</em></div>
    ${tab(c.page, tw, { x: tx, y: ty })}
    ${T.zoom(c.sheet.full, r, sw, { x: 40, y: sy, rad: 36, style: "border-color:rgba(240,163,68,.5)" })}
  `);
}
// 8: the price, big, over the bromeliad vivarium; a tablet on Corkbark Free's Animals tab below
function tFree(c, s) {
  const { W, H } = s, P = photo("6-bromeliad-vivarium.jpg"), band = 1100, gh = Math.round(W * P.h / P.w), tw = 840;
  return page(s, W, `
    ${shot(P, { x: 0, y: band - gh, w: W, filter: "brightness(.72) saturate(1.12)" })}
    <div class="abs" style="left:0;top:0;width:${W}px;height:${band + 2}px;background:linear-gradient(180deg,rgba(6,20,10,.78) 0%,rgba(6,20,10,.5) 40%,rgba(6,20,10,.55) 70%,${K.bg} 100%)"></div>
    <div class="hl sh" style="left:62px;top:110px;width:960px;font-size:150px;line-height:.98">Free For ${FREE}&nbsp;Animals.<br><em>No Ads.</em></div>
    <div class="sub abs sh" style="left:66px;top:612px;width:940px;color:${K.ink}">Everything Else Included. No Account Needed. Corkbark Pro Removes The Limit.</div>
    ${tab(c.free, tw, { x: (W - tw) / 2, y: 840 })}
  `);
}

// ---------- the iPad images (--ipad) ----------
// The same headlines and photos as the phone images on the 13" iPad's 1080x1440 grid (s.H = 1440, k = 1): the photo blurred
// behind, a drawn iPad with the whole iPad screen (its own words: "iPad", not "phone"), and the feature cropped from that same
// screen as cards over the iPad's other side. No words or cards over an animal's face (the sharp photos are kept out).
// o: { P (photo), b (its brightness), kick, hl (headline html), size, sub, full (the iPad's screen), iw (iPad width), side
// ("right": the iPad on the right, the cards on the left), cards: [{p, w, style}] stacked from the bottom up, extra (html) }
function ilay(s, o) {
  const { W, H } = s, iw = o.iw || 720, side = o.side || "right", ih = I.ipadH(o.full, iw), size = o.size || 96;
  const iy = Math.max(o.iy || 0, H - ih - 40), ix = side === "right" ? W - iw - 40 : side === "center" ? Math.round((W - iw) / 2) : 40;
  let y = H - 60, cards = "";
  for (const c of [...(o.cards || [])].reverse()) { const ch = cardH(c.p, c.w); y -= ch;
    const cx = c.w >= 900 ? Math.round((W - c.w) / 2) : side === "right" ? 40 : W - c.w - 40;
    cards = card(c.p, c.w, { x: cx, y, r: c.r || 28, style: c.style || "" }) + cards; y -= 30; }
  const top = o.kick ? 70 : 80, hy = top + (o.kick ? 52 : 0);
  return page(s, W, `
    ${blurred(o.P, s, W, { b: o.b || 0.5 })}
    <div class="abs" style="left:0;top:0;width:${W}px;height:${H}px;background:linear-gradient(180deg,rgba(6,20,10,.9) 0,rgba(6,20,10,.55) 400px,rgba(6,20,10,.2) 70%,rgba(6,20,10,.55) 100%)"></div>
    ${o.kick ? kick(s, 66, top, o.kick) : ""}
    <div class="hl sh" style="left:62px;top:${hy}px;width:960px;font-size:${size}px">${o.hl}</div>
    ${o.sub ? `<div class="sub abs sh" style="left:66px;top:${hy + Math.round(size * 2.08) + 16}px;width:940px;font-size:34px;color:${K.ink}">${o.sub}</div>` : ""}
    ${I.ipad(o.full, iw, { x: ix, y: iy })}
    ${cards}${o.extra || ""}
  `);
}
// 1 + 2: the day gecko vivarium, blurred across both frames; frame 1 an iPad on the Animals tab, frame 2 Today with the Fed menu
// open, on the iPad and cropped big beside it
function iPanorama(c, s) {
  const { W, H } = s, WW = 2 * W, P = photo("1-day-gecko-vivarium.jpg"), iw = 800, ih = I.ipadH(c.animals, iw);
  const tw = 1000, th = cardH(c.today, tw), ty = H - th - 80;
  return page(s, WW, `
    ${blurred(P, s, WW, { b: 0.5 })}
    <div class="abs" style="left:0;top:0;width:${WW}px;height:${H}px;background:linear-gradient(180deg,rgba(6,20,10,.88) 0,rgba(6,20,10,.5) 420px,rgba(6,20,10,.25) 100%)"></div>
    ${kick(s, 66, 70, "Corkbark · Reptile &amp; Amphibian Care")}
    <div class="hl sh" style="left:62px;top:122px;width:960px;font-size:92px">Every Snake, Lizard And Frog, <em>At A Glance</em></div>
    ${I.ipad(c.animals, iw, { x: (W - iw) / 2, y: H - ih - 40 })}
    <div class="hl sh" style="left:${W + 62}px;top:122px;width:900px;font-size:104px">Fed Or Refused, <em>One Tap</em></div>
    ${I.ipad(c.today.full, 760, { x: W + (W - 760) / 2, y: H - I.ipadH(c.today.full, 760) - 40 })}
    ${card(c.today, tw, { x: W + 40, y: ty, r: 36 })}
  `);
}
function iPrey(c, s) {
  return ilay(s, { P: photo("3-tree-python.jpg"), kick: "Prey Size", hl: "Is It Time To <em>Size Up?</em>", size: 104, full: c.card.full,
  iw: 760, side: "center", cards: [{ p: c.alert, w: 1000, r: 14, style: "border:0" }, { p: c.card, w: 1000, style: "border-color:rgba(240,163,68,.45)" }] });
}
function iGuide(c, s) {
  return ilay(s, { P: photo("4-tree-frog.jpg"), kick: "Care Guide", hl: "Temps To UVB, <em>Species By Species</em>", full: c.guide.full, side: "left", iw: 760,
  extra: `<div class="abs sh" style="left:${40 + 760 + 30}px;top:470px;width:${1080 - 870}px"><div style="font:800 80px/1 'Inter Display',Inter;color:${K.accent};letter-spacing:-2px">${fmt(SPECIES)}</div>
    <div class="sub" style="margin-top:12px;font-size:32px;line-height:1.15;color:${K.ink};font-weight:700">Species<br><span style="color:${K.muted};font-weight:500">In The Care Guide</span></div></div>` });
}
function iRefuse(c, s) {
  return ilay(s, { P: photo("3-tree-python.jpg"), b: 0.4, kick: "Fed / Refused", hl: "Refused Again? <em>See The Streak</em>", full: c.rows.full,
  iw: 760, side: "center", cards: [{ p: c.rows, w: 1000, style: "padding:8px 0" }] });
}
function iBulb(c, s) {
  return ilay(s, { P: photo("2-day-gecko.jpg"), hl: "UVB Bulbs Fade. <em>Know When To Swap.</em>", size: 100, full: c.list.full, iw: 760, side: "center",
  cards: [{ p: c.row, w: 1000, style: "border-color:rgba(240,163,68,.45)" }, { p: c.list, w: 1000 }] });
}
function iFreezer(c, s) {
  const r = { ...c.sheet.r }, zw = 640, zh = T.zoomH(r, zw);
  return ilay(s, { P: photo("7-small-vivarium.jpg"), kick: "Freezer &amp; Feeders", hl: "Every Feeding Comes <em>Out Of The Freezer</em>", full: c.page,
    extra: T.zoom(c.sheet.full, r, zw, { x: 40, y: s.H - zh - 70, rad: 30, style: "border-color:rgba(240,163,68,.5)" }) });
}
function iFree(c, s) {
  return ilay(s, { P: photo("6-bromeliad-vivarium.jpg"), b: 0.6, hl: `Free For ${FREE}&nbsp;Animals. <em>No Ads.</em>`, size: 110,
  sub: "Everything Else Included. No Account Needed. Corkbark Pro Removes The Limit.", full: c.free, iw: 700, side: "center" });
}

// ---------- contact sheet: the new Play set over the live one ----------
function sheet(rows) {
  const tw = 270, th = 480, gap = 24, pad = 50, lab = 70, cols = Math.max(...rows.map((r) => r.files.length));
  const w = pad * 2 + cols * tw + (cols - 1) * gap, h = rows.length * (lab + th) + pad * 2 + (rows.length - 1) * 40;
  let y = pad, body = "";
  for (const r of rows) {
    body += `<div style="position:absolute;left:${pad}px;top:${y}px;font:700 34px Inter;color:${K.accent}">${r.label}</div>`;
    r.files.forEach((f, i) => { body += `<img src="data:image/png;base64,${fs.readFileSync(f).toString("base64")}" style="position:absolute;left:${pad + i * (tw + gap)}px;top:${y + lab}px;width:${tw}px;height:${th}px;border-radius:10px">`; });
    y += lab + th + 40;
  }
  return { w, h, html: `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;width:${w}px;height:${h}px;background:#030a05;position:relative">${body}</body></html>` };
}
// every picture: a PNG of exactly this size, RGB (no alpha: the App Store refuses transparency)
function checkPng(f, W, H) {
  const b = fs.readFileSync(f), w = b.readUInt32BE(16), h = b.readUInt32BE(20), type = b[25];
  if (w !== W || h !== H || type !== 2) throw new Error(`${path.relative(ROOT, f)}: ${w}x${h}, PNG color type ${type} (wanted ${W}x${H}, RGB)`);
}
// words no picture may carry (checked in the captured pages' text)
const FORBIDDEN = [/home assistant/i, /\bowner\b/i, /test build/i];

// the tablet sets: the Play build at 800 x 1280, each image drawn once on the 1080x1920 grid and rendered at both sizes
async function tablets(want) {
  const s = { key: "tablet", store: "play", W: T.W, H: T.H, vw: T.VIEW.width, vh: T.VIEW.height };
  const list = IMAGES.filter((im) => !want.length || im.n.some((n) => want.includes(n)));
  const outs = T.SIZES.map((z) => path.join(ROOT, "store/reptile/screenshots-v2", z.dir));
  const { chromium } = require("playwright");
  const browser = await chromium.launch(), b = buildWww("play");
  b.srv = await serve(b.www); const url = `http://127.0.0.1:${b.srv.address().port}/index.html`;
  try {
    const pages = await T.pagesFor(browser);
    for (const im of list) {
      const caps = {};
      for (const name of im.caps) {
        const h = await openApp(browser, url, { vw: s.vw, vh: s.vh, dpr: T.DPR, store: "play", owned: !im.free, free: !!im.free });
        Object.assign(caps, await CAP[name](h));
        const text = await h.page.evaluate(() => document.body.innerText);
        const bad = FORBIDDEN.find((re) => re.test(text)); if (bad) throw new Error(`${im.files[0]}: the page says ${bad}`);
        if (h.errs.length) throw new Error(`${im.files[0]}: page errors: ${h.errs.join("; ")}`);
        await h.ctx.close();
      }
      await T.render(pages, im.tdraw(caps, s), im.files, outs, (z, f, i) => console.log(`wrote ${path.relative(ROOT, f)}  (${im.say[i]})`));
    }
    if (!want.length) {
      const set = (dir) => IMAGES.flatMap((im) => im.files).map((f) => path.join(dir, f));
      await T.compare(browser, [{ label: 'Tablet 7" (store/reptile/screenshots-v2/tablet-7; tablet-10 is the same, larger)', files: set(outs[0]) },
        { label: "Phone (store/reptile/screenshots-v2)", files: set(path.join(ROOT, "store/reptile/screenshots-v2")) }], path.join(ROOT, "store/reptile/screenshots-v2/compare-tablet.png"), { bg: "#030a05", ink: K.accent });
      console.log("wrote store/reptile/screenshots-v2/compare-tablet.png");
    }
  } finally { await browser.close(); b.srv.close(); fs.rmSync(b.tmp, { recursive: true, force: true }); }
}

// the iPad set: the App Store build at a 13" iPad's 1032 x 1376 pt, each image drawn once on the 1080x1440 grid at 2064x2752
async function ipads(want) {
  const s = { key: "ipad", store: "ios", W: I.W, H: I.H, vw: I.VIEW.width, vh: I.VIEW.height };
  const list = IMAGES.filter((im) => !want.length || im.n.some((n) => want.includes(n)));
  const out = path.join(ROOT, "store/ios-corkbark/screenshots-v2", I.SIZE.dir);
  const { chromium } = require("playwright");
  const browser = await chromium.launch(), b = buildWww("ios");
  b.srv = await serve(b.www); const url = `http://127.0.0.1:${b.srv.address().port}/index.html`;
  try {
    const fp = await I.pageFor(browser);
    for (const im of list) {
      const caps = {};
      for (const name of im.caps) {
        const h = await openApp(browser, url, { vw: s.vw, vh: s.vh, dpr: I.DPR, store: "ios", owned: !im.free, free: !!im.free, ipad: true });
        Object.assign(caps, await CAP[name](h));
        const text = await h.page.evaluate(() => document.body.innerText);
        const bad = FORBIDDEN.find((re) => re.test(text)); if (bad) throw new Error(`${im.files[0]}: the page says ${bad}`);
        await I.checkWords(h.page);
        if (h.errs.length) throw new Error(`${im.files[0]}: page errors: ${h.errs.join("; ")}`);
        await h.ctx.close();
      }
      await I.render(fp, im.idraw(caps, s), im.files, out, (f, i) => console.log(`wrote ${path.relative(ROOT, f)}  (${im.say[i]})`));
    }
    if (!want.length) {
      const set = (dir) => IMAGES.flatMap((im) => im.files).map((f) => path.join(dir, f));
      await I.compare(browser, [{ label: 'iPad 13" (store/ios-corkbark/screenshots-v2/ipad-13)', files: set(out), aspect: I.SIZE.h / I.SIZE.w },
        { label: 'iPhone 6.9" (store/ios-corkbark/screenshots-v2/6.9)', files: set(path.join(ROOT, "store/ios-corkbark/screenshots-v2/6.9")), aspect: 2868 / 1320 }],
        path.join(ROOT, "store/ios-corkbark/screenshots-v2/compare-ipad.png"), { bg: "#030a05", ink: K.accent });
      console.log("wrote store/ios-corkbark/screenshots-v2/compare-ipad.png");
    }
  } finally { await browser.close(); b.srv.close(); fs.rmSync(b.tmp, { recursive: true, force: true }); }
}

async function main() {
  if (IPAD) return ipads(process.argv.slice(2).map(Number).filter(Boolean));
  if (TABLET) return tablets(process.argv.slice(2).map(Number).filter(Boolean));
  const args = process.argv.slice(2), which = args.filter((a) => SETS[a]), want = args.map(Number).filter(Boolean);
  const sets = (which.length ? which : ["play", "ios"]).flatMap((k) => SETS[k]);
  const list = IMAGES.filter((im) => !want.length || im.n.some((n) => want.includes(n)));
  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  const builds = {};
  try {
    for (const s of sets) {
      if (!builds[s.store]) { const b = buildWww(s.store); b.srv = await serve(b.www); b.url = `http://127.0.0.1:${b.srv.address().port}/index.html`; builds[s.store] = b; }
      const url = builds[s.store].url, out = path.join(ROOT, s.out); fs.mkdirSync(out, { recursive: true });
      const fp = await (await browser.newContext({ viewport: { width: 2 * s.W, height: s.H }, deviceScaleFactor: 1 })).newPage();
      for (const im of list) {
        const caps = {};
        for (const name of im.caps) {
          const h = await openApp(browser, url, { vw: s.vw, vh: s.vh, store: s.store, owned: !im.free, free: !!im.free });
          Object.assign(caps, await CAP[name](h));
          const text = await h.page.evaluate(() => document.body.innerText);
          const bad = FORBIDDEN.find((re) => re.test(text)); if (bad) throw new Error(`${im.files[0]}: the page says ${bad}`);
          if (h.errs.length) throw new Error(`${im.files[0]}: page errors: ${h.errs.join("; ")}`);
          await h.ctx.close();
        }
        await fp.setViewportSize({ width: im.wide ? 2 * s.W : s.W, height: s.H });
        await fp.setContent(im.draw(caps, s)); await fp.evaluate(() => document.fonts.ready); await fp.waitForTimeout(300);
        for (let i = 0; i < im.files.length; i++) {
          const f = path.join(out, im.files[i]);
          await fp.screenshot({ path: f, clip: { x: i * s.W, y: 0, width: s.W, height: s.H } }); checkPng(f, s.W, s.H);
          console.log(`wrote ${s.out}/${im.files[i]}  (${im.say[i]})`);
        }
      }
      if (s.key === "play" && !want.length) {
        const nu = IMAGES.flatMap((im) => im.files).map((f) => path.join(out, f));
        const oldDir = path.join(ROOT, "store/reptile/screenshots"), old = fs.readdirSync(oldDir).filter((f) => f.endsWith(".png")).sort().map((f) => path.join(oldDir, f));
        const sh = sheet([{ label: "New (store/reptile/screenshots-v2)", files: nu }, { label: "Live Set (store/reptile/screenshots)", files: old }]);
        await fp.setViewportSize({ width: sh.w, height: sh.h }); await fp.setContent(sh.html); await fp.waitForTimeout(300);
        await fp.screenshot({ path: path.join(out, "compare.png") });
        console.log(`wrote ${s.out}/compare.png`);
      }
      await fp.context().close();
    }
  } finally {
    await browser.close();
    for (const b of Object.values(builds)) { b.srv.close(); fs.rmSync(b.tmp, { recursive: true, force: true }); }
  }
}

module.exports = { IMAGES, SETS, buildWww, serve, openApp };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
