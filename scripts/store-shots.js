// Makes the Google Play phone screenshots in store/screenshots/ (1080x1920 PNG) from the real app UI, each inside a
// drawn phone (status bar, punch-hole camera, gesture pill) under a Title Case caption.
// Run: node scripts/store-shots.js            (all shots)
//      node scripts/store-shots.js 3 5        (just shots 3 and 5)
//      DEBUG=1 node scripts/store-shots.js 2  (also writes the raw screen and a button dump to $DEBUG_DIR or <tmp>/store-shots/)
// It serves app/www (with the card straight from cards/, no build step), pretends to be a test build (so Siphon Pro is
// on), fixes the clock to Sun Dec 20 2026 10:00 (America/Chicago), and writes made-up tanks, a few months of log and
// money entries through the app's own FishLogic scripts (the same path Try Sample Tanks uses). No real names anywhere.
// The Money tile on the main page is set to Small (the app's own per-phone setting) so the tanks lead.
// Needs Playwright with Chromium (require("playwright")).
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs"), http = require("http");

const ROOT = path.join(__dirname, "..");
const WWW = path.join(ROOT, "app", "www");
const OUT = path.join(ROOT, "store", "screenshots");
const DEBUG = !!process.env.DEBUG, DBG = process.env.DEBUG_DIR || path.join(require("os").tmpdir(), "store-shots");
const NOW = "2026-12-20T10:00:00";
const TZ = "America/Chicago";
// the phone: outer body in frame px; the screen inside it is SCREEN css px wide, drawn DPR sharp, then scaled down
const PHONE = { top: 290, width: 770, height: 1590, bezel: 16, radius: 100 };
const STATUS = 30, NAV = 22; // status bar and gesture bar heights, in screen css px
const SCALE = (PHONE.width - 2 * PHONE.bezel) / 412;
const VIEW = { width: 412, height: Math.floor((PHONE.height - 2 * PHONE.bezel) / SCALE) - STATUS - NAV }, DPR = 2.5;
const FRAME = { width: 1080, height: 1920, capHeight: 280 };

// One idea per shot, visuals first, nothing cut at the edges (the app as of build 178: Tanks / Today / Money / More).
// shotFit (Will It Fit?, slot 7 until Update 2), shotGraph, shotSpecies, shotLivestock, shotCalc, shotQuick and shotEquipment are kept for when the set changes again.
const SHOTS = [
  { file: "1-tanks.png", caption: "All Your Tanks At A Glance", run: shotTanks, noPhoto: ["Blue Crayfish", "Guppy Tank", "Bichir Planted", "Axolotl Tank", "Cory Tank"] },
  { file: "2-tank.png", caption: "Every Tank, Its Whole Story", run: shotHero },
  { file: "3-widget.png", caption: "Log Today's Tasks From Your Home Screen", run: shotWidget, device: true },
  { file: "4-today.png", caption: "Today's Tasks, Grouped For You", run: shotToday },
  { file: "5-log-several.png", caption: "Log Several Tanks At Once", run: shotLogSeveral },
  { file: "6-share.png", caption: "Show Off Your Tank", run: shotShare },
  { file: "7-guide.png", caption: "Good And Bad Tankmates For 745 Species", run: shotGuide },
  { file: "8-money.png", caption: "Know What The Hobby Costs", run: shotMoney },
];

// ---------- made-up data (dates relative to NOW) ----------
const day = (n) => { const d = new Date(NOW); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const on = (md) => `2026-${md}`; // "07-14" -> 2026-07-14
// Stephen's own six tanks (store/photos, his photos; README there), with made-up logs around them
const BS = "Planted Community", BC = "Blue Crayfish", GT = "Guppy Tank", BP = "Bichir Planted", AX = "Axolotl Tank", CT = "Cory Tank";
const MED = "Ich Medicine";
// tank photo per tank, and a crop of it for one livestock row's thumbnail ([x, y, w, h] as fractions of the photo)
const PHOTOS = {
  [BS]: { file: "1-betta-planted.jpg", rows: {} }, // (no row thumbnail: the fish in this photo aren't the tank's made-up stock)
  [BC]: { file: "2-blue-crayfish.jpg", rows: { "Blue Crayfish": [0.4, 0.62, 0.14, 0.32] } },
  [GT]: { file: "3-guppy-driftwood.jpg", rows: { "Endler Guppies": [0.74, 0.46, 0.13, 0.3] } },
  [BP]: { file: "4-bichir-planted.jpg", rows: { "Albino Senegal Bichir": [0.48, 0.24, 0.22, 0.26] } },
  [AX]: { file: "5-axolotl-ledges.jpg", rows: { "Axolotl": [0.66, 0.73, 0.33, 0.25] } },
  [CT]: { file: "6-cory-driftwood.jpg", rows: { "Albino Corydoras": [0.72, 0.62, 0.2, 0.3] } },
};
// water targets as Edit Tank saves them for a preset (WPRESETS in cards/animal-room-cards.js)
const N3 = { nh3: [0, 0], no2: [0, 0] };
const PRESET = {
  planted: { temp: [72, 80], ph: [6.0, 7.2], ...N3, no3: [0, 20], gh: [3, 10], kh: [2, 6] },
  tropical: { temp: [75, 80], ph: [6.5, 7.5], ...N3, no3: [0, 20], gh: [4, 12], kh: [3, 8] },
  livebearer: { temp: [72, 80], ph: [7.0, 8.2], ...N3, no3: [0, 20], gh: [10, 20], kh: [6, 12] },
  axolotl: { temp: [60, 66], ph: [7.0, 8.0], ...N3, no3: [0, 20], gh: [7, 14], kh: [3, 8] },
};
const water = (key) => ({ waterPreset: key, waterParams: Object.entries(PRESET[key]).map(([k, r]) => ({ k, lo: r[0], hi: r[1] })) });
function steps() {
  const tank = (name, changes) => ["fish_tank_update", { add: true, tank: name, changes }];
  const log = (t, a) => ["fish_log", { tank: t, ...a }];
  const buy = (t, what, price, cat, date, extra = {}) => log(t, { type: "expense", what, price, cat, date, extra });
  const sale = (t, what, count, price, date, extra = {}) => log(t, { type: "sale", what, count, price, cat: "Fish", date, extra });
  const added = (t, what, count, price, cat, date) => log(t, { type: "added", what, count, price, date, extra: { cat } });
  const gear = (name, kind, every, last) => ({ name, kind, every, ...(last ? { last } : {}) });
  const test = (t, n, p) => log(t, { type: "test", date: day(n), extra: p });
  const out = [
    tank(BS, { group: "Fish", started: "2025-03-15", ...water("planted"), size: "40 gal", volume: 40, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Micro Pellets", livestock: [],
      equipmentList: [gear("Canister Filter", "canister", 30), gear("Heater", "heater", 90), gear("CO2 Cylinder", "co2", 60), gear("LED Light", "light", 0)] }),
    tank(BC, { group: "Invert", started: "2026-01-12", ...water("tropical"), size: "29 gal", volume: 29, volumeUnit: "gal", wcDays: 10, feedDays: 2, food: "Sinking Pellets", livestock: [],
      equipmentList: [gear("HOB Filter", "hob", 30), gear("Heater", "heater", 90, day(20))] }),
    tank(GT, { group: "Fish", started: "2024-08-01", ...water("livebearer"), size: "40 gal", volume: 40, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Flakes", livestock: [],
      equipmentList: [gear("HOB Filter", "hob", 30), gear("Heater", "heater", 90, day(30))] }),
    tank(BP, { group: "Fish", started: "2025-06-20", ...water("tropical"), size: "55 gal", volume: 55, volumeUnit: "gal", wcDays: 7, feedDays: 2, food: "Frozen Bloodworms", livestock: [],
      equipmentList: [gear("Canister Filter", "canister", 45), gear("Heater", "heater", 90), gear("LED Light", "light", 0)] }),
    tank(AX, { group: "Amphibian", started: "2025-11-02", ...water("axolotl"), size: "40 gal", volume: 40, volumeUnit: "gal", wcDays: 7, feedDays: 2, food: "Axolotl Pellets", livestock: [],
      equipmentList: [gear("Sponge Filter", "sponge", 30, day(12)), gear("Chiller Fan", "other", 60, day(12))] }),
    tank(CT, { group: "Fish", started: "2026-04-18", ...water("tropical"), size: "40 gal", volume: 40, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Sinking Wafers", livestock: [],
      equipmentList: [gear("Sponge Filters", "sponge", 30, day(9))] }),

    // Planted Community: a full, varied stock; nitrate crept up while water changes were missed in November, then came back down
    added(BS, "Harlequin Rasboras", 10, 40, "Fish", on("03-20")),
    added(BS, "Ember Tetras", 12, 30, "Fish", on("04-11")),
    added(BS, "Pygmy Corydoras", 8, 32, "Fish", on("06-06")),
    added(BS, "Otocinclus", 4, 16, "Fish", on("07-02")),
    added(BS, "Amano Shrimp", 6, 18, "Shrimp", on("08-22")),
    added(BS, "Nerite Snails", 3, 9, "Snails", on("10-03")),
    log(BS, { type: "loss", what: "Ember Tetras", count: 1, date: on("09-03") }),
    ...[62, 55, 27, 24, 20, 13, 6].map((n) => log(BS, { type: "wc", pct: n === 27 || n === 24 ? 50 : 30, date: day(n) })),
    ...[[63, 8], [56, 10], [49, 18], [42, 26], [35, 34], [28, 40], [21, 22], [14, 14], [7, 10], [5, 7], [2, 11]].map(([n, no3], i, a) =>
      test(BS, n, { p_temp: 78 + (i % 2), p_ph: 6.8, p_nh3: 0, p_no2: 0, p_no3: no3, p_gh: 6, p_kh: [5, 4, 3][i - (a.length - 3)] || 5 })),
    log(BS, { type: "filter", what: "Canister Filter", date: day(26), extra: { act: "Cleaned" } }),
    log(BS, { type: "filter", what: "Heater", date: day(70), extra: { act: "Checked" } }),
    log(BS, { type: "filter", what: "CO2 Cylinder", date: day(41), extra: { act: "Checked" } }),
    log(BS, { type: "trim", date: day(9) }),
    log(BS, { type: "feed", date: day(0) }),

    // Blue Crayfish
    added(BC, "Blue Crayfish", 1, 35, "Inverts", on("01-12")),
    added(BC, "White Cloud Minnows", 10, 20, "Fish", on("02-02")),
    log(BC, { type: "molt", what: "Blue Crayfish", date: day(11) }),
    log(BC, { type: "filter", what: "HOB Filter", date: day(30), extra: { act: "Cleaned" } }), // (due today, not overdue)
    log(BC, { type: "wc", pct: 30, date: day(4) }),
    log(BC, { type: "test", date: day(4), extra: { p_temp: 76, p_ph: 7.2, p_nh3: 0, p_no2: 0, p_no3: 10 } }),
    log(BC, { type: "feed", date: day(2) }), // (due today: a fuller widget)

    // Guppy Tank: its water change is due today (the widget's row), guppies sold to the local club
    added(GT, "Endler Guppies", 20, 40, "Fish", on("05-16")),
    added(GT, "Fancy Guppies", 8, 32, "Fish", on("05-16")),
    added(GT, "Bristlenose Pleco", 1, 12, "Fish", on("07-02")),
    log(GT, { type: "birth", what: "Endler Guppies", count: 25, date: on("10-10") }),
    log(GT, { type: "wc", pct: 50, date: day(8) }),
    log(GT, { type: "test", date: day(8), extra: { p_temp: 77, p_ph: 7.6, p_nh3: 0, p_no2: 0, p_no3: 15 } }),
    log(GT, { type: "filter", what: "HOB Filter", date: day(19), extra: { act: "Cleaned" } }),
    log(GT, { type: "feed", date: day(1) }),

    // Bichir Planted: equipment to look after
    added(BP, "Albino Senegal Bichir", 1, 25, "Fish", on("06-20")),
    added(BP, "Black Ghost Knife", 1, 30, "Fish", on("07-15")),
    added(BP, "Rainbow Shark", 1, 14, "Fish", on("08-01")),
    log(BP, { type: "wc", pct: 30, date: day(3) }),
    log(BP, { type: "test", date: day(3), extra: { p_temp: 79, p_ph: 7.0, p_nh3: 0, p_no2: 0, p_no3: 12 } }),
    log(BP, { type: "filter", what: "Canister Filter", date: day(38), extra: { act: "Cleaned" } }),
    log(BP, { type: "filter", what: "Heater", date: day(60), extra: { act: "Checked" } }),
    log(BP, { type: "feed", date: day(2) }), // (due today: a fuller widget)

    // Axolotl Tank: cool water
    added(AX, "Axolotl", 1, 45, "Amphibians", on("11-02")),
    log(AX, { type: "wc", pct: 30, date: day(2) }),
    log(AX, { type: "test", date: day(2), extra: { p_temp: 63, p_ph: 7.4, p_nh3: 0, p_no2: 0, p_no3: 8 } }),
    log(AX, { type: "feed", date: day(2) }), // (due today: a fuller widget)

    // Cory Tank: a treatment, day 4 of 10, dosed every day so far
    added(CT, "Albino Corydoras", 8, 32, "Fish", on("04-18")),
    added(CT, "Panda Corydoras", 6, 36, "Fish", on("05-02")),
    added(CT, "Kuhli Loaches", 5, 20, "Fish", on("09-12")),
    log(CT, { type: "note", note: "White spots on two panda corys", date: day(3) }),
    log(CT, { type: "treat", what: MED, date: day(3), extra: { days: 10, amount: 5, unit: "mL", dosed: true } }),
    ...[2, 1, 0].map((n) => log(CT, { type: "dose", what: MED, date: day(n), extra: { amount: 5, unit: "mL" } })),
    log(CT, { type: "wc", pct: 25, date: day(3) }),
    log(CT, { type: "feed", date: day(1) }),

    // money: mostly spending, a few guppy sales to the local club
    sale(GT, "Endler Guppies", 10, 25, on("09-19"), { platform: "Local Fish Club" }),
    sale(GT, "Endler Guppies", 10, 25, on("11-14"), { platform: "Local Fish Club" }),
    sale(GT, "Fancy Guppies", 6, 30, on("12-12"), { platform: "Facebook" }),
    buy(null, "Fish Flakes", 12, "Food", on("07-03")),
    buy(BS, "Aquarium Plants", 32, "Plants", on("07-19")),
    buy(null, "Test Kit", 35, "Supplies", on("08-14")),
    buy(BS, "CO2 Refill", 20, "Equipment", on("09-05")),
    buy(null, "Frozen Bloodworms", 14, "Food", on("09-24")),
    buy(BP, "Driftwood", 38, "Decor", on("10-09")),
    buy(AX, "Axolotl Pellets", 16, "Food", on("10-20")),
    buy(AX, "Chiller Fan", 24, "Equipment", on("11-19")),
    buy(null, "Fish Flakes", 12, "Food", on("11-28")),
    buy(CT, MED, 14, "Supplies", day(3)),
    buy(BS, "Aquarium Plants", 24, "Plants", on("12-06")),
    buy(null, "Water Conditioner", 11, "Supplies", on("12-10")),
  ];
  return out;
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png" };
function serve() {
  return new Promise((res) => {
    const srv = http.createServer((q, r) => {
      let p = decodeURIComponent(q.url.split("?")[0]); if (p === "/") p = "/index.html";
      if (p === "/build.json") { r.writeHead(200, { "content-type": "application/json" }); return r.end(JSON.stringify({ number: 1, commit: "0000000", date: "2026-12-20" })); }
      const file = p === "/card/appkit.js" || p === "/card/photosync.js" ? path.join(ROOT, "apps/shared", path.basename(p)) : p.startsWith("/card/") ? path.join(ROOT, "cards", path.basename(p)) : path.join(WWW, path.normalize(p));
      fs.readFile(file, (e, d) => { if (e) { r.writeHead(404); return r.end("no"); } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "text/plain" }); r.end(d); });
    });
    srv.listen(0, "127.0.0.1", () => res(srv));
  });
}

// ---------- the phone ----------
// Stephen's tank photos (store/photos) into the app's own photo store, as the 📷 button saves them: each tank's photo,
// and for one livestock row per tank a crop of it showing that animal
async function addPhotos(page, skip = []) {
  const DIR = path.join(ROOT, "store", "photos");
  const list = Object.entries(PHOTOS).filter(([tank]) => !skip.includes(tank)).map(([tank, p]) => ({ tank, rows: p.rows, src: "data:image/jpeg;base64," + fs.readFileSync(path.join(DIR, p.file)).toString("base64") }));
  const bad = await page.evaluate(async (list) => {
    const c = document.querySelector("fish-room-card"), P = window.ARC.photos, bad = [];
    const files = window.__files, key = Object.keys(files).find((k) => /(^|\/)tanks\.json$/.test(k));
    const tanks = JSON.parse(files[key]).map((it) => ({ name: it.summary, ...JSON.parse(it.description) }));
    const load = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
    const draw = (im, [x, y, w, h], side) => { const sw = im.naturalWidth * w, sh = im.naturalHeight * h, k = Math.min(1, side / Math.max(sw, sh));
      const cv = document.createElement("canvas"); cv.width = Math.round(sw * k); cv.height = Math.round(sh * k);
      cv.getContext("2d").drawImage(im, im.naturalWidth * x, im.naturalHeight * y, sw, sh, 0, 0, cv.width, cv.height); return cv.toDataURL("image/jpeg", 0.86); };
    for (const p of list) {
      const t = tanks.find((x) => x.name === p.tank); if (!t) { bad.push("no tank " + p.tank); continue; }
      const im = await load(p.src);
      await P.add(P.tankKey(t.id), draw(im, [0, 0, 1, 1], P.MAX_SIDE));
      for (const [name, box] of Object.entries(p.rows)) {
        const row = (t.livestock || []).find((x) => x.name === name); if (!row) { bad.push(`no row ${name} in ${p.tank}`); continue; }
        await P.add(P.rowKey(t.id, c._phRid(t, row)), draw(im, box, 640));
      }
    }
    P.rev = (P.rev || 0) + 1; if (c._render) c._render();
    return bad;
  }, list);
  if (bad.length) throw new Error("Photos: " + bad.join("; "));
}

// (view, dpr, init: a test's own phone size, scale and first script, e.g. test/kit-rig.js)
async function openApp(browser, url, { photos = true, noPhoto = [], view = VIEW, dpr = DPR, init = null, seed = true } = {}) {
  const ctx = await browser.newContext({ viewport: view, deviceScaleFactor: dpr, hasTouch: true, isMobile: true, timezoneId: TZ, colorScheme: "dark", locale: "en-US" });
  if (init) await ctx.addInitScript(init);
  // a pretend Capacitor shell, just enough for the app to start (no network, no Home Assistant)
  await ctx.addInitScript(() => {
    try { window.localStorage.setItem("fishroom/pref.moneyTile", "small"); window.localStorage.setItem("fishroom/pref.tipsSeen", "1"); } catch (e) {} // Main Page: Money On The Main Page = Small; Quick Tips already seen
    const files = {};
    window.__files = files; // (scripts/emulator/make-seed.js reads the lists from here)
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
  }, seed ? steps() : []);
  if (fails.length) throw new Error("Seeding failed:\n" + fails.join("\n"));
  if (photos && seed) await addPhotos(page, noPhoto);
  await page.waitForTimeout(600);
  const R = (sel) => page.locator("fish-room-card").locator(sel);
  return { ctx, page, R, wait: (ms) => page.waitForTimeout(ms) };
}

// a button dump of what's visible (DEBUG)
const dump = (page) => page.evaluate(() => { const c = document.querySelector("fish-room-card"); if (!c) return ""; const R = c.shadowRoot;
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
// (the app layout, Redesign B: tanks are on the Tanks tab; without it, the one-page layout's tiles)
const openTank = async (h, name) => {
  if (await h.page.locator("#nav_tanks").isVisible().catch(() => false)) { await h.page.click("#nav_tanks"); await h.wait(300); await h.R(".tc").filter({ hasText: name }).first().click(); }
  else await h.R(`[data-open]`).filter({ hasText: name }).first().click();
  await h.wait(500);
};
// a tank page's tab (Overview / Water / Livestock / Log), scrolled to the top; hero: keep the photo and name above it
async function tankTab(h, tab, { hero = true } = {}) {
  await h.R(`#tt-${tab}`).click(); await h.wait(300);
  await h.page.evaluate((hero) => {
    const R = document.querySelector("fish-room-card").shadowRoot;
    if (!hero) R.querySelectorAll("#ov .phhero, #ov .tph").forEach((e) => { e.style.display = "none"; });
    document.getElementById("toast").classList.add("hidden");
    const ov = R.getElementById("ov"); if (ov) ov.scrollTop = 0; document.scrollingElement.scrollTop = 0;
  }, hero);
  await h.wait(250);
}

// marks the leaf element whose text is `text` (case ignored) so it can be scrolled to; returns its selector
async function mark(h, text, name = "shot") {
  const ok = await h.page.evaluate(([text, name]) => {
    const R = document.querySelector("fish-room-card").shadowRoot, want = text.toLowerCase();
    const clean = (e) => e.textContent.replace(/ⓘ/g, "").trim().toLowerCase(); // (a heading's ⓘ button is not part of its name)
    const el = [...R.querySelectorAll("*")].find((e) => e.offsetParent !== null && clean(e) === want && ![...e.children].some((c) => clean(c) === want));
    if (el) el.setAttribute("data-" + name, "1");
    return !!el;
  }, [text, name]);
  if (!ok) throw new Error("not found: " + text);
  return `[data-${name}]`;
}

// nudges the open popup's scroll (up to 200 px either way, smallest first) so no row, button or text line is cut in half
// at the top or bottom edge of the screen: both edges then fall on gaps between rows
async function cleanEdges(h) {
  const res = await h.page.evaluate(() => {
    const R = document.querySelector("fish-room-card").shadowRoot;
    // the popup's own scroll box, else the page (the card's popups scroll with the page in the app)
    const box = [...R.querySelectorAll("*")].find((e) => e.getClientRects().length && e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)) || document.scrollingElement;
    const scope = R.querySelector("#ov .modal") || R; // with a popup open only its rows count (the page behind is dimmed)
    const atoms = [...scope.querySelectorAll("*")].filter((e) => e.offsetParent !== null && (/^(BUTTON|INPUT|SELECT|TEXTAREA|SVG|CANVAS|IMG|SUMMARY)$/i.test(e.tagName) || [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())));
    const cut = () => {
      const br = box === document.scrollingElement ? { top: 0, bottom: window.innerHeight } : box.getBoundingClientRect();
      const top = Math.max(br.top, 0), bot = Math.min(br.bottom, window.innerHeight);
      return atoms.some((e) => { const r = e.getBoundingClientRect(); if (!r.height) return false;
        return (box.scrollTop > 0 && r.top < top - 1 && r.bottom > top + 1) || (r.top < bot - 1 && r.bottom > bot + 1); });
    };
    // what the shot is about stays fully on screen: the heading it was scrolled to (data-shot) and the popup's title if shown
    const inView = (e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; };
    const keep = [...R.querySelectorAll("[data-shot], #mtitle")].filter(inView);
    const start = box.scrollTop;
    for (let d = 0; d <= 200; d += 2) for (const s of d ? [d, -d] : [0]) {
      if (start + s < 0) continue;
      box.scrollTop = start + s;
      if (Math.abs(box.scrollTop - (start + s)) > 1) continue; // past the end
      if (keep.every(inView) && !cut()) return `${box.id || box.className} moved ${box.scrollTop - start}`;
    }
    box.scrollTop = start;
    return `${box.id || box.className}: no clean spot`;
  });
  if (DEBUG) console.log("cleanEdges:", res);
  await h.wait(200);
}

// a side-scrolling row (filter chips, quick buttons) ends on its last whole chip: the ones cut at the edge are hidden
async function trimRows(h) {
  await h.page.evaluate(() => { const c = document.querySelector("fish-room-card"); if (!c) return;
    const all = [...c.shadowRoot.querySelectorAll("*"), ...document.body.querySelectorAll("*")];
    for (const e of all) { if (!e.getClientRects().length || e.scrollWidth <= e.clientWidth + 2 || !/auto|scroll/.test(getComputedStyle(e).overflowX)) continue;
      e.scrollLeft = 0; const r = e.getBoundingClientRect();
      [...e.children].forEach((k) => { if (k.getBoundingClientRect().right > Math.min(r.right, window.innerWidth) + 1) k.style.visibility = "hidden"; }); } });
  await h.wait(100);
}

// hides the block holding the visible text `text` (its ancestor just under `stop`) and every block after it
async function hideFrom(h, text, stop) {
  await h.page.evaluate(([text, stop]) => { const R = document.querySelector("fish-room-card").shadowRoot, want = text.toLowerCase();
    const el = [...R.querySelectorAll("*")].find((e) => e.offsetParent !== null && e.textContent.trim().toLowerCase() === want && ![...e.children].some((c) => c.textContent.trim().toLowerCase() === want));
    if (!el) throw new Error("not found: " + text);
    let x = el; while (x.parentElement && !x.parentElement.matches(stop)) x = x.parentElement;
    for (let n = x; n; n = n.nextElementSibling) n.style.display = "none"; }, [text, stop]);
  await h.wait(150);
}

// ---------- the shots ----------
// a touch marker (like Android's "Show Taps"), so the shot shows which button was tapped
async function touchMark(h, sel) {
  await h.page.evaluate((sel) => {
    const R = document.querySelector("fish-room-card").shadowRoot, b = R.querySelector(sel); if (!b) throw new Error("not found: " + sel);
    const r = b.getBoundingClientRect(), d = document.createElement("div");
    d.style.cssText = `position:fixed;left:${r.left + r.width / 2 - 26}px;top:${r.top + r.height / 2 - 26}px;width:52px;height:52px;border-radius:50%;` +
      "background:rgba(255,255,255,.28);box-shadow:0 0 0 3px rgba(255,255,255,.55),0 0 18px rgba(111,211,197,.6);pointer-events:none;z-index:99999";
    document.body.appendChild(d);
    b.style.boxShadow = "0 0 0 3px #6fd3c5"; b.style.background = "rgba(111,211,197,.22)";
  }, sel);
}
// hides everything in the open popup after the element `sel` (so a shot ends on what it's about, not a cut section)
async function hideAfter(h, sel) {
  await h.page.evaluate((sel) => {
    const R = document.querySelector("fish-room-card").shadowRoot; let el = R.querySelector(sel); if (!el) throw new Error("not found: " + sel);
    const modal = R.querySelector("#ov .modal") || R;
    while (el && el !== modal) { let n = el.nextElementSibling; while (n) { n.style.display = "none"; n = n.nextElementSibling; } el = el.parentElement; }
  }, sel);
  await h.wait(150);
}
// shows only part of the open tank: its header and photo (head), then the section whose heading has the text `sect`
// (up to the next heading), less what matches `drop` inside it. The rest is hidden for the shot, so one idea fills the
// screen and nothing is cut at the bottom (the app's own sections, as they are, just fewer of them).
async function only(h, { head = true, quick = false, sect, drop = "" }) {
  await h.page.evaluate(({ head, quick, sect, drop }) => {
    const R = document.querySelector("fish-room-card").shadowRoot, m = R.querySelector("#ov .modal");
    const kids = [...m.children], want = sect.toLowerCase();
    const isSect = (e) => e.classList.contains("sect");
    const at = kids.findIndex((e) => isSect(e) && (e.textContent.toLowerCase().includes(want) || (want === "livestock" && e.querySelector("#lsinfo"))));
    if (at < 0) throw new Error("no section " + sect);
    let end = kids.findIndex((e, i) => i > at && isSect(e)); if (end < 0) end = kids.length;
    kids.forEach((e, i) => {
      const top = head && (e.classList.contains("mhead") || e.classList.contains("msub") || e.classList.contains("phrow") || (quick && e.classList.contains("quick")));
      const inSect = i >= at && i < end && !(drop && i > at && e.matches(drop));
      if (!top && !inSect) e.style.display = "none";
    });
    // the photo row keeps the photo only (its Add Photo / Share buttons are for another shot)
    m.querySelectorAll(".phrow .phbtn").forEach((b) => { if (head) b.style.display = "none"; });
    m.scrollTop = 0; (m.closest("#ov") || m).scrollTop = 0; document.scrollingElement.scrollTop = 0;
  }, { head, quick, sect, drop });
  await h.wait(250);
}
async function shotHero(h) {
  await openTank(h, BS);
  await h.page.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot;
    const el = [...R.querySelectorAll("#ov *")].find((e) => e.offsetParent !== null && e.textContent.trim() === "Equipment" && !e.children.length);
    let x = el; while (x && x.parentElement && !x.parentElement.id?.startsWith("tp-")) x = x.parentElement;
    for (let n = x; n; n = n.nextElementSibling) n.style.display = "none"; });
  h.noClean = true; await h.wait(200);
}
async function shotShare(h) { await openTank(h, BS); await h.R("#sharebtn").first().click(); await h.wait(1500); await hideAfter(h, ".shthemes"); }
async function shotQuick(h) { // its WC is due today: the tapped button and the "Logged" toast, over the tank's status
  await openTank(h, GT); await h.R("[data-wc=\"50\"]").click(); await h.wait(700);
  await touchMark(h, "[data-wc=\"50\"]"); h.noClean = true;
}
async function shotGraph(h) { // the warning, the 💡 insight and a big nitrate graph: the readings list is left out
  await openTank(h, BS);
  await tankTab(h, "water", { hero: false });
  await h.R("[data-wp=no3]").first().click(); await h.wait(400);
  await tankTab(h, "water", { hero: false });
  await h.page.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot; const g = R.querySelector("#tp-water details.graph"); for (let n = g && g.nextElementSibling; n; n = n.nextElementSibling) n.style.display = "none"; });
  await h.wait(200);
}
async function shotLivestock(h) { await openTank(h, BS); await tankTab(h, "livestock"); }
// the first fish's care card under the tank's stock, its rows linked to the species guide (the Yes on each match, as a
// person taps it); the Species Tips box is left out (it's about this tank's mix, not the species)
async function shotSpecies(h) {
  await openTank(h, BS); await tankTab(h, "livestock");
  await h.R("#spreview").click(); await h.wait(500);
  for (let i = 0; i < 10; i++) { const y = h.R("button").filter({ hasText: /^✓ Yes$/ }).first(); if (!(await y.count())) break; await y.click(); await h.wait(350); }
  await h.R("[data-spinfo]").first().click(); await h.wait(500);
  await tankTab(h, "livestock", { hero: false });
  await h.page.evaluate(() => {
    const R = document.querySelector("fish-room-card").shadowRoot, p = R.querySelector("#tp-livestock");
    [...p.querySelectorAll(".lsrow")].slice(1).forEach((e) => { e.style.display = "none"; }); // the first row, then its card
    p.querySelectorAll(".sptips, .sect").forEach((e) => { e.style.display = "none"; });
  });
  await h.wait(200);
}
// Calculators opened from a tank (its volume filled in), on Water: a 30% change with nitrate at 40 ppm
async function shotCalc(h) {
  await openTank(h, BP);
  if (await h.R("#tpmenu").count()) { await h.R("#tpmenu").click(); await h.wait(300); }
  await h.R("[data-calc='']").first().click(); await h.wait(600);
  await h.R("input[placeholder='e.g. 30']").fill("30"); await h.wait(500);
  await h.page.evaluate(() => { // ends on the answer (Remove / Refill / Left In The Tank and its Dose link)
    const R = document.querySelector("fish-room-card").shadowRoot, l = [...R.querySelectorAll("#ov .modal *")].find((e) => /^Two Changes In A Row$/.test(e.textContent.trim()));
    if (!l) throw new Error("no Two Changes In A Row");
    let e = l; while (e.parentElement && !e.parentElement.classList.contains("modal") && e.parentElement.children.length === 1) e = e.parentElement;
    for (let n = e; n; n = n.nextElementSibling) n.style.display = "none";
  });
  await h.wait(200);
}
async function shotEquipment(h) { await openTank(h, BP); await tankTab(h, "overview"); }
async function shotMoney(h) { if (await h.page.locator("#nav_money").isVisible().catch(() => false)) await h.page.click("#nav_money"); else await h.R("#moneyopen").click(); await h.wait(500); }
// Tanks: photo cards, then compact rows for the tanks with no photo yet
async function shotTanks(h) {
  await h.page.click("#nav_tanks"); await h.wait(500);
  await h.page.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot, foot = innerHeight - 64; // the bottom nav
    R.querySelectorAll(".trw").forEach((e) => { if (e.getBoundingClientRect().bottom > foot) e.style.display = "none"; });
    for (let x = R.querySelector(".trows"); x && x.id !== "root"; x = x.parentElement) for (let n = x.nextElementSibling; n; n = n.nextElementSibling) if (n.getBoundingClientRect().top < innerHeight && !n.matches(".xfab, #appfab") && !n.querySelector(".xfab, #appfab")) n.style.visibility = "hidden"; });
  h.noClean = true;
}
// Today: what's due, the same job across several tanks in one group (opened)
async function shotToday(h) {
  await h.page.click("#nav_today"); await h.wait(400);
  await h.page.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot;
    const el = [...R.querySelectorAll("*")].find((e) => e.offsetParent !== null && e.textContent.trim() === "Upcoming" && !e.children.length);
    if (el) { el.setAttribute("data-upc", "1"); let x = el; while (x.nextElementSibling === null && x.parentElement) x = x.parentElement; } });
  const up = h.R("[data-upc]"); if (await up.count()) await h.page.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot, el = R.querySelector("[data-upc]");
    for (let n = el; n; n = n.nextElementSibling) n.style.display = "none"; });
  h.noClean = true; await h.wait(150);
}
// the + Log sheet in Several Tanks mode, three tanks picked, on Water Change
async function shotLogSeveral(h) {
  await h.page.click("#nav_tanks"); await h.wait(400);
  await h.R("#appfab").click(); await h.wait(300); await h.R("#logmulti").click(); await h.wait(200);
  for (const c of (await h.R("[data-logsel]").all()).slice(1, 3)) { await c.click(); await h.wait(120); }
  h.noClean = true;
}
// Will It Fit? from a tank: a fish picked, what it would meet there
async function shotFit(h) {
  await openTank(h, BS); await tankTab(h, "livestock");
  await h.R("#spreview").click(); await h.wait(500); // the tank's stock linked to the species guide first (each Yes)
  for (let i = 0; i < 10; i++) { const y = h.R("button").filter({ hasText: /^✓ Yes$/ }).first(); if (!(await y.count())) break; await y.click(); await h.wait(350); }
  await tankTab(h, "livestock");
  await h.R("#fitbtn").click(); await h.wait(400);
  await h.R("#fitq").fill(process.env.FIT_Q || "Neon Tetra"); await h.wait(300);
  await h.R("[data-fitsp]").first().click(); await h.wait(500);
  await hideFrom(h, "Shared Water With Tankmates", "#fitout");
  await h.page.evaluate(() => { const ov = document.querySelector("fish-room-card").shadowRoot.getElementById("ov"); if (ov) ov.scrollTop = 0; });
  h.noClean = true;
}

// the Species & Plant Guide (Update 2) on a fish from the tank's stock: its Compare / Use These Settings buttons and its
// Good and Bad Tankmates (the care card above them is left out for the shot, so the tankmates fill the screen)
async function shotGuide(h) {
  await openTank(h, BS); await tankTab(h, "livestock");
  await h.R("#spreview").click(); await h.wait(500); // the tank's stock linked to the species guide first (each Yes)
  for (let i = 0; i < 10; i++) { const y = h.R("button").filter({ hasText: /^✓ Yes$/ }).first(); if (!(await y.count())) break; await y.click(); await h.wait(350); }
  await h.page.evaluate((id) => { const c = document.querySelector("fish-room-card"); window.ARC.GUIDE.open(c, "sp:" + id); }, process.env.GUIDE_SP || "harlequin-rasbora");
  await h.wait(600);
  await h.page.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot, b = R.querySelector(".sgdbody"); if (!b) throw new Error("the guide page didn't open");
    const acts = b.querySelector(".sgdacts"); if (!acts) throw new Error("no Compare / Use These Settings on the species page");
    for (let n = acts.previousElementSibling; n; n = n.previousElementSibling) if (!n.classList.contains("sgdhere")) n.style.display = "none";
    // three good and two bad, then nothing (so no row is cut at the bottom)
    const lists = [...b.querySelectorAll(".sgdlist")]; if (lists.length < 2) throw new Error("no Good / Bad Tankmates lists");
    [[lists[0], 3], [lists[1], 2]].forEach(([l, n]) => [...l.children].slice(n).forEach((e) => { e.style.display = "none"; }));
    b.querySelectorAll(".sgdnote").forEach((e) => { e.style.display = "none"; });
    document.getElementById("toast").classList.add("hidden");
    const ov = R.getElementById("ov"); if (ov) ov.scrollTop = 0; });
  await h.wait(200);
}

// the home screen widget, drawn from the app's own widget rows (card.widgetRows(), what widget.json holds) with the
// widget's colours, sizes and icons (res/layout/widget_*.xml, res/drawable/ic_w_*.xml); the first row shown ticked off
const DRAW = path.join(__dirname, "../app/android/app/src/main/res/drawable");
const vec = (name, size) => { const x = fs.readFileSync(path.join(DRAW, name + ".xml"), "utf8");
  const paths = [...x.matchAll(/<path([^>]*)\/>/g)].map(([, a]) => { const g = (k) => (new RegExp(`android:${k}="([^"]*)"`).exec(a) || [])[1];
    return `<path d="${g("pathData")}" fill="${g("fillColor") || "none"}"${g("strokeColor") ? ` stroke="${g("strokeColor")}" stroke-width="${g("strokeWidth") || 1}" stroke-linecap="round" stroke-linejoin="round"` : ""}${g("fillType") === "evenOdd" ? ' fill-rule="evenodd"' : ""}/>`; }).join("");
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}">${paths}</svg>`; };
async function shotWidget(h) {
  const w = await h.page.evaluate(() => { const c = document.querySelector("fish-room-card"); const named = (c.dueSchedule(2)[1] || {}).named || [];
    const n = (s) => { const i = s.indexOf(": "); if (i < 0) return 1; let t = s.slice(i + 2), x = 0; const m = / \+(\d+)$/.exec(t); if (m) { x = +m[1]; t = t.slice(0, m.index); } return t.split(", ").length + x; };
    return { rows: c.widgetRows(), tomorrow: named.reduce((a, s) => a + n(s), 0) }; });
  const rows = w.rows.slice(0, 4), done = 1, KIND = { wc: "ic_w_wc", feed: "ic_w_feed", gear: "ic_w_gear", dose: "ic_w_dose", test: "ic_w_test" };
  const date = new Date(NOW).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  const left = w.rows.length - done;
  const row = (r, i) => { const ok = i < done, open = !!r.open, late = r.late > 0 && !ok;
    return `<div class="row${i === rows.length - 1 ? " last" : ""}"><div class="ic">${vec(KIND[r.kind] || "ic_w_task", 20)}</div>
      <div class="tx"><div class="t${ok ? " dim" : ""}">${r.title}</div><div class="s">${ok ? '<span class="g">Logged · Tap To Undo</span>' : `${r.sub}${late ? ` <span class="${r.late >= 7 ? "red" : "amb"}">· ${r.late}d Overdue</span>` : ""}`}</div></div>
      ${open ? '<div class="go">›</div>' : `<div class="ck${ok ? " on" : ""}">${ok ? "✓" : ""}</div>`}</div>`; };
  const apps = ["#e8eef0", "#5fa8a0", "#f2b14c", "#93aeb5"].map((c) => `<div class="app" style="background:${c}"></div>`).join("");
  await h.page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
    html,body{margin:0;height:100%;overflow:hidden;font-family:"Roboto","Inter",sans-serif;color:#fff}
    body{background:radial-gradient(120% 70% at 20% 10%,#2f6f7a 0%,transparent 60%),radial-gradient(90% 60% at 90% 80%,#1f4e63 0%,transparent 65%),linear-gradient(170deg,#163a47,#0a1a22 70%)}
    .clock{text-align:center;margin-top:46px;font-size:74px;font-weight:300;letter-spacing:-1px}.day{text-align:center;font-size:16px;color:#d5e6ea;margin-top:2px}
    .w{margin:34px 14px 0;background:rgba(15,30,38,.92);border-radius:24px;padding:14px 14px 12px 16px;box-shadow:0 10px 30px rgba(0,0,0,.35)}
    .hd{display:flex;align-items:center}.hd .a{flex:1}.ti{font-size:20px;font-weight:700}.cn{font-size:13px;color:#93aeb5;margin-top:2px}.cn b{color:#6fd3c5;font-weight:400}
    .mk{width:44px;height:44px;border-radius:50%;background:linear-gradient(135deg,#5fe0d0,#127a84);display:flex;align-items:center;justify-content:center}
    .list{margin-top:8px}.row{display:flex;align-items:center;padding:6px 0;border-bottom:1px solid rgba(147,174,181,.16)}.row.last{border-bottom:0}
    .ic{width:34px;height:34px;border-radius:50%;background:#1e3d47;display:flex;align-items:center;justify-content:center;flex:none}
    .tx{flex:1;margin:0 10px 0 12px;min-width:0}.t{font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.t.dim{color:#7f9aa1}
    .s{font-size:12.5px;color:#93aeb5;margin-top:1px;white-space:nowrap}.g{color:#5fd39b}.amb{color:#f2b14c;font-size:12px}.red{color:#ff8a7a;font-size:12px}
    .ck{width:24px;height:24px;border-radius:50%;border:2px solid #5fa8a0;flex:none;display:flex;align-items:center;justify-content:center;font-size:15px}.ck.on{background:#3dbe85;border-color:#3dbe85}
    .go{width:28px;text-align:center;color:#6fd3c5;font-size:22px;flex:none}.ft{font-size:12px;color:#93aeb5;margin-top:6px}
    .dock{position:absolute;left:0;right:0;bottom:26px;display:flex;justify-content:center;gap:26px}.app{width:54px;height:54px;border-radius:50%;opacity:.85}
    </style></head><body><div class="clock">10:00</div><div class="day">${new Date(NOW).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</div>
    <div class="w"><div class="hd"><div class="a"><div class="ti">Today</div><div class="cn">${date} · <b>${left} Due · ${done} Done</b></div></div><div class="mk">${vec("ic_w_mark_white", 28)}</div></div>
    <div class="list">${rows.map(row).join("")}</div>${w.tomorrow ? `<div class="ft">Tomorrow · ${w.tomorrow} Due</div>` : ""}</div>
    <div class="dock">${apps}</div></body></html>`);
  h.noClean = true;
  await h.wait(300);
}

// ---------- frame: caption on top, the screen inside a drawn phone ----------
const ICONS = `<svg viewBox="0 0 92 24" width="92" height="24" fill="#e8eef0" aria-hidden="true">
  <path d="M2 20h3v-4H2zM7 20h3v-8H7zM12 20h3V8h-3zM17 20h3V4h-3z"/>
  <path d="M40 20.5l-4.2-4.6a6.2 6.2 0 0 1 8.4 0zM33.3 13.4a9.8 9.8 0 0 1 13.4 0l2.2-2.4a13 13 0 0 0-17.8 0zM29 9a16 16 0 0 1 22 0l2.2-2.4a19.2 19.2 0 0 0-26.4 0z"/>
  <rect x="61" y="6" width="25" height="13" rx="3.5" fill="none" stroke="#e8eef0" stroke-width="2"/><rect x="64" y="9" width="17" height="7" rx="1.5"/><rect x="87.5" y="10" width="2.5" height="5" rx="1"/></svg>`;
function frameHtml(caption, img) {
  const sw = PHONE.width - 2 * PHONE.bezel, sh = PHONE.height - 2 * PHONE.bezel, st = Math.round(STATUS * SCALE), nv = Math.round(NAV * SCALE);
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;width:${FRAME.width}px;height:${FRAME.height}px;overflow:hidden;background:radial-gradient(ellipse at 50% 0%,#17405a 0%,#0d1f2b 55%,#09161f 100%);font-family:"Inter","Roboto","Segoe UI",system-ui,sans-serif}
  .cap{position:absolute;left:60px;right:60px;top:0;height:${FRAME.capHeight}px;display:flex;align-items:center;justify-content:center;text-align:center;
    text-wrap:balance;font-weight:800;font-size:74px;line-height:1.1;color:#eaf6f7;letter-spacing:-0.5px}
  .phone{position:absolute;top:${PHONE.top}px;left:${(FRAME.width - PHONE.width) / 2}px;width:${PHONE.width}px;height:${PHONE.height}px;box-sizing:border-box;
    border-radius:${PHONE.radius}px;background:linear-gradient(160deg,#2a2f33 0%,#0b0c0d 18%,#050505 80%,#22272b 100%);padding:${PHONE.bezel}px;
    box-shadow:0 0 0 2px #3a4248,inset 0 0 0 2px #15191c,0 40px 90px rgba(0,0,0,.6),0 10px 30px rgba(0,0,0,.4)}
  .btn{position:absolute;right:-5px;width:5px;border-radius:0 3px 3px 0;background:#2b3135}
  .screen{position:relative;width:${sw}px;height:${sh}px;border-radius:${PHONE.radius - PHONE.bezel}px;overflow:hidden;background:var(--top,#0b1a1f);display:flex;flex-direction:column}
  .status{height:${st}px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 46px 0 58px;color:#e8eef0;font-size:27px;font-weight:600;background:var(--top,#0b1a1f)}
  .hole{position:absolute;top:${Math.round(st / 2 - 13)}px;left:50%;width:26px;height:26px;margin-left:-13px;border-radius:50%;background:#000;box-shadow:inset 0 0 0 3px #111,inset 4px -3px 6px #1d2a33}
  .shot{flex:1;min-height:0;overflow:hidden}
  .shot img{display:block;width:100%}
  .nav{height:${nv}px;flex:none;display:flex;align-items:center;justify-content:center;background:var(--bot,#0b1a1f)}
  .pill{width:210px;height:9px;border-radius:5px;background:rgba(232,238,240,.82)}
  </style></head><body><div class="cap">${caption}</div>
  <div class="phone"><div class="btn" style="top:300px;height:110px"></div><div class="btn" style="top:450px;height:170px"></div>
    <div class="screen" id="scr"><div class="status"><span>10:00</span>${ICONS}</div><div class="hole"></div>
      <div class="shot"><img id="img" src="data:image/png;base64,${img.toString("base64")}"></div><div class="nav"><div class="pill"></div></div></div></div>
  <script>
  // the status and gesture bars take the colour of the screen's top and bottom edge, as Android draws them
  window.ready = new Promise((res) => { const im = document.getElementById("img"); const go = () => {
    const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext("2d"); x.drawImage(im, 0, 0);
    const px = (y) => { const d = x.getImageData(4, y, 1, 1).data; return "rgb(" + d[0] + "," + d[1] + "," + d[2] + ")"; };
    const s = document.getElementById("scr").style; s.setProperty("--top", px(2)); s.setProperty("--bot", px(c.height - 3)); res(); };
    im.complete ? go() : im.onload = go; });
  </script></body></html>`;
}

// A shot taken on a real Android emulator (scripts/emulator/device_check.py, CI artifact "emulator-shots") replaces the
// browser-made one when DEVICE_SHOTS names a folder holding raw/<file>: a 1080 px wide screen grab with no status bar,
// laid out 412 x 817 dp like VIEW, framed the same way. Today that's the home screen widget (3-widget.png, slot 3).
const DEVICE = process.env.DEVICE_SHOTS ? path.resolve(process.env.DEVICE_SHOTS) : "";
const deviceRaw = (s) => { if (!DEVICE) return null; const f = path.join(DEVICE, "raw", s.file); return fs.existsSync(f) ? fs.readFileSync(f) : null; };

async function main() {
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
      let raw = deviceRaw(s), from = "the emulator";
      if (!raw) {
        from = "the browser";
        const h = await openApp(browser, url, { noPhoto: s.noPhoto || [] });
        await s.run(h);
        await h.wait(300);
        if (!h.noClean) await cleanEdges(h);
        if (!s.device) await trimRows(h);
        raw = await h.page.screenshot();
        if (DEBUG) { fs.writeFileSync(path.join(DBG, s.file), raw); fs.writeFileSync(path.join(DBG, s.file + ".txt"), await dump(h.page)); }
        await h.ctx.close();
      }
      await fpage.setContent(frameHtml(s.caption, raw));
      await fpage.evaluate(() => window.ready);
      await fpage.waitForTimeout(100);
      await fpage.screenshot({ path: path.join(OUT, s.file) });
      console.log("wrote store/screenshots/" + s.file + "  (" + s.caption + ", from " + from + ")");
    }
  } finally { await browser.close(); srv.close(); }
}

module.exports = { steps, openApp, serve, frameHtml, SHOTS, PHOTOS, NOW, TZ, VIEW, FRAME, PHONE };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
