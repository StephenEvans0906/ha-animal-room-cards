// A MOCKUP of a new Google Play screenshot set for Siphon (1080x1920 PNG) in store/screenshots-v2/, plus a side by side
// contact sheet of the new and the live set (store/screenshots-v2/compare.png). The live set (store/screenshots/, made by
// scripts/store-shots.js) is left alone.
// Run: node scripts/store-shots-v2.js          (all images and the contact sheet)
//      node scripts/store-shots-v2.js 3 5      (just images 3 and 5; 1 or 2 makes the panorama pair)
//      DEBUG=1 node scripts/store-shots-v2.js  (also writes the raw app captures to <tmp>/store-shots-v2/)
//
// What's different from the live set: no centred phone on a gradient. Stephen's own tank photos (store/photos) are part of
// the composition (1 and 2 are one panorama across two frames), each image is one feature with a headline only Siphon can
// say, and the layout changes from image to image: a small floating phone, cropped screen cards, a zoomed-in detail, a
// photo behind. Every screen part shown is the real current app UI (app/www and cards/, the Dec 27-29 2026 look), taken the
// same way store-shots.js does it: served locally, the clock fixed to Sun Dec 20 2026 10:00, made-up tanks written through
// FishLogic, Pro on, no real names. Colours are the app's own --k-* tokens (app/www/index.html, body.app).
// Touches to the captured screens (each said where it's made): toasts hidden; on 4 the page under the open Water Change
// menu is hidden and the 30% row lit as a finger lights it; 3 links the tank's stock to the guide first, as a keeper taps
// each Yes; on the iPhone, 8's Share / Save row loses its home-indicator padding (see CAP.share). The Water Change menu has 10 / 30 / 50% (cards/applayout.js), so 4 says "Pick 30%", not 25%.
// iPhone (App Store) set: node scripts/store-shots-v2.js --ios [numbers]  writes the same eight images, taller, for the 6.9"
// (1320x2868) and 6.5" (1284x2778) slots in store/ios/screenshots-v2/6.9 and /6.5, plus store/ios/screenshots-v2/compare.png
// (the 6.9" set in a row). The app runs as the iPhone build does: ios.js on (Capacitor says "ios"), an iPhone Pro Max's
// 440 x 956 pt screen, and its safe areas (62 pt at the top for the status bar and Dynamic Island, 34 pt at the bottom for the
// home indicator), so the app lays itself out around them as on a real iPhone. A drawn phone is the iPhone of
// scripts/store-shots-ios.js (Dynamic Island, iOS status bar, home indicator). The images are laid out 1080 wide, as on Play,
// and the extra height of the iPhone's screen goes to bigger phones and cards and more room between them.
// Tablet (Google Play 7" and 10") sets: node scripts/store-shots-v2.js --tablet [numbers]  writes the same eight images,
// with the same headlines and photos, in store/screenshots-v2/tablet-7 (1440x2560) and /tablet-10 (1800x3200), plus
// store/screenshots-v2/compare-tablet.png. The app runs at an upright tablet's 800 x 1280 dp (its tablet layout: the
// two-column Tanks grid, centred dialogs), and each image shows a drawn tablet with the whole screen, plus the feature
// zoomed in from that same screen (scripts/store-shots-tablet.js has the sizes, the tablet and the zoom; no iPad set,
// Siphon is iPhone-only). Each tablet image's draw function is tdraw beside its phone one.
// Needs Playwright with Chromium.
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs");
const S = require("./store-shots.js");

const ROOT = path.join(__dirname, "..");
const IOS = process.argv.includes("--ios"), TABLET = process.argv.includes("--tablet"), IPAD = process.argv.includes("--ipad");
const WIDE = TABLET || IPAD; // (tablet and iPad: each capture keeps the whole screen too)
const I = require("./store-shots-ipad.js");
const T = require("./store-shots-tablet.js");
const { STATUS, IPHONE } = require("./store-shots-ios.js");
const OUT = path.join(ROOT, "store", "screenshots-v2"), IOS_OUT = path.join(ROOT, "store", "ios", "screenshots-v2");
const SIZES = [{ dir: "6.9", w: 1320, h: 2868 }, { dir: "6.5", w: 1284, h: 2778 }];
const OLD = path.join(ROOT, "store", "screenshots");
const PHOTOS = path.join(ROOT, "store", "photos");
const DEBUG = !!process.env.DEBUG, DBG = process.env.DEBUG_DIR || path.join(require("os").tmpdir(), "store-shots-v2");
const W = 1080; let H = 1920; // (iPhone: H is the size's height in these 1080-wide units, about 2340)
const SAFE = IOS ? { top: 62, bottom: 34 } : IPAD ? I.INSETS : { top: 0, bottom: 0 };
const VIEW = IPAD ? I.VIEW : TABLET ? T.VIEW : IOS ? { width: IPHONE.PT, height: 956 } : { width: 412, height: 870 }, DPR = IPAD ? I.DPR : TABLET ? T.DPR : 3; // a 412 dp phone (iPhone: 440 pt); 3x so zoomed-in crops stay sharp
// the iPhone build: ios.js turns on when Capacitor says "ios" (the store-shots.js stand-in is wrapped as it's made), and the
// safe areas come in as the app's --sat / --sab, as the iPhone's env(safe-area-inset-*) would; Siphon Pro on
const IOS_INIT = `(() => {
  let cap; Object.defineProperty(window, "Capacitor", { configurable: true, get() { return cap; }, set(v) { if (v && !v.getPlatform) v.getPlatform = () => "ios"; cap = v; } });
  const safe = () => { const d = document.documentElement; if (!d) return false; d.style.setProperty("--sat", "${SAFE.top}px"); d.style.setProperty("--sab", "${SAFE.bottom}px"); return true; };
  if (!safe()) document.addEventListener("DOMContentLoaded", safe);
  // an App Store build with Siphon Pro on (build.json stamped store "ios", proForAll), as Play's set has Pro on
  const f = window.fetch; window.fetch = (u, o) => String(u).split("?")[0].endsWith("build.json") ? Promise.resolve(new Response(JSON.stringify({ number: 1, commit: "0000000", date: "2026-12-20", store: "ios", proForAll: true }), { headers: { "content-type": "application/json" } })) : f.call(window, u, o);
})();`;
// the app's palette (app/www/index.html, body.app --k-*)
const K = { bg: "#0a181e", surface: "#10232a", surface2: "#163038", surface3: "#1d3b45", line: "rgba(147,174,181,.16)", ink: "#e8eef0", muted: "#a3bbc1",
  accent: "#5fe0d0", onAccent: "#03272b", warn: "#f2b14c", late: "#ff8a7a", ok: "#5fd39b" };

// the species guide's size (app/www/species-data.js), so the headline's number is the real one
global.window = global.window || global;
const SPECIES = (() => { eval(fs.readFileSync(path.join(ROOT, "app/www/species-data.js"), "utf8")); return window.SPECIES_DATA.length; })();
const FREE_TANKS = +/const FREE_TANKS = (\d+)/.exec(fs.readFileSync(path.join(ROOT, "app/www/app.js"), "utf8"))[1];
const fmt = (n) => n.toLocaleString("en-US");

// ---------- extra made-up data: three jobs of the keeper's own (Add A Job), due today ----------
const JOBS = [
  ["Bichir Planted", [{ id: "j-uvbulb", name: "Replace UV Bulb", every: 6, unit: "m", start: "2026-12-20" },
    { id: "j-glass", name: "Clean The Glass", every: 7, unit: "d", start: "2026-12-22" },
    { id: "j-sponge", name: "Rinse Pre-Filter Sponge", every: 2, unit: "w", start: "2026-12-27" }]],
  ["Guppy Tank", [{ id: "j-floss", name: "Swap Filter Floss", every: 2, unit: "w", start: "2026-12-20" }]],
];
async function addJobs(h) {
  const bad = await h.page.evaluate(async (list) => {
    const c = document.querySelector("fish-room-card"), out = [];
    for (const [tank, jobs] of list) {
      const r = await c._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_tank_update", service_data: { tank, changes: { jobs } }, return_response: true });
      if (!r || !r.response || r.response.ok === false) out.push(tank + ": " + JSON.stringify(r && r.response));
    }
    return out;
  }, JOBS);
  if (bad.length) throw new Error("Jobs: " + bad.join("; "));
  await h.wait(400);
}

// ---------- the app, and pieces of it ----------
const R = (h) => h.page.locator("fish-room-card");
async function open(browser, url, opts = {}) {
  // (iPad: an iPad's WebView user agent, so the shared kit names the iPad)
  const b = IPAD ? { newContext: (o) => browser.newContext({ ...o, userAgent: I.UA }) } : browser;
  const h = await S.openApp(b, url, { view: VIEW, dpr: DPR, ...(IOS || IPAD ? { init: IOS_INIT } : {}), ...opts });
  if ((IOS || IPAD) && !(await h.page.evaluate(() => !!window.SiphonIOS && window.SiphonPro.active))) throw new Error("ios.js or Siphon Pro didn't turn on");
  if (opts.seed !== false && opts.jobs !== false) await addJobs(h);
  return h;
}
const noToast = (h) => h.page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden");
  const R = document.querySelector("fish-room-card").shadowRoot; R.querySelectorAll(".k-toast, #ctoast").forEach((e) => { e.style.display = "none"; }); });
const openTank = async (h, name) => { await h.page.click("#nav_tanks"); await h.wait(300); await R(h).locator(".tc").filter({ hasText: name }).first().click(); await h.wait(600); };
// the box around the elements `sels` match (css px, inside the card's shadow root or the page), with padding
async function box(h, sels, pad = 0) {
  const r = await h.page.evaluate((sels) => {
    const Rt = document.querySelector("fish-room-card").shadowRoot, rs = [];
    for (const s of sels) { const el = (typeof s === "string" ? Rt.querySelector(s) || document.querySelector(s) : null); if (!el) throw new Error("not found: " + s); rs.push(el.getBoundingClientRect()); }
    return { x: Math.min(...rs.map((r) => r.left)), y: Math.min(...rs.map((r) => r.top)), r: Math.max(...rs.map((r) => r.right)), b: Math.max(...rs.map((r) => r.bottom)) };
  }, sels);
  return { x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), width: Math.min(VIEW.width, r.r + pad) - Math.max(0, r.x - pad), height: r.b - r.y + 2 * pad };
}
// marks the smallest visible element whose own text is `text`, returns a selector for it
async function mark(h, text, name) {
  const ok = await h.page.evaluate(([text, name]) => {
    const Rt = document.querySelector("fish-room-card").shadowRoot, want = text.toLowerCase();
    const el = [...Rt.querySelectorAll("*")].find((e) => e.offsetParent !== null && e.textContent.trim().toLowerCase() === want && ![...e.children].some((c) => c.textContent.trim().toLowerCase() === want));
    if (el) el.setAttribute("data-m-" + name, "1"); return !!el;
  }, [text, name]);
  if (!ok) throw new Error("not found: " + text);
  return `[data-m-${name}]`;
}
const png = async (h, clip) => (await h.page.screenshot(clip ? { clip } : {})).toString("base64");
const dbg = (name, b64) => { if (DEBUG) { fs.mkdirSync(DBG, { recursive: true }); fs.writeFileSync(path.join(DBG, name + ".png"), Buffer.from(b64, "base64")); } };

// ---------- captures (each returns {name: {src, w, h}} with w/h in css px) ----------
const pic = (b64, clip) => ({ src: "data:image/png;base64," + b64, w: clip ? clip.width : VIEW.width, h: clip ? clip.height : VIEW.height });
async function grab(h, name, clip) { await noToast(h); await h.wait(150); const b = await png(h, clip); dbg(name, b); const p = pic(b, clip);
  // (tablet: the whole screen at that moment too, and where the piece sits on it, so a tablet image can show both)
  if (WIDE) { const f = await png(h); dbg(name + "-full", f); p.full = pic(f); p.r = clip ? { ...clip } : { x: 0, y: 0, ...VIEW }; }
  return p; }

const CAP = {
  // 1: the Tanks tab, photo cards (the whole screen, for a phone)
  async tanks(h) { await h.page.click("#nav_tanks"); await h.wait(500); return { tanks: await grab(h, "tanks") }; },
  // 2: Today's Due Now and Feeding groups
  async today(h) {
    await h.page.click("#nav_today"); await h.wait(500);
    await mark(h, "Sunday, December 20", "date"); await mark(h, "Feeding", "feed");
    const b = await h.page.evaluate(() => { // from the date and the Done bar to the bottom of the Feeding group
      const Rt = document.querySelector("fish-room-card").shadowRoot, a = Rt.querySelector("[data-m-date]"), f = Rt.querySelector("[data-m-feed]");
      let g = f.nextElementSibling; while (g && !g.getBoundingClientRect().height) g = g.nextElementSibling;
      return { y: a.getBoundingClientRect().top, b: (g || f).getBoundingClientRect().bottom };
    });
    const clip = { x: 0, y: b.y - 14, width: VIEW.width, height: b.b - b.y + 30 };
    return { today: await grab(h, "today", clip) };
  },
  // 3: Will It Fit? for a Betta in Planted Community (its stock linked to the guide first, as a keeper taps each Yes)
  async fit(h) {
    await openTank(h, "Planted Community");
    await R(h).locator("#tt-livestock").click(); await h.wait(300);
    await R(h).locator("#spreview").click(); await h.wait(500);
    for (let i = 0; i < 10; i++) { const y = R(h).locator("button").filter({ hasText: /^✓ Yes$/ }).first(); if (!(await y.count())) break; await y.click(); await h.wait(350); }
    await R(h).locator("#tt-livestock").click(); await h.wait(300);
    await R(h).locator("#fitbtn").click(); await h.wait(400);
    await R(h).locator("#fitq").fill("Betta"); await h.wait(400);
    await R(h).locator("[data-fitsp]").first().click(); await h.wait(700);
    await noToast(h);
    // from the picked fish's card to the first conflict line (the verdict between them)
    await h.page.evaluate(() => { const Rt = document.querySelector("fish-room-card").shadowRoot;
      const el = [...Rt.querySelectorAll("#ov *")].filter((e) => e.offsetParent && /^For Planted Community/.test(e.textContent.trim())).pop(); if (el) el.setAttribute("data-m-for", "1"); });
    const b = await box(h, ["[data-m-for]", ".fitgrp.fit-bad .fitln"]);
    const clip = { x: 0, y: b.y - 14, width: VIEW.width, height: b.height + 24 };
    return { fit: await grab(h, "fit", clip) };
  },
  // 4: Water Change's quick menu open on the Guppy Tank (its change is due), then the Logged toast after 30%
  async quick(h) {
    await openTank(h, "Guppy Tank");
    await R(h).locator("[data-kqm='kqm-t-wc']").click(); await h.wait(400);
    // what's under the open menu below the tiles (tabs, status tiles) is hidden, so the menu sits on the page colour
    // instead of over half-covered words; the 30% row is lit as a finger on it lights it
    // (tablet: the page stays, as the whole screen is shown too)
    const b = await h.page.evaluate((tab) => { const Rt = document.querySelector("fish-room-card").shadowRoot;
      const q = Rt.querySelector(".quick"), m = Rt.querySelector("#kqm-t-wc"), rq = q.getBoundingClientRect(), rm = m.getBoundingClientRect();
      if (!tab) for (const e of Rt.querySelectorAll("*")) { const r = e.getBoundingClientRect(); if (!r.height || r.top < rq.bottom - 1 || m.contains(e) || e.contains(m) || q.contains(e)) continue; e.style.visibility = "hidden"; }
      const b30 = Rt.querySelector("#kqm-t-wc [data-wc='30']"); b30.style.background = "rgba(95,224,208,.22)"; b30.style.boxShadow = "inset 0 0 0 2px #5fe0d0";
      return { y: rq.top, b: Math.max(rq.bottom, rm.bottom) }; }, WIDE);
    const clip = { x: 0, y: b.y - 14, width: VIEW.width, height: b.b - b.y + 28 };
    const menu = await grab(h, "quick-menu", clip);
    await h.page.evaluate(() => { const Rt = document.querySelector("fish-room-card").shadowRoot; Rt.querySelectorAll("*").forEach((e) => { e.style.visibility = ""; }); });
    await R(h).locator("#kqm-t-wc [data-wc='30']").click(); await h.wait(500);
    const tb = await h.page.evaluate(() => { const t = [document.getElementById("toast"), ...document.querySelector("fish-room-card").shadowRoot.querySelectorAll(".k-toast")].find((e) => e && e.getBoundingClientRect().height && !e.classList.contains("hidden"));
      if (!t) return null; const r = t.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
    if (!tb) throw new Error("no Logged toast");
    await h.page.evaluate(() => { document.querySelector("fish-room-card").style.visibility = "hidden"; document.querySelectorAll("nav, .k-nav, #appfab, .xfab").forEach((e) => { e.style.visibility = "hidden"; }); });
    const b64 = await png(h, tb); dbg("quick-toast", b64);
    // the status tile now says the change is done (the Overview's Water Change tile)
    return { menu, toast: pic(b64, tb) };
  },
  // 5: Money, December (the whole screen for a phone, and the In / Spent / Net row by itself)
  async money(h) {
    await h.page.click("#nav_money"); await h.wait(600);
    const screen = await grab(h, "money");
    const tiles = await h.page.evaluate(() => { const Rt = document.querySelector("fish-room-card").shadowRoot;
      const l = [...Rt.querySelectorAll(".k-stat-l")].find((e) => e.offsetParent && e.textContent.trim() === "Spent"); if (!l) return null;
      const r = l.closest(".k-stat").parentElement.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
    if (!tiles) throw new Error("no In / Spent / Net row");
    const clip = { x: tiles.x - 8, y: tiles.y - 6, width: tiles.width + 16, height: tiles.height + 12 };
    const t = await grab(h, "money-tiles", clip); t.y = clip.y;
    return { money: screen, tiles: t };
  },
  // 6: Add A Job filled in (Replace UV Bulb, every 6 months) and Today's Due Now with the keeper's own jobs
  async jobs(h) {
    // the tank page's Jobs: its own jobs with when each is due, and Add A Job under them
    await openTank(h, "Bichir Planted");
    const jb = await h.page.evaluate(() => { const Rt = document.querySelector("fish-room-card").shadowRoot, add = Rt.querySelector(".cj-add");
      const rows = [...Rt.querySelectorAll(".cj-row")].filter((e) => e.offsetParent); if (!add || !rows.length) return null;
      add.scrollIntoView({ block: "center" }); return true; });
    if (!jb) throw new Error("no Jobs on the tank page");
    await h.wait(300);
    const jbox = await h.page.evaluate(() => { const Rt = document.querySelector("fish-room-card").shadowRoot, add = Rt.querySelector(".cj-add");
      const rows = [...Rt.querySelectorAll(".cj-row")].filter((e) => e.offsetParent), head = [...Rt.querySelectorAll(".sect, .k-sect")].filter((e) => e.offsetParent && e.textContent.trim() === "Jobs").pop();
      const top = (head || rows[0]).getBoundingClientRect().top, bot = add.getBoundingClientRect().bottom; return { y: top, b: bot }; });
    const list = await grab(h, "jobs-list", { x: 0, y: jbox.y - 14, width: VIEW.width, height: jbox.b - jbox.y + 28 });
    // Add A Job on the Cory Tank, filled in: Name, Repeat and Every (the form's title and First Due are left out of the crop)
    await openTank(h, "Cory Tank");
    await R(h).locator("[data-jobadd]").first().click(); await h.wait(500);
    await R(h).locator("#jb_name").fill("Replace Light Bulb");
    await R(h).locator("#jb_rep").selectOption("m"); await h.wait(150);
    await R(h).locator("#jb_n").fill("12");
    await h.page.evaluate(() => { const Rt = document.querySelector("fish-room-card").shadowRoot; Rt.querySelectorAll("input,textarea,select").forEach((e) => e.blur()); });
    await h.wait(250);
    const fb = await h.page.evaluate(() => { const Rt = document.querySelector("fish-room-card").shadowRoot, t = Rt.querySelector("#jb_name").closest("label"), n = Rt.querySelector("#jb_n");
      return { y: t.getBoundingClientRect().top, b: n.getBoundingClientRect().bottom }; });
    const form = await grab(h, "jobs-form", { x: 0, y: fb.y - 2, width: VIEW.width, height: fb.b - fb.y + 16 });
    return { list, form };
  },
  // 7: three tanks only (what Siphon Free keeps), on the Tanks tab
  async free(h) {
    await h.page.click("#nav_tanks"); await h.wait(500);
    if (!WIDE) { await h.R("[data-kview=list]").click().catch(() => {}); await h.wait(500); } // (tablet: the photo grid, its default)
    return { free: await grab(h, "free") };
  },
  // 8: Share Tank on Planted Community: the card and its Share / Save buttons
  async share(h) {
    await openTank(h, "Planted Community");
    await R(h).locator("#sharebtn").first().click(); await h.wait(1600);
    const b = await h.page.evaluate(() => { const Rt = document.querySelector("fish-room-card").shadowRoot;
      const img = [...Rt.querySelectorAll("#ov img, #ov canvas")].filter((e) => e.offsetParent).sort((a, b) => b.getBoundingClientRect().height - a.getBoundingClientRect().height)[0];
      if (!img) return null; const r = img.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
    if (!b) throw new Error("no share card");
    const cardPic = await grab(h, "share-card", b);
    // the Share and Save To Photos buttons and the Layout choices under the card
    // (iPhone: that button row is the sheet's sticky footer, padded for the home indicator for when it sits at the screen's
    // bottom; here it sits mid-sheet, so that padding is trimmed to the Android one, or a band of empty sheet opens under it)
    const lb = await h.page.evaluate((ios) => { const Rt = document.querySelector("fish-room-card").shadowRoot, vis = (e) => e.offsetParent;
      const share = [...Rt.querySelectorAll("#ov button")].filter(vis).find((e) => e.textContent.trim() === "Share");
      if (ios && share && share.parentElement.classList.contains("k-sheet-foot")) share.parentElement.style.paddingBottom = "var(--k-sp3)";
      const land = [...Rt.querySelectorAll("#ov button")].filter(vis).find((e) => /^Landscape/.test(e.textContent.trim()));
      if (!share || !land) return null; return { y: share.getBoundingClientRect().top, b: land.getBoundingClientRect().bottom }; }, IOS);
    if (!lb) throw new Error("no Share buttons / Layout row");
    const opts = await grab(h, "share-opts", { x: 0, y: lb.y - 14, width: VIEW.width, height: lb.b - lb.y + 28 });
    return { card: cardPic, opts };
  },
};

// ---------- drawing ----------
const photo = (f) => "data:image/jpeg;base64," + fs.readFileSync(path.join(PHOTOS, f)).toString("base64");
const ICONS = `<svg viewBox="0 0 92 24" width="62" height="16" fill="${K.ink}" aria-hidden="true"><path d="M2 20h3v-4H2zM7 20h3v-8H7zM12 20h3V8h-3zM17 20h3V4h-3z"/><path d="M40 20.5l-4.2-4.6a6.2 6.2 0 0 1 8.4 0zM33.3 13.4a9.8 9.8 0 0 1 13.4 0l2.2-2.4a13 13 0 0 0-17.8 0zM29 9a16 16 0 0 1 22 0l2.2-2.4a19.2 19.2 0 0 0-26.4 0z"/><rect x="61" y="6" width="25" height="13" rx="3.5" fill="none" stroke="${K.ink}" stroke-width="2"/><rect x="64" y="9" width="17" height="7" rx="1.5"/><rect x="87.5" y="10" width="2.5" height="5" rx="1"/></svg>`;
// a phone, `w` px wide, its screen the capture `p` (scaled to fit), with a status bar
function phone(p, w, o = {}) { return IOS ? iphone(p, w, o) : android(p, w, o); }
// the iPhone of store-shots-ios.js: the capture already has the app's own room for the status bar and the home indicator
// (its safe areas), so the time, the icons, the Dynamic Island and the bar are drawn over it, as iOS draws them
function iphone(p, w, { x, y, cls = "" } = {}) {
  const bez = Math.round(w * IPHONE.bezel / (1 + 2 * IPHONE.bezel)), sw = w - 2 * bez, k = sw / IPHONE.PT, sh = Math.round(p.h * sw / p.w), rad = Math.round(sw * IPHONE.radius);
  const I = IPHONE.island, S = IPHONE.status, B = IPHONE.bar, ring = IPHONE.ring.map((r) => Math.max(1, Math.round(r * w / 1096)));
  return `<div class="phone iph ${cls}" style="left:${x}px;top:${y}px;width:${w}px;height:${sh + 2 * bez}px;padding:${bez}px;border-radius:${rad + bez}px;box-shadow:0 0 0 ${ring[0]}px ${IPHONE.edge[0]},0 0 0 ${ring[1]}px ${IPHONE.edge[1]},0 50px 100px rgba(0,0,0,.6),0 12px 30px rgba(0,0,0,.45)">
    <div class="pscr" style="border-radius:${rad}px"><img src="${p.src}" style="width:${sw}px;height:${sh}px">
    <div class="ist" style="width:${IPHONE.PT}px;transform:scale(${k});padding:${S.top}px ${S.right}px 0 ${S.left}px;font-size:${S.font}px"><b>10:00</b>${STATUS}</div>
    <div class="isl" style="top:${Math.round(I.top * k)}px;width:${Math.round(I.w * k)}px;height:${Math.round(I.h * k)}px"></div>
    <div class="ibar" style="bottom:${Math.round(B.bottom * k)}px;width:${Math.round(B.w * k)}px;height:${Math.max(3, Math.round(B.h * k))}px"></div></div></div>`;
}
function android(p, w, { x, y, cls = "" } = {}) {
  const bez = Math.round(w * 0.022), sw = w - 2 * bez, k = sw / p.w, st = Math.round(24 * k), sh = Math.round(p.h * k) + st, rad = Math.round(w * 0.12);
  return `<div class="phone ${cls}" style="left:${x}px;top:${y}px;width:${w}px;height:${sh + 2 * bez}px;padding:${bez}px;border-radius:${rad}px">
    <div class="pscr" style="border-radius:${rad - bez}px"><div class="pst" style="height:${st}px;font-size:${Math.round(st * 0.5)}px;padding:0 ${Math.round(st * 1.1)}px"><span>10:00</span>${ICONS}</div>
    <div class="phole" style="width:${Math.round(st * 0.42)}px;height:${Math.round(st * 0.42)}px;top:${Math.round(st * 0.29)}px"></div>
    <img src="${p.src}" style="width:${sw}px;height:${Math.round(p.h * k)}px"></div></div>`;
}
// a cropped piece of the screen as a floating card, `w` px wide
function card(p, w, { x, y, r = 34, cls = "", style = "" } = {}) {
  return `<div class="card ${cls}" style="left:${x}px;top:${y}px;width:${w}px;border-radius:${r}px;${style}"><img src="${p.src}" style="width:${w}px;height:${Math.round(p.h * w / p.w)}px"></div>`;
}
const cardH = (p, w) => Math.round(p.h * w / p.w);
const BASE = `
  *{box-sizing:border-box}
  html,body{margin:0;background:${K.bg};font-family:"Inter","Roboto",system-ui,sans-serif;color:${K.ink};overflow:hidden;position:relative}
  .abs,.phone,.card,.hl,.kick,.ph,.sub.abs{position:absolute}
  .hl{font-family:"Inter Display","Inter",sans-serif;font-weight:800;letter-spacing:-1.5px;line-height:1.02;color:${K.ink};text-wrap:balance}
  .hl em{font-style:normal;color:${K.accent}}
  .hl .amb{color:${K.warn}}
  .sub{font-weight:500;color:${K.muted};line-height:1.3;font-size:40px}
  .sub b{color:${K.ink};font-weight:700}
  .kick{font-weight:700;font-size:30px;color:${K.accent};letter-spacing:.5px;display:flex;align-items:center;gap:14px}
  .kick i{display:block;width:44px;height:4px;border-radius:2px;background:${K.accent}}
  .phone{background:linear-gradient(160deg,#2b3236 0%,#0b0d0e 20%,#050606 80%,#23292c 100%);box-shadow:0 0 0 2px #3a4248,0 50px 100px rgba(0,0,0,.6),0 12px 30px rgba(0,0,0,.45)}
  .pscr{position:relative;overflow:hidden;background:${K.bg};width:100%;height:100%}
  .pst{display:flex;align-items:center;justify-content:space-between;color:${K.ink};font-weight:600;background:${K.bg}}
  .phole{position:absolute;left:50%;transform:translateX(-50%);border-radius:50%;background:#000}
  .iph{background:#050505}
  .ist{position:absolute;left:0;top:0;transform-origin:0 0;box-sizing:border-box;display:flex;justify-content:space-between;align-items:center;height:${22 + 22}px;color:#fff;font-family:"Inter",system-ui,sans-serif;font-weight:600;letter-spacing:-.2px}
  .isl{position:absolute;left:50%;transform:translateX(-50%);border-radius:99px;background:#000}
  .ibar{position:absolute;left:50%;transform:translateX(-50%);border-radius:9px;background:#fff;opacity:.9}
  .pscr img,.card img{display:block}
  .card{overflow:hidden;background:${K.bg};border:2px solid rgba(147,174,181,.22);box-shadow:0 40px 90px rgba(0,0,0,.55),0 10px 26px rgba(0,0,0,.35)}
  .ph{background-size:cover;background-position:center}
`;
const page = (w, body, css = "") => `<!doctype html><html><head><meta charset="utf-8"><style>${BASE}html,body{width:${w}px;height:${H}px}${css}</style></head><body>${body}</body></html>`;

// ---------- the images ----------
// each draw() returns one page of html (the panorama's is two frames wide, cut in two)
const IMAGES = [
  { n: [1, 2], files: ["1-glance.png", "2-today.png"], caps: ["tanks", "today"], wide: true, noJobs: true, draw: drawPanorama, tdraw: tPanorama, idraw: iPanorama,
    say: ["Your Tanks' Care, At A Glance", "Every Job, Every Tank"] },
  { n: [3], files: ["3-tankmates.png"], caps: ["fit"], draw: drawFit, tdraw: tFit, idraw: iFit, say: [`Will These Fish Get Along? ${fmt(SPECIES)} Species Checked`] },
  { n: [4], files: ["4-quick.png"], caps: ["quick"], draw: drawQuick, tdraw: tQuick, idraw: iQuick, say: ["Tap Water Change. Pick 30%. Done."] },
  { n: [5], files: ["5-money.png"], caps: ["money"], draw: drawMoney, tdraw: tMoney, idraw: iMoney, say: ["Know What The Hobby Really Costs"] },
  { n: [6], files: ["6-jobs.png"], caps: ["jobs"], draw: drawJobs, tdraw: tJobs, idraw: iJobs, say: ["Your Own Jobs: Filter, Bulbs, Anything"] },
  { n: [7], files: ["7-free.png"], caps: ["free"], free: true, draw: drawFree, tdraw: tFree, idraw: iFree, say: [`Free For ${FREE_TANKS} Tanks. No Ads.`] },
  { n: [8], files: ["8-share.png"], caps: ["share"], draw: drawShare, tdraw: tShare, idraw: iShare, say: ["Your Tank's Story, Ready To Post"] },
];

// 1 + 2: the hero photo across both frames; frame 1 a small phone on the Tanks tab, frame 2 a card of Today
function drawPanorama(c) {
  // (iPhone: a taller photo band, the whole phone in view, a bigger Today card and its headline lower down)
  const WW = 2 * W, bandH = IOS ? 1240 : 1000, bandW = Math.round(bandH * 1958 / 768), bandY = IOS ? 560 : 520; // the photo, edge to edge, once
  const ph = photo("1-betta-planted.jpg");
  const phoneW = IOS ? 700 : 680, phoneX = IOS ? 320 : 330, phoneY = IOS ? 770 : 830;
  const tw = IOS ? 860 : 800, tx = W + (IOS ? 110 : 140), ty = IOS ? 380 : 330, th = cardH(c.today, tw);
  return page(WW, `
    <div class="ph" style="left:-80px;top:-80px;width:${WW + 160}px;height:${H + 160}px;background-image:url(${ph});filter:blur(50px) brightness(.5) saturate(1.3)"></div>
    <div class="abs" style="left:0;top:0;width:${WW}px;height:${H}px;background:rgba(10,24,30,.62)"></div>
    <div class="ph" style="left:0;top:${bandY}px;width:${WW}px;height:${bandH}px;background-image:url(${ph});background-size:${bandW}px ${bandH}px;background-position:50% 0;
      -webkit-mask-image:linear-gradient(180deg,transparent 0,#000 14%,#000 84%,transparent 100%)"></div>
    <div class="kick" style="left:84px;top:118px"><i></i>Siphon · Aquarium Care</div>
    <div class="hl" style="left:80px;top:176px;width:940px;font-size:112px">Your Tanks' Care, <em>At A Glance</em></div>
    ${phone(c.tanks, phoneW, { x: phoneX, y: phoneY })}
    ${card(c.today, tw, { x: tx, y: ty, r: 40 })}
    <div class="hl" style="left:${tx}px;top:${Math.max(ty + th + 90, IOS ? 1880 : 1560)}px;width:860px;font-size:100px">Every Job, <em>Every Tank</em></div>
  `);
}
// 3: Will It Fit? over a close crop of the bettas in the hero photo
function drawFit(c) {
  const ph = photo("1-betta-planted.jpg"), cw = IOS ? 1000 : 940, cy = IOS ? 780 : 600, ch = cardH(c.fit, cw), pH = IOS ? 1200 : 1000;
  return page(W, `
    <div class="ph" style="left:0;top:0;width:${W}px;height:${pH}px;background-image:url(${ph});background-size:${IOS ? 2700 : 2300}px auto;background-position:40% 64%"></div>
    <div class="abs" style="left:0;top:0;width:${W}px;height:${pH + 2}px;background:linear-gradient(180deg,rgba(10,24,30,.92) 0%,rgba(10,24,30,.5) 30%,rgba(10,24,30,.1) 50%,rgba(10,24,30,.7) 80%,${K.bg} 100%)"></div>
    <div class="kick" style="left:66px;top:96px"><i></i>Tankmate Check</div>
    <div class="hl" style="left:62px;top:150px;width:960px;font-size:116px">Will These Fish <em>Get Along?</em></div>
    ${card(c.fit, cw, { x: (W - cw) / 2, y: cy, r: 40 })}
    <div class="abs" style="left:70px;top:${cy + ch + (IOS ? 110 : 56)}px;width:940px;display:flex;align-items:center;gap:28px">
      <div style="font:800 ${IOS ? 150 : 128}px/1 'Inter Display',Inter;color:${K.accent};letter-spacing:-3px">${fmt(SPECIES)}</div>
      <div class="sub" style="font-size:44px;line-height:1.15;color:${K.ink};font-weight:700">Species Checked<br><span style="color:${K.muted};font-weight:500">Against Your Tank</span></div>
    </div>
  `);
}
// 4: big type, then the menu zoomed in edge to edge, then the toast it ends on
function drawQuick(c) {
  const m = c.menu, mw = W + 40, mh = cardH(m, mw), my = IOS ? 830 : 640, k = mw / m.w;
  const tw = IOS ? 1000 : 960, ty = my + mh + (IOS ? 130 : 70);
  return page(W, `
    <div class="abs" style="left:0;top:0;width:${W}px;height:${H}px;background:radial-gradient(60% 26% at 88% 8%,rgba(95,224,208,.14),transparent 100%)"></div>
    <div class="hl" style="left:70px;top:${IOS ? 170 : 110}px;font-size:${IOS ? 132 : 118}px;line-height:1.04">Tap Water Change.<br>Pick 30%.<br><em>Done.</em></div>
    <div class="abs" style="left:-20px;top:${my}px;width:${mw}px;height:${mh}px;overflow:visible">
      <img src="${m.src}" style="display:block;width:${mw}px;height:${mh}px;-webkit-mask-image:linear-gradient(90deg,#000 0,#000 92%,transparent 100%)">
    </div>
    ${card(c.toast, tw, { x: (W - tw) / 2, y: ty, r: 30, style: "border:0" })}
    <div class="sub abs" style="left:70px;top:${ty + cardH(c.toast, tw) + (IOS ? 70 : 44)}px;width:940px;font-size:${IOS ? 42 : 38}px">Every Entry Has Undo. The Next Reminder Counts From Today.</div>
  `);
}
// 5: a phone on Money, cut by the bottom edge, with its In / Spent / Net row pulled out big
function drawMoney(c) {
  // the zoomed row sits right over the phone's own row (a magnifier), so the row isn't shown twice
  // (iPhone: the whole phone fits under the headline, so it isn't cut by the bottom edge; its capture has the status bar's room already)
  const ph = photo("4-bichir-planted.jpg"), pw = IOS ? 700 : 640, px = IOS ? 330 : 380;
  const bez = IOS ? Math.round(pw * IPHONE.bezel / (1 + 2 * IPHONE.bezel)) : Math.round(pw * 0.022), pk = (pw - 2 * bez) / c.money.w;
  const rowMid = (c.tiles.y + c.tiles.h / 2 + (IOS ? 0 : 24)) * pk + bez; // the phone's tiles row centre, from the phone's top
  const tw = 1000, th = cardH(c.tiles, tw) + 64, mid = IOS ? 1080 : 1010, py = Math.round(mid - rowMid); // (+ padding: it covers the month row and the Purchase / Sale buttons too)
  return page(W, `
    <div class="ph" style="left:0;top:700px;width:${W}px;height:${H - 700}px;background-image:url(${ph});filter:brightness(.55) saturate(1.1)"></div>
    <div class="abs" style="left:0;top:600px;width:${W}px;height:${H - 600}px;background:linear-gradient(180deg,${K.bg} 0%,rgba(10,24,30,.35) 30%,rgba(10,24,30,.2) 70%,rgba(10,24,30,.8) 100%)"></div>
    <div class="kick" style="left:66px;top:96px"><i></i>Money</div>
    <div class="hl" style="left:62px;top:150px;width:960px;font-size:112px">Know What The Hobby <em>Really Costs</em></div>
    <div class="sub abs" style="left:66px;top:532px;width:960px">Every Purchase And Sale, Tank By Tank</div>
    ${phone(c.money, pw, { x: px, y: py })}
    ${card(c.tiles, tw, { x: 40, y: Math.round(mid - th / 2), r: 36, style: "padding:32px 0" })}
  `);
}
// 6: the Add A Job form and Today's Due Now (the keeper's own jobs among the others), stacked and offset
function drawJobs(c) {
  const ph = photo("6-cory-driftwood.jpg"), fw = IOS ? 940 : 860, fy = IOS ? 690 : 560, lw = IOS ? 1000 : 900, fh = cardH(c.form, fw);
  return page(W, `
    <div class="ph" style="left:0;top:0;width:${W}px;height:${H}px;background-image:url(${ph});background-size:auto ${H}px;background-position:30% 50%;filter:blur(3px) brightness(.32) saturate(1.1)"></div>
    <div class="abs" style="left:0;top:0;width:${W}px;height:${H}px;background:linear-gradient(180deg,rgba(10,24,30,.85) 0%,rgba(10,24,30,.35) 40%,rgba(10,24,30,.6) 100%)"></div>
    <div class="kick" style="left:66px;top:100px"><i></i>Add A Job</div>
    <div class="hl" style="left:62px;top:154px;width:960px;font-size:108px">Your Own Jobs: <em>Filter, Bulbs, Anything</em></div>
    ${card(c.form, fw, { x: 40, y: fy, r: 36, style: "padding:20px 0 6px" })}
    ${card(c.list, lw, { x: W - lw - 40, y: fy + fh + (IOS ? 150 : 76), r: 36, style: "border-color:rgba(95,224,208,.45)" })}
  `);
}
// 7: the price, big, over three tank photos; the Tanks tab of a three-tank setup below
function drawFree(c) {
  const pw = IOS ? 660 : 640, ph = photo("5-axolotl-ledges.jpg"), pH = IOS ? 1150 : 1000;
  return page(W, `
    <div class="ph" style="left:0;top:0;width:${W}px;height:${pH}px;background-image:url(${ph});background-position:60% 50%;filter:brightness(.62) saturate(1.1)"></div>
    <div class="abs" style="left:0;top:0;width:${W}px;height:${pH + 2}px;background:linear-gradient(180deg,rgba(10,24,30,.75) 0%,rgba(10,24,30,.35) 40%,rgba(10,24,30,.55) 70%,${K.bg} 100%)"></div>
    <div class="hl" style="left:62px;top:110px;width:960px;font-size:150px;line-height:.98">Free For ${FREE_TANKS} Tanks.<br><em>No Ads.</em></div>
    <div class="sub abs" style="left:66px;top:612px;width:940px;color:${K.ink}">No Account Needed. Siphon Pro Adds More Tanks And Phone Reminders.</div>
    ${phone(c.free, pw, { x: (W - pw) / 2, y: IOS ? 850 : 960 })}
  `);
}
// 8: the share card itself, big and tilted a little, over the guppy tank
function drawShare(c) {
  const ph = photo("3-guppy-driftwood.jpg"), cw = IOS ? 940 : 860, cy = IOS ? 620 : 500, ch = cardH(c.card, cw), ow = IOS ? 940 : 860;
  return page(W, `
    <div class="ph" style="left:-60px;top:-60px;width:${W + 120}px;height:${H + 120}px;background-image:url(${ph});background-size:auto ${H + 120}px;background-position:60% 50%;filter:blur(16px) brightness(.5) saturate(1.2)"></div>
    <div class="abs" style="left:0;top:0;width:${W}px;height:${H}px;background:rgba(10,24,30,.55)"></div>
    <div class="kick" style="left:66px;top:110px"><i></i>Share Tank</div>
    <div class="hl" style="left:62px;top:164px;width:960px;font-size:112px">Your Tank's Story, <em>Ready To Post</em></div>
    ${card(c.card, cw, { x: (W - cw) / 2, y: cy, r: 30, style: "transform:rotate(-1.5deg);border:0" })}
    ${card(c.opts, ow, { x: (W - ow) / 2, y: cy + ch + (IOS ? 130 : 70), r: 34 })}
  `);
}
// ---------- the tablet images (--tablet) ----------
// The same headlines and photos as the phone images, on the 1080x1920 grid, with a drawn tablet showing the whole tablet
// screen; where the feature is small on the tablet, the piece of that same screen is zoomed in over it (T.zoom, the box
// the capture's crop had: c.x.r; across, it's cut to the centred dialog or list, so the zoom is bigger than the tablet)
const tab = (p, w, o) => T.tablet(p, w, { ...o, icons: ICONS });
const xs = (r, x0, x1) => ({ ...r, x: x0, width: x1 - x0 }); // the box r, cut to x0..x1 across (css px)
// 1 + 2: the hero photo across both frames; frame 1 a tablet on the Tanks grid, frame 2 Today zoomed in, its headline under it
function tPanorama(c) {
  const WW = 2 * W, bandH = 1000, bandW = Math.round(bandH * 1958 / 768), bandY = 560, ph = photo("1-betta-planted.jpg");
  const tw = 840, tx = 120, ty = 700, r = xs(c.today.r, 12, 788), zw = 960, zx = W + 70, zy = 330, zh = T.zoomH(r, zw);
  return page(WW, `
    <div class="ph" style="left:-80px;top:-80px;width:${WW + 160}px;height:${H + 160}px;background-image:url(${ph});filter:blur(50px) brightness(.5) saturate(1.3)"></div>
    <div class="abs" style="left:0;top:0;width:${WW}px;height:${H}px;background:rgba(10,24,30,.62)"></div>
    <div class="ph" style="left:0;top:${bandY}px;width:${WW}px;height:${bandH}px;background-image:url(${ph});background-size:${bandW}px ${bandH}px;background-position:50% 0;
      -webkit-mask-image:linear-gradient(180deg,transparent 0,#000 14%,#000 84%,transparent 100%)"></div>
    <div class="kick" style="left:84px;top:118px"><i></i>Siphon · Aquarium Care</div>
    <div class="hl" style="left:80px;top:176px;width:940px;font-size:112px">Your Tanks' Care, <em>At A Glance</em></div>
    ${tab(c.tanks.full, tw, { x: tx, y: ty })}
    ${T.zoom(c.today.full, r, zw, { x: zx, y: zy, rad: 40 })}
    <div class="hl" style="left:${zx}px;top:${Math.max(zy + zh + 90, 1560)}px;width:900px;font-size:100px">Every Job, <em>Every Tank</em></div>
  `);
}
// 3: the bettas along the top under the headline; a tablet with Will It Fit? open, its verdict zoomed in over the tablet's lower half
function tFit(c) {
  const ph = photo("1-betta-planted.jpg"), pH = 1000, tw = 800, tx = (W - tw) / 2, ty = 620;
  const r = xs(c.fit.r, 44, 756), zw = 1000, zy = H - T.zoomH(r, zw) - 56;
  return page(W, `
    <div class="ph" style="left:0;top:0;width:${W}px;height:${pH}px;background-image:url(${ph});background-size:2300px auto;background-position:40% 64%"></div>
    <div class="abs" style="left:0;top:0;width:${W}px;height:${pH + 2}px;background:linear-gradient(180deg,rgba(10,24,30,.92) 0%,rgba(10,24,30,.55) 34%,rgba(10,24,30,.3) 55%,rgba(10,24,30,.75) 80%,${K.bg} 100%)"></div>
    <div class="kick" style="left:66px;top:96px"><i></i>Tankmate Check</div>
    <div class="hl" style="left:62px;top:150px;width:960px;font-size:116px">Will These Fish <em>Get Along?</em></div>
    <div class="abs" style="left:70px;top:420px;width:940px;display:flex;align-items:center;gap:26px">
      <div style="font:800 112px/1 'Inter Display',Inter;color:${K.accent};letter-spacing:-3px">${fmt(SPECIES)}</div>
      <div class="sub" style="font-size:40px;line-height:1.15;color:${K.ink};font-weight:700">Species Checked<br><span style="color:${K.muted};font-weight:500">Against Your Tank</span></div>
    </div>
    ${tab(c.fit.full, tw, { x: tx, y: ty })}
    ${T.zoom(c.fit.full, r, zw, { x: (W - zw) / 2, y: zy, rad: 40 })}
  `);
}
// 4: big type; a tablet on the Guppy Tank with Water Change's menu open, the menu zoomed in over it, and the toast it ends on
function tQuick(c) {
  // (the zoom: the Water Change tile and its menu, the column under it; the toast where the tablet shows it, at the bottom)
  const tw = 800, tx = 40, ty = 640, m = c.menu, r = xs(m.r, 0, 278), zw = 540, zh = T.zoomH(r, zw), zy = 900;
  const sw = 960, sy = H - cardH(c.toast, sw) - 90;
  return page(W, `
    <div class="abs" style="left:0;top:0;width:${W}px;height:${H}px;background:radial-gradient(60% 26% at 88% 8%,rgba(95,224,208,.14),transparent 100%)"></div>
    <div class="hl" style="left:70px;top:110px;font-size:118px;line-height:1.04">Tap Water Change.<br>Pick 30%.<br><em>Done.</em></div>
    ${tab(m.full, tw, { x: tx, y: ty })}
    ${T.zoom(m.full, r, zw, { x: W - zw - 40, y: zy, rad: 36, style: "border-color:rgba(95,224,208,.45)" })}
    ${card(c.toast, sw, { x: (W - sw) / 2, y: sy, r: 30, style: "border:0" })}
  `);
}
// 5: a tablet on Money over the bichir tank, its In / Spent / Net row zoomed in right over the tablet's own row
function tMoney(c) {
  const ph = photo("4-bichir-planted.jpg"), tw = 820, tx = (W - tw) / 2 + 60, ty = 700, r = xs(c.tiles.r, 0, 800);
  const at = T.tabletAt(c.money, tw, { x: tx, y: ty }, 0, r.y + r.height / 2), zw = 1000, zh = T.zoomH(r, zw);
  return page(W, `
    <div class="ph" style="left:0;top:700px;width:${W}px;height:${H - 700}px;background-image:url(${ph});filter:brightness(.55) saturate(1.1)"></div>
    <div class="abs" style="left:0;top:600px;width:${W}px;height:${H - 600}px;background:linear-gradient(180deg,${K.bg} 0%,rgba(10,24,30,.35) 30%,rgba(10,24,30,.2) 70%,rgba(10,24,30,.8) 100%)"></div>
    <div class="kick" style="left:66px;top:96px"><i></i>Money</div>
    <div class="hl" style="left:62px;top:150px;width:960px;font-size:112px">Know What The Hobby <em>Really Costs</em></div>
    <div class="sub abs" style="left:66px;top:532px;width:960px">Every Purchase And Sale, Tank By Tank</div>
    ${tab(c.money, tw, { x: tx, y: ty })}
    ${T.zoom(c.money, r, zw, { x: 40, y: Math.round(at.y - zh / 2), rad: 36 })}
  `);
}
// 6: a tablet on the Bichir Planted page, its Jobs zoomed in; the Add A Job form (filled in) above it
function tJobs(c) {
  const ph = photo("6-cory-driftwood.jpg"), tw = 800, tx = W - tw - 40, ty = 640, l = c.list, r = xs(l.r, 0, 800);
  const fr = xs(c.form.r, 40, 760), fw = 760, fy = 560, fh = T.zoomH(fr, fw) + 18; // (+ room above Name, as on the phone)
  const at = T.tabletAt(l.full, tw, { x: tx, y: ty }, 0, r.y + r.height / 2), zw = 1000, zh = T.zoomH(r, zw), zy = Math.max(Math.round(at.y - zh / 2), fy + fh + 50);
  return page(W, `
    <div class="ph" style="left:0;top:0;width:${W}px;height:${H}px;background-image:url(${ph});background-size:auto ${H}px;background-position:30% 50%;filter:blur(3px) brightness(.32) saturate(1.1)"></div>
    <div class="abs" style="left:0;top:0;width:${W}px;height:${H}px;background:linear-gradient(180deg,rgba(10,24,30,.85) 0%,rgba(10,24,30,.35) 40%,rgba(10,24,30,.6) 100%)"></div>
    <div class="kick" style="left:66px;top:100px"><i></i>Add A Job</div>
    <div class="hl" style="left:62px;top:154px;width:960px;font-size:108px">Your Own Jobs: <em>Filter, Bulbs, Anything</em></div>
    ${tab(l.full, tw, { x: tx, y: ty })}
    ${T.zoom(c.form.full, fr, fw, { x: 40, y: fy, rad: 36, style: `border-top:18px solid ${K.bg};height:${fh + 2}px` })}
    ${T.zoom(l.full, r, zw, { x: 40, y: zy, rad: 36, style: "border-color:rgba(95,224,208,.45)" })}
  `);
}
// 7: the price, big, over the axolotl tank; a tablet on the Tanks grid of a three-tank setup
function tFree(c) {
  const ph = photo("5-axolotl-ledges.jpg"), pH = 1000, tw = 840;
  return page(W, `
    <div class="ph" style="left:0;top:0;width:${W}px;height:${pH}px;background-image:url(${ph});background-position:60% 50%;filter:brightness(.62) saturate(1.1)"></div>
    <div class="abs" style="left:0;top:0;width:${W}px;height:${pH + 2}px;background:linear-gradient(180deg,rgba(10,24,30,.75) 0%,rgba(10,24,30,.35) 40%,rgba(10,24,30,.55) 70%,${K.bg} 100%)"></div>
    <div class="hl" style="left:62px;top:110px;width:960px;font-size:150px;line-height:.98">Free For ${FREE_TANKS} Tanks.<br><em>No Ads.</em></div>
    <div class="sub abs" style="left:66px;top:612px;width:940px;color:${K.ink}">No Account Needed. Siphon Pro Adds More Tanks And Phone Reminders.</div>
    ${tab(c.free.full, tw, { x: (W - tw) / 2, y: 820 })}
  `);
}
// 8: a tablet with Share Tank open over the guppy tank, the share card itself zoomed out of it, big and tilted a little
function tShare(c) {
  const ph = photo("3-guppy-driftwood.jpg"), tw = 800, tx = 40, ty = 640, cw = 820;
  return page(W, `
    <div class="ph" style="left:-60px;top:-60px;width:${W + 120}px;height:${H + 120}px;background-image:url(${ph});background-size:auto ${H + 120}px;background-position:60% 50%;filter:blur(16px) brightness(.5) saturate(1.2)"></div>
    <div class="abs" style="left:0;top:0;width:${W}px;height:${H}px;background:rgba(10,24,30,.55)"></div>
    <div class="kick" style="left:66px;top:110px"><i></i>Share Tank</div>
    <div class="hl" style="left:62px;top:164px;width:960px;font-size:112px">Your Tank's Story, <em>Ready To Post</em></div>
    ${tab(c.opts.full, tw, { x: tx, y: ty })}
    ${card(c.card, cw, { x: W - cw - 40, y: 860, r: 30, style: "transform:rotate(-1.5deg);border:0" })}
  `);
}
// ---------- the iPad images (--ipad) ----------
// The same headlines and photos as the phone images, on the 13" iPad's 1080x1440 grid (scripts/store-shots-ipad.js): a
// drawn iPad with the whole iPad screen (1032 x 1376 pt, its side rail and wide layout, the iPad's own words), and the
// feature zoomed out of that same screen beside it (I.frame). xs() cuts a zoom to the screen's content column.
const ibg = (ph, { pos = "50% 50%", size = "cover", top = 0, height = I.H, dim = 0.5, blur = 0 } = {}) => `
    <div class="ph" style="left:${blur ? -60 : 0}px;top:${top - (blur ? 60 : 0)}px;width:${W + (blur ? 120 : 0)}px;height:${height + (blur ? 120 : 0)}px;background-image:url(${ph});background-size:${size};background-position:${pos};filter:${blur ? `blur(${blur}px) ` : ""}brightness(${dim}) saturate(1.15)"></div>
    <div class="abs" style="left:0;top:0;width:${W}px;height:${I.H}px;background:linear-gradient(180deg,${K.bg} 0%,rgba(10,24,30,.7) 24%,rgba(10,24,30,.3) 55%,rgba(10,24,30,.75) 100%)"></div>`;
const ihead = (kick, hl, { size = 92, sub = "", top = 66 } = {}) => `
    ${kick ? `<div class="kick" style="left:66px;top:${top}px"><i></i>${kick}</div>` : ""}
    <div class="hl" style="left:62px;top:${top + (kick ? 50 : 0)}px;width:960px;font-size:${size}px">${hl}</div>
    ${sub ? `<div class="sub abs" style="left:66px;top:${top + (kick ? 50 : 0) + Math.round(size * 2.1) + 18}px;width:960px;font-size:34px">${sub}</div>` : ""}`;
const izoom = (p, x0, x1, o = {}) => ({ p: p.full, r: xs(p.r, x0, x1), ...o });
function iPanorama(c) {
  const WW = 2 * W, ph = photo("1-betta-planted.jpg"), bandH = 760, bandW = Math.round(bandH * 1958 / 768);
  const r = xs(c.today.r, 160, 952), zw = 900, zh = T.zoomH(r, zw), zy = 360;
  return page(WW, `
    <div class="ph" style="left:-80px;top:-80px;width:${WW + 160}px;height:${I.H + 160}px;background-image:url(${ph});filter:blur(50px) brightness(.5) saturate(1.3)"></div>
    <div class="abs" style="left:0;top:0;width:${WW}px;height:${I.H}px;background:rgba(10,24,30,.62)"></div>
    <div class="ph" style="left:0;top:470px;width:${WW}px;height:${bandH}px;background-image:url(${ph});background-size:${bandW}px ${bandH}px;background-position:50% 0;
      -webkit-mask-image:linear-gradient(180deg,transparent 0,#000 14%,#000 84%,transparent 100%)"></div>
    ${ihead("Siphon · Aquarium Care", "Your Tanks' Care, <em>At A Glance</em>", { size: 96 })}
    ${I.ipad(c.tanks.full, 760, { x: (W - 760) / 2, y: 400 })}
    ${T.zoom(c.today.full, r, zw, { x: W + (W - zw) / 2, y: zy, rad: 40 })}
    <div class="hl" style="left:${W + 90}px;top:${Math.min(zy + zh + 70, I.H - 220)}px;width:900px;font-size:96px">Every Job, <em>Every Tank</em></div>
  `);
}
function iFit(c) {
  return page(W, I.frame({ bg: ibg(photo("1-betta-planted.jpg"), { size: "2000px auto", pos: "40% 64%", height: 900, dim: 0.85 }),
    head: ihead("Tankmate Check", "Will These Fish <em>Get Along?</em>", { sub: `<b>${fmt(SPECIES)}</b> Species Checked Against Your Tank` }),
    full: c.fit.full, zoom: izoom(c.fit, 150, 882, { side: "left", w: 660 }) }));
}
function iQuick(c) {
  return page(W, I.frame({ bg: `<div class="abs" style="left:0;top:0;width:${W}px;height:${I.H}px;background:radial-gradient(60% 30% at 88% 8%,rgba(95,224,208,.14),transparent 100%)"></div>`,
    head: ihead("", "Tap Water Change.<br>Pick 30%. <em>Done.</em>", { size: 96, top: 80 }),
    full: c.menu.full, zoom: izoom(c.menu, 420, 850, { side: "left", w: 520, style: "border-color:rgba(95,224,208,.45)" }) }));
}
function iMoney(c) {
  return page(W, I.frame({ bg: ibg(photo("4-bichir-planted.jpg"), { top: 500, height: I.H - 500, dim: 0.55 }),
    head: ihead("Money", "Know What The Hobby <em>Really Costs</em>", { sub: "Every Purchase And Sale, Tank By Tank" }),
    full: c.money.full, zoom: izoom(c.tiles, 110, 1002, { side: "left", w: 700 }) }));
}
function iJobs(c) {
  return page(W, I.frame({ bg: ibg(photo("6-cory-driftwood.jpg"), { pos: "30% 50%", dim: 0.32, blur: 3 }),
    head: ihead("Add A Job", "Your Own Jobs: <em>Filter, Bulbs, Anything</em>"),
    full: c.list.full, zoom: izoom(c.list, 416, 1032, { side: "left", w: 660, style: "border-color:rgba(95,224,208,.45)" }) }));
}
function iFree(c) {
  return page(W, I.frame({ bg: ibg(photo("5-axolotl-ledges.jpg"), { pos: "60% 50%", height: 900, dim: 0.62 }),
    head: ihead("", `Free For ${FREE_TANKS} Tanks. <em>No Ads.</em>`, { size: 110, top: 80, sub: "No Account Needed. Siphon Pro Adds More Tanks And Reminders." }),
    full: c.free.full, ipadW: 760 }));
}
function iShare(c) {
  const cw = 560;
  return page(W, I.frame({ bg: ibg(photo("3-guppy-driftwood.jpg"), { pos: "60% 50%", dim: 0.5, blur: 16 }),
    head: ihead("Share Tank", "Your Tank's Story, <em>Ready To Post</em>"), full: c.opts.full, ipadX: 50 })
    + card(c.card, cw, { x: W - cw - 40, y: 560, r: 26, style: "transform:rotate(-1.5deg);border:0" }));
}
// ---------- contact sheet ----------
function sheet(rows, aspect = 1920 / 1080) {
  const tw = 270, th = Math.round(tw * aspect), gap = 24, pad = 50, lab = 70, cols = Math.max(...rows.map((r) => r.files.length));
  const w = pad * 2 + cols * tw + (cols - 1) * gap, h = rows.length * (lab + th) + pad * 2 + (rows.length - 1) * 40;
  let y = pad, body = "";
  for (const r of rows) {
    body += `<div style="position:absolute;left:${pad}px;top:${y}px;font:700 34px Inter;color:${K.accent}">${r.label}</div>`;
    r.files.forEach((f, i) => { body += `<img src="data:image/png;base64,${fs.readFileSync(f).toString("base64")}" style="position:absolute;left:${pad + i * (tw + gap)}px;top:${y + lab}px;width:${tw}px;height:${th}px;border-radius:10px">`; });
    y += lab + th + 40;
  }
  return { w, h, html: `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;width:${w}px;height:${h}px;background:#05090b;position:relative">${body}</body></html>` };
}

async function main() {
  const want = process.argv.slice(2).map(Number).filter(Boolean);
  const list = IMAGES.filter((im) => !want.length || im.n.some((n) => want.includes(n)));
  const srv = await S.serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch();
  // Play: one 1080x1920 size. iPhone: each App Store size, laid out 1080 wide at that size's shape and drawn at its pixels
  // (tablet: Play's two tablet sizes, laid out 1080x1920 like the phone set and drawn at their pixels)
  // (iPad: the App Store's 13" size, laid out 1080x1440 and drawn at 2064x2752)
  const sizes = IPAD ? [{ ...I.SIZE, out: path.join(IOS_OUT, I.SIZE.dir), rel: `store/ios/screenshots-v2/${I.SIZE.dir}`, k: I.K, H: I.H }]
    : TABLET ? T.SIZES.map((z) => ({ ...z, out: path.join(OUT, z.dir), rel: `store/screenshots-v2/${z.dir}`, k: z.w / W, H: 1920 }))
    : IOS ? SIZES.map((z) => ({ ...z, out: path.join(IOS_OUT, z.dir), rel: `store/ios/screenshots-v2/${z.dir}`, px: true, k: z.w / W, H: z.h * W / z.w }))
    : [{ out: OUT, rel: "store/screenshots-v2", k: 1, H: 1920 }];
  try {
    for (const z of sizes) fs.mkdirSync(z.out, { recursive: true });
    const fctxs = await Promise.all(sizes.map((z) => browser.newContext({ viewport: { width: 2 * W, height: Math.ceil(z.H) + 1 }, deviceScaleFactor: z.k })));
    const fps = await Promise.all(fctxs.map((c) => c.newPage()));
    const cut = await (await browser.newContext({ viewport: { width: 1320, height: 2868 }, deviceScaleFactor: 1 })).newPage();
    for (const im of list) {
      const caps = {};
      for (const name of im.caps) {
        // (Siphon Free's image: only three of the made-up tanks, and nothing the others logged)
        const h = await open(browser, url, im.free ? { seed: false } : { jobs: !im.noJobs });
        if (im.free) await seedThree(h);
        Object.assign(caps, await CAP[name](h));
        if (IPAD) await I.checkWords(h.page); // (no "phone" or "iPhone" about the device on an iPad's screen)
        await h.ctx.close();
      }
      for (let s = 0; s < sizes.length; s++) {
        const z = sizes[s], fp = fps[s];
        H = z.H;
        const html = IPAD ? im.idraw(caps) : TABLET ? im.tdraw(caps) : im.draw(caps);
        await fp.setViewportSize({ width: im.wide ? 2 * W : W, height: Math.ceil(H) + 1 });
        await fp.setContent(html); await fp.evaluate(() => document.fonts.ready); await fp.waitForTimeout(250);
        for (let i = 0; i < im.files.length; i++) {
          const file = path.join(z.out, im.files[i]);
          if (!z.px) { await fp.screenshot({ path: file, clip: { x: i * W, y: 0, width: W, height: H } }); if (TABLET) T.checkPng(file, z.w, z.h); if (IPAD) I.checkPng(file); }
          else {
            // (iPhone: the size's height isn't a whole number of these units, so a pixel row over is taken and the PNG is cut to
            // the exact size on a 1x page; a fractional clip alone comes out a row short or long)
            const buf = await fp.screenshot({ clip: { x: i * W, y: 0, width: W, height: Math.min(Math.ceil(H) + 1, (z.h + 1.5) / z.k) } });
            await cut.setViewportSize({ width: z.w, height: z.h });
            await cut.setContent(`<body style="margin:0"><img style="display:block" src="data:image/png;base64,${buf.toString("base64")}">`); await cut.waitForTimeout(50);
            await cut.screenshot({ path: file });
          }
          console.log(`wrote ${z.rel}/${im.files[i]}  (${im.say[i]})`);
        }
      }
    }
    if (!want.length && IPAD) {
      const set = (dir) => IMAGES.flatMap((im) => im.files).map((f) => path.join(dir, f));
      await I.compare(browser, [{ label: 'iPad 13" (store/ios/screenshots-v2/ipad-13)', files: set(sizes[0].out), aspect: I.SIZE.h / I.SIZE.w },
        { label: 'iPhone 6.9" (store/ios/screenshots-v2/6.9)', files: set(path.join(IOS_OUT, "6.9")), aspect: 2868 / 1320 }], path.join(IOS_OUT, "compare-ipad.png"), { bg: "#05090b", ink: K.accent });
      console.log("wrote store/ios/screenshots-v2/compare-ipad.png");
    } else if (!want.length && TABLET) {
      const set = (dir) => IMAGES.flatMap((im) => im.files).map((f) => path.join(dir, f));
      await T.compare(browser, [{ label: 'Tablet 7" (store/screenshots-v2/tablet-7; tablet-10 is the same, larger)', files: set(sizes[0].out) },
        { label: "Phone (store/screenshots-v2)", files: set(OUT) }], path.join(OUT, "compare-tablet.png"), { bg: "#05090b", ink: K.accent });
      console.log("wrote store/screenshots-v2/compare-tablet.png");
    } else if (!want.length) {
      const nu = IMAGES.flatMap((im) => im.files).map((f) => path.join(sizes[0].out, f)).filter((f) => fs.existsSync(f));
      const s = IOS ? sheet([{ label: 'iPhone 6.9" (store/ios/screenshots-v2/6.9)', files: nu }], 2868 / 1320)
        : sheet([{ label: "New (Mockup, store/screenshots-v2)", files: nu }, { label: "Live Set (store/screenshots)", files: fs.readdirSync(OLD).filter((f) => f.endsWith(".png")).sort().map((f) => path.join(OLD, f)) }]);
      const sc = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: 1 }), sp = await sc.newPage();
      await sp.setContent(s.html); await sp.waitForTimeout(300);
      await sp.screenshot({ path: path.join(IOS ? IOS_OUT : OUT, "compare.png") });
      console.log(`wrote ${IOS ? "store/ios/screenshots-v2" : "store/screenshots-v2"}/compare.png`);
    }
  } finally { await browser.close(); srv.close(); }
}
// the made-up data for three tanks only (Blue Crayfish, Guppy Tank, Axolotl Tank), with their photos
async function seedThree(h) {
  const keep = ["Blue Crayfish", "Guppy Tank", "Axolotl Tank"];
  const list = S.steps().filter(([, d]) => keep.includes(d.tank));
  const bad = await h.page.evaluate(async (list) => { const c = document.querySelector("fish-room-card"), bad = [];
    for (const [service, data] of list) { const r = await c._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true });
      if (!r || !r.response || r.response.ok === false) bad.push(service + " " + JSON.stringify(r && r.response)); }
    return bad; }, list);
  if (bad.length) throw new Error("Seeding three tanks: " + bad.join("; "));
  await h.wait(300);
  await addPhotosFor(h, keep);
}
async function addPhotosFor(h, keep) {
  const list = keep.map((t) => ({ tank: t, src: photo(S.PHOTOS[t].file) }));
  await h.page.evaluate(async (list) => {
    const c = document.querySelector("fish-room-card"), P = window.ARC.photos, files = window.__files, key = Object.keys(files).find((k) => /(^|\/)tanks\.json$/.test(k));
    const tanks = JSON.parse(files[key]).map((it) => ({ name: it.summary, ...JSON.parse(it.description) }));
    for (const p of list) { const t = tanks.find((x) => x.name === p.tank); const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = p.src; });
      const k = Math.min(1, P.MAX_SIDE / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement("canvas"); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
      cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height); await P.add(P.tankKey(t.id), cv.toDataURL("image/jpeg", 0.86)); }
    P.rev = (P.rev || 0) + 1; if (c._render) c._render();
  }, list);
  await h.wait(500);
}

module.exports = { IMAGES };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
