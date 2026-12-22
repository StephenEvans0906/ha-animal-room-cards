// Makes the Google Play phone screenshots in store/screenshots/ (1080x1920 PNG) from the real app UI.
// Run: node scripts/store-shots.js            (all shots)
//      node scripts/store-shots.js 5 6        (just shots 5 and 6)
//      DEBUG=1 node scripts/store-shots.js 2  (also writes the raw screen and a button dump to $DEBUG_DIR or <tmp>/store-shots/)
// It serves app/www (with the card straight from cards/, no build step), pretends to be a test build (so Siphon Pro is
// on), fixes the clock to Sun Dec 20 2026 10:00 (America/Chicago), and writes made-up tanks and a few months of money
// through the app's own FishLogic scripts (the same path Try Sample Tanks uses). No real names: buyers are clubs and shops.
// Needs Playwright with Chromium (require("playwright")).
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs"), http = require("http");

const ROOT = path.join(__dirname, "..");
const WWW = path.join(ROOT, "app", "www");
const OUT = path.join(ROOT, "store", "screenshots");
const DEBUG = !!process.env.DEBUG, DBG = process.env.DEBUG_DIR || path.join(require("os").tmpdir(), "store-shots");
const NOW = "2026-12-20T10:00:00";
const TZ = "America/Chicago";
// the phone screen inside the frame: CSS size and how sharp it is drawn (then scaled down into the frame)
const VIEW = { width: 412, height: 716 }, DPR = 2.5;
const FRAME = { width: 1080, height: 1920, top: 300, screenWidth: 900 };

const SHOTS = [
  { file: "1-tanks.png", caption: "Every Tank At A Glance", run: shotTanks },
  { file: "2-quick-actions.png", caption: "Log Maintenance In One Tap", run: shotQuick },
  { file: "3-livestock-tests.png", caption: "Counts And Tests Kept For You", run: shotLivestock },
  { file: "4-equipment.png", caption: "Never Miss A Filter Clean", run: shotEquipment },
  { file: "5-money.png", caption: "See What Your Tanks Earn", run: shotMoney },
  { file: "6-breakdown.png", caption: "Which Strains Pay For Themselves", run: shotBreakdown },
  { file: "7-orders.png", caption: "Track Orders Until They Arrive", run: shotOrder },
  { file: "8-sale.png", caption: "Log A Sale In Seconds", run: shotSale },
];

// ---------- made-up data (dates relative to NOW) ----------
const day = (n) => { const d = new Date(NOW); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const on = (md) => `2026-${md}`; // "07-14" -> 2026-07-14
const P = "Planted 29", BD = "Blue Dream Rack", FR = "Fire Red Rack", BT = "Betta 5", GO = "Grow Out 20";
const BDN = "Blue Dream Shrimp", FRN = "Fire Red Shrimp";
// water targets as Edit Tank saves them for a preset (WPRESETS in cards/animal-room-cards.js)
const N3 = { nh3: [0, 0], no2: [0, 0] };
const PRESET = {
  planted: { temp: [72, 80], ph: [6.0, 7.2], ...N3, no3: [0, 20], gh: [3, 10], kh: [2, 6] },
  neo: { temp: [68, 78], ph: [6.5, 8.0], ...N3, no3: [0, 20], gh: [6, 12], kh: [2, 8], tds: [150, 300] },
  tropical: { temp: [75, 80], ph: [6.5, 7.5], ...N3, no3: [0, 20], gh: [4, 12], kh: [3, 8] },
};
const water = (key) => ({ waterPreset: key, waterParams: Object.entries(PRESET[key]).map(([k, r]) => ({ k, lo: r[0], hi: r[1] })) });
function steps() {
  const tank = (name, changes) => ["fish_tank_update", { add: true, tank: name, changes }];
  const log = (t, a) => ["fish_log", { tank: t, ...a }];
  const sale = (t, what, count, price, date, extra = {}) => log(t, { type: "sale", what, count, price, cat: "Shrimp", date, extra });
  const buy = (t, what, price, cat, date, extra = {}) => log(t, { type: "expense", what, price, cat, date, extra });
  const gear = (name, kind, every, last) => ({ name, kind, every, ...(last ? { last } : {}) });
  return [
    tank(P, { group: "Fish", started: "2025-03-15", ...water("planted"), size: "29 gal", volume: 29, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Flakes", livestock: [],
      equipmentList: [gear("Canister Filter", "canister", 30), gear("Heater", "heater", 90), gear("CO2 Cylinder", "co2", 60), gear("LED Light", "light", 0)] }),
    tank(BD, { group: "Shrimp", started: "2026-02-10", ...water("neo"), size: "10 gal", volume: 10, volumeUnit: "gal", wcDays: 14, feedDays: 2, food: "Shrimp Pellets", livestock: [], equipmentList: [gear("Sponge Filter", "sponge", 30)] }),
    tank(FR, { group: "Shrimp", started: "2026-03-14", ...water("neo"), size: "10 gal", volume: 10, volumeUnit: "gal", wcDays: 14, feedDays: 2, food: "Shrimp Pellets", livestock: [], equipmentList: [gear("Sponge Filter", "sponge", 30)] }),
    tank(GO, { group: "Shrimp", started: "2026-09-01", ...water("neo"), size: "20 gal long", volume: 20, volumeUnit: "gal", wcDays: 10, feedDays: 2, food: "Biofilm Powder", livestock: [], equipmentList: [gear("Sponge Filter", "sponge", 45)] }),
    tank(BT, { group: "Fish", started: "2026-05-02", ...water("tropical"), size: "5 gal", volume: 5, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Betta Pellets", livestock: [], equipmentList: [gear("HOB Filter", "hob", 30), gear("Heater", "heater", 90, day(40))] }),
    // Planted 29
    log(P, { type: "added", what: "Neon Tetras", count: 12, price: 30, date: on("06-06"), extra: { cat: "Fish", platform: "Local Fish Store" } }),
    log(P, { type: "added", what: "Panda Corydoras", count: 6, price: 36, date: on("06-06"), extra: { cat: "Fish", platform: "Local Fish Store" } }),
    log(P, { type: "added", what: "Amano Shrimp", count: 5, price: 15, date: on("08-22"), extra: { cat: "Shrimp", platform: "Local Fish Store" } }),
    log(P, { type: "loss", what: "Neon Tetras", count: 1, date: on("09-03") }),
    log(P, { type: "wc", pct: 30, date: day(20) }), log(P, { type: "wc", pct: 30, date: day(13) }), log(P, { type: "wc", pct: 30, date: day(6) }),
    log(P, { type: "filter", what: "Canister Filter", date: day(26), extra: { act: "Cleaned" } }),
    log(P, { type: "filter", what: "Heater", date: day(70), extra: { act: "Checked" } }),
    log(P, { type: "filter", what: "CO2 Cylinder", date: day(41), extra: { act: "Checked" } }),
    log(P, { type: "test", date: day(22), extra: { p_temp: 77, p_ph: 6.8, p_nh3: 0, p_no2: 0, p_no3: 10, p_gh: 6, p_kh: 4 } }),
    log(P, { type: "test", date: day(12), extra: { p_temp: 78, p_ph: 6.8, p_nh3: 0, p_no2: 0, p_no3: 15, p_gh: 6, p_kh: 4 } }),
    log(P, { type: "test", date: day(2), extra: { p_temp: 78, p_ph: 6.8, p_nh3: 0, p_no2: 0, p_no3: 15, p_gh: 7, p_kh: 4 } }),
    log(P, { type: "feed", date: day(0) }),
    // Blue Dream Rack
    log(BD, { type: "added", what: BDN, count: 20, price: 60, date: on("02-10"), extra: { cat: "Shrimp", platform: "AquaBid" } }),
    log(BD, { type: "count", what: BDN, count: 140, date: on("07-01") }),
    log(BD, { type: "wc", pct: 20, date: day(9) }),
    log(BD, { type: "filter", what: "Sponge Filter", date: day(18), extra: { act: "Cleaned" } }),
    log(BD, { type: "berried", what: BDN, date: day(4) }),
    log(BD, { type: "feed", date: day(1) }),
    log(BD, { type: "test", date: day(3), extra: { p_temp: 72, p_ph: 7.4, p_nh3: 0, p_no2: 0, p_no3: 5 } }),
    // Fire Red Rack
    log(FR, { type: "added", what: FRN, count: 25, price: 50, date: on("03-14"), extra: { cat: "Shrimp", platform: "Facebook" } }),
    log(FR, { type: "count", what: FRN, count: 120, date: on("07-01") }),
    log(FR, { type: "wc", pct: 20, date: day(15) }),
    log(FR, { type: "filter", what: "Sponge Filter", date: day(33), extra: { act: "Cleaned" } }),
    log(FR, { type: "feed", date: day(2) }),
    // Grow Out 20
    log(GO, { type: "added", what: "Orange Sunkist Shrimp", count: 15, price: 45, date: on("09-12"), extra: { cat: "Shrimp", platform: "AquaBid" } }),
    log(GO, { type: "wc", pct: 25, date: day(5) }),
    log(GO, { type: "filter", what: "Sponge Filter", date: day(20), extra: { act: "Cleaned" } }),
    log(GO, { type: "feed", date: day(1) }),
    log(GO, { type: "test", date: day(6), extra: { p_temp: 72, p_ph: 7.2, p_nh3: 0, p_no2: 0, p_no3: 5, p_gh: 8, p_kh: 3, p_tds: 210 } }),
    buy(GO, "Blue Jelly Shrimp", 48, "Shrimp", day(3), { count: 20, order: "open", platform: "AquaBid", buyer: "" }),
    // Betta 5
    log(BT, { type: "added", what: "Betta", count: 1, price: 18, date: on("05-02"), extra: { cat: "Fish" } }),
    log(BT, { type: "wc", pct: 50, date: day(8) }),
    log(BT, { type: "filter", what: "HOB Filter", date: day(29), extra: { act: "Cleaned" } }),
    log(BT, { type: "feed", date: day(1) }),
    // sales (no people: clubs, shops and platforms)
    sale(BD, BDN, 10, 40, on("07-11"), { platform: "Facebook" }),
    sale(FR, FRN, 10, 30, on("07-25"), { platform: "Local Fish Club" }),
    sale(BD, BDN, 15, 60, on("08-09"), { platform: "AquaBid", fee: 6 }),
    sale(FR, FRN, 12, 36, on("08-30"), { platform: "Facebook" }),
    sale(BD, BDN, 20, 80, on("09-13"), { platform: "Local Fish Club" }),
    sale(FR, FRN, 15, 45, on("09-27"), { platform: "AquaBid", fee: 4.5 }),
    sale(BD, BDN, 15, 60, on("10-11"), { platform: "Facebook" }),
    sale(FR, FRN, 20, 60, on("10-24"), { platform: "Local Fish Club" }),
    sale(BD, BDN, 25, 100, on("11-08"), { platform: "AquaBid", fee: 10 }),
    sale(FR, FRN, 15, 45, on("11-21"), { platform: "Facebook" }),
    sale(BD, BDN, 20, 90, on("12-05"), { platform: "Facebook" }),
    sale(FR, FRN, 20, 60, on("12-12"), { platform: "AquaBid", fee: 6 }),
    sale(BD, BDN, 15, 60, on("12-18"), { platform: "Local Fish Club" }),
    // purchases
    buy(null, "Shrimp Pellets", 14, "Food", on("07-03")),
    buy(P, "Aquarium Plants", 32, "Plants", on("07-19"), { platform: "Local Fish Store" }),
    buy(null, "Test Kit", 35, "Supplies", on("08-14")),
    buy(P, "CO2 Refill", 20, "Equipment", on("09-05")),
    buy(null, "Biofilm Powder", 18, "Food", on("10-02")),
    buy(GO, "Sponge Filter", 12, "Equipment", on("10-20")),
    buy(null, "Shrimp Pellets", 14, "Food", on("11-10")),
    buy(null, "Shipping Boxes", 22, "Supplies", on("11-28")),
    buy(P, "Driftwood", 30, "Equipment", on("11-14"), { platform: "Local Fish Store" }),
    buy(P, "Aquarium Plants", 24, "Plants", on("12-06"), { platform: "Facebook" }),
    buy(BD, BDN, 36, "Shrimp", on("12-09"), { count: 20, platform: "AquaBid" }), // new blood for the strain (money only)
    buy(null, "Shrimp Pellets", 15, "Food", on("12-15")),
  ];
}

// ---------- serve app/www (card files from cards/), stamped as a test build ----------
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png" };
function serve() {
  return new Promise((res) => {
    const srv = http.createServer((q, r) => {
      let p = decodeURIComponent(q.url.split("?")[0]); if (p === "/") p = "/index.html";
      if (p === "/build.json") { r.writeHead(200, { "content-type": "application/json" }); return r.end(JSON.stringify({ number: 1, commit: "0000000", date: "2026-12-20" })); }
      const file = p.startsWith("/card/") ? path.join(ROOT, "cards", path.basename(p)) : path.join(WWW, path.normalize(p));
      fs.readFile(file, (e, d) => { if (e) { r.writeHead(404); return r.end("no"); } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "text/plain" }); r.end(d); });
    });
    srv.listen(0, "127.0.0.1", () => res(srv));
  });
}

// ---------- the phone ----------
async function openApp(browser, url) {
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: DPR, hasTouch: true, isMobile: true, timezoneId: TZ, colorScheme: "dark", locale: "en-US" });
  // a pretend Capacitor shell, just enough for the app to start (no network, no Home Assistant)
  await ctx.addInitScript(() => {
    const files = {};
    window.Capacitor = { isNativePlatform: () => true, Plugins: {
      Filesystem: { async readFile({ path }) { if (!(path in files)) throw new Error("File does not exist"); return { data: files[path] }; }, async writeFile({ path, data }) { files[path] = data; return { uri: "file:///" + path }; }, async stat({ path }) { if (!(path in files)) throw new Error("File does not exist"); return { size: files[path].length }; } },
      Share: { async share() {} }, Browser: { async open() {}, async close() {} },
      App: { addListener() { return { remove() {} }; }, async getLaunchUrl() { return undefined; } },
      Clipboard: { async write() {} },
      SecureStoragePlugin: { async get() { throw new Error("Item with given key does not exist"); }, async set() { return { value: true }; }, async remove() { return { value: true }; } },
      CapacitorHttp: { async request() { throw new Error("offline"); } },
      LocalNotifications: { async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; }, async schedule() {}, async cancel() {}, async getPending() { return { notifications: [] }; } },
      StatusBar: { async setBackgroundColor() {}, async setStyle() {} },
    } };
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error("pageerror:", e.message));
  if (DEBUG) page.on("console", (m) => console.error("console:", m.type(), m.text()));
  await page.clock.install({ time: new Date(NOW) });
  await page.goto(url);
  await page.waitForFunction(() => { const c = document.querySelector("fish-room-card"); return c && c._hass && c.shadowRoot; }, null, { timeout: 10000 });
  // write the made-up data through the app's own scripts, one at a time
  const fails = await page.evaluate(async (list) => {
    const c = document.querySelector("fish-room-card"), bad = [];
    for (const [service, data] of list) {
      const r = await c._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true });
      const res = r && r.response;
      if (!res || res.ok === false) bad.push(`${service} ${JSON.stringify(data).slice(0, 80)}: ${JSON.stringify(res)}`);
    }
    return bad;
  }, steps());
  if (fails.length) throw new Error("Seeding failed:\n" + fails.join("\n"));
  await page.waitForTimeout(600);
  const R = (sel) => page.locator("fish-room-card").locator(sel);
  return { ctx, page, R, wait: (ms) => page.waitForTimeout(ms) };
}

// a button dump of what's visible (DEBUG)
const dump = (page) => page.evaluate(() => { const c = document.querySelector("fish-room-card"); const R = c.shadowRoot;
  return [...R.querySelectorAll("button,input,select,textarea,[data-open],[id]")].filter((e) => e.offsetParent !== null).map((e) => `${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}${e.className && typeof e.className === "string" ? "." + e.className.split(" ").join(".") : ""}${[...e.attributes].filter((a) => a.name.startsWith("data-")).map((a) => `[${a.name}=${a.value}]`).join("")} "${(e.textContent || e.placeholder || "").trim().replace(/\s+/g, " ").slice(0, 50)}"`).join("\n"); });

// the popup's scroll box (the modal), scrolled so `sel` sits `top` px below the top of the screen
async function scrollTo(h, sel, top = 70) {
  await h.page.evaluate(([sel, top]) => {
    const R = document.querySelector("fish-room-card").shadowRoot;
    const el = R.querySelector(sel); if (!el) throw new Error("not found: " + sel);
    let p = el.parentElement; while (p && !(p.scrollHeight > p.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement || (p.getRootNode() && p.getRootNode().host);
    const box = p || document.scrollingElement;
    const y = el.getBoundingClientRect().top - (p ? p.getBoundingClientRect().top : 0);
    box.scrollTop += y - top;
  }, [sel, top]);
  await h.wait(250);
}
const openTank = async (h, name) => { await h.R(`[data-open]`).filter({ hasText: name }).first().click(); await h.wait(500); };

// ---------- the shots ----------
// scrolls the popup so the heading (or other leaf text) `text` sits `top` px from the top of the screen
async function scrollToText(h, text, top = 70) {
  const sel = await h.page.evaluate((text) => {
    const R = document.querySelector("fish-room-card").shadowRoot, want = text.toLowerCase();
    const el = [...R.querySelectorAll("*")].find((e) => e.offsetParent !== null && e.textContent.trim().toLowerCase() === want && ![...e.children].some((c) => c.textContent.trim().toLowerCase() === want));
    if (!el) return null;
    el.setAttribute("data-shot", "1"); return "[data-shot]";
  }, text);
  if (!sel) throw new Error("not found: " + text);
  await scrollTo(h, sel, top);
  await h.page.evaluate(() => document.querySelector("fish-room-card").shadowRoot.querySelector("[data-shot]").removeAttribute("data-shot"));
}
async function shotTanks(h) { /* main page as it opens */ }
async function shotQuick(h) { await openTank(h, P); await h.R("[data-wc=\"30\"]").click(); await h.wait(700); }
async function shotLivestock(h) { await openTank(h, P); await scrollToText(h, "Livestock", 24); }
async function shotEquipment(h) { await openTank(h, P); await scrollToText(h, "Equipment", 24); }
async function shotMoney(h) { await h.R("#moneyopen").click(); await h.wait(500); }
async function shotBreakdown(h) {
  await h.R("#moneyopen").click(); await h.wait(500);
  await h.R("[data-mtab=item]").click(); await h.wait(300);
  await h.R("button.mrow").filter({ hasText: BDN }).first().click(); await h.wait(400);
  await scrollToText(h, "Breakdown", 12);
}
// the tank popup from its title down to the end of the On Order block (its 📦 Arrived / Cancel Order buttons); the
// screen is cropped just above the next section so no row is cut in half
async function shotOrder(h) {
  await openTank(h, GO);
  const bottom = await h.page.evaluate(() => {
    const R = document.querySelector("fish-room-card").shadowRoot;
    const cancel = [...R.querySelectorAll("button")].find((b) => b.offsetParent !== null && b.textContent.trim() === "Cancel Order");
    const next = [...R.querySelectorAll("*")].find((e) => e.offsetParent !== null && e.textContent.trim() === "Livestock" && !e.children.length);
    const cb = cancel.getBoundingClientRect().bottom;
    return Math.round(next ? Math.min(next.getBoundingClientRect().top - 6, cb + 28) : cb + 28);
  });
  if (bottom > VIEW.height) throw new Error("On Order block doesn't fit on one screen");
  return { clip: { x: 0, y: 0, width: VIEW.width, height: bottom } };
}
async function shotSale(h) {
  await h.R("#saleopen").click(); await h.wait(500);
  await h.R("#sfor").selectOption({ label: BD }); await h.wait(200);
  if (await h.R("#swhat_sel").count()) await h.R("#swhat_sel").selectOption({ label: BDN }); else await h.R("#swhat").fill(BDN);
  await h.wait(250);
  await h.R("#sqty").fill("12"); await h.R("#sprice").fill("54"); await h.wait(150);
  await h.R("#sbuyer").fill("Local Fish Club");
  await h.R("#splatform").fill("Facebook");
  await h.R("#sfee").fill("3");
  await h.page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
  await h.page.evaluate(() => { const a = document.querySelector("fish-room-card").shadowRoot.activeElement; if (a) a.blur(); });
  await h.wait(300);
}

// ---------- frame: caption on top, the screen below ----------
function frameHtml(caption, img) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;width:${FRAME.width}px;height:${FRAME.height}px;overflow:hidden;background:radial-gradient(ellipse at 50% 0%,#15364a 0%,#0d1f2b 55%,#0a1822 100%);}
  .cap{position:absolute;left:70px;right:70px;top:0;height:${FRAME.top}px;display:flex;align-items:center;justify-content:center;text-align:center;
    text-wrap:balance;font:800 76px/1.12 "Inter","Roboto","Segoe UI",system-ui,sans-serif;color:#eaf6f7;letter-spacing:-0.5px}
  .shot{position:absolute;top:${FRAME.top}px;left:${(FRAME.width - FRAME.screenWidth) / 2}px;width:${FRAME.screenWidth}px;border-radius:44px;overflow:hidden;
    box-shadow:0 0 0 10px #071219,0 0 0 12px #2b4a57,0 30px 80px rgba(0,0,0,.55)}
  .shot img{display:block;width:100%}
  </style></head><body><div class="cap">${caption}</div><div class="shot"><img src="data:image/png;base64,${img.toString("base64")}"></div></body></html>`;
}

(async () => {
  const want = process.argv.slice(2).map(Number).filter(Boolean);
  const list = SHOTS.filter((s, i) => !want.length || want.includes(i + 1));
  const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch();
  if (DEBUG) fs.mkdirSync(DBG, { recursive: true });
  fs.mkdirSync(OUT, { recursive: true });
  try {
    const fctx = await browser.newContext({ viewport: { width: FRAME.width, height: FRAME.height }, deviceScaleFactor: 1 });
    const fpage = await fctx.newPage();
    for (const s of list) {
      const h = await openApp(browser, url);
      const opt = (await s.run(h)) || {};
      await h.wait(300);
      const raw = await h.page.screenshot(opt.clip ? { clip: opt.clip } : {});
      if (DEBUG) { fs.writeFileSync(path.join(DBG, s.file), raw); fs.writeFileSync(path.join(DBG, s.file + ".txt"), await dump(h.page)); }
      await h.ctx.close();
      await fpage.setContent(frameHtml(s.caption, raw));
      await fpage.waitForTimeout(150);
      await fpage.screenshot({ path: path.join(OUT, s.file) });
      console.log("wrote store/screenshots/" + s.file + "  (" + s.caption + ")");
    }
  } finally { await browser.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
