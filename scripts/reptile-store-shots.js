// Makes the Reptile app's Google Play phone screenshots in store/reptile/screenshots/ (1080x1920 PNG) from the real app
// UI (apps/reptile/www, opened straight from disk), each inside a drawn phone under a Title Case caption, the same
// layout as Siphon's scripts/store-shots.js in Corkbark's forest-green colors.
// Run: node scripts/reptile-store-shots.js          (all shots)
//      node scripts/reptile-store-shots.js 2 4      (just shots 2 and 4)
// The clock is fixed to Sun Dec 20 2026 10:00 and made-up animals, a few months of log, freezer, money, gear and
// supplies are written through the app's own ReptileLogic (window.__reptile.db), then the page reloads. No real names
// or photos: animals without a photo show the app's own placeholder. Needs Playwright with Chromium.
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs");

const ROOT = path.join(__dirname, "..");
const APP = "file://" + path.join(ROOT, "apps", "reptile", "www", "index.html");
const OUT = path.join(ROOT, "store", "reptile", "screenshots");
const NOW = "2026-12-20T10:00:00";
const PHONE = { top: 290, width: 770, height: 1590, bezel: 16, radius: 100 };
const STATUS = 30, NAV = 22;
const SCALE = (PHONE.width - 2 * PHONE.bezel) / 412;
const VIEW = { width: 412, height: Math.floor((PHONE.height - 2 * PHONE.bezel) / SCALE) - STATUS - NAV }, DPR = 2.5;
const FRAME = { width: 1080, height: 1920, capHeight: 280 };

const SHOTS = [
  { file: "1-animals.png", caption: "Every Snake, Gecko And Lizard At A Glance", run: async (h) => { await h.page.evaluate(() => { document.querySelector(".fab").style.display = "none"; }); } }, // (the Log button would sit over a card)
  { file: "2-animal.png", caption: "Feedings, Sheds And Weights In One Place", run: async (h) => { await h.tap('[data-act="animal"][data-id="noodle"]'); await h.showTop(".apage main > .status + .muted"); await h.page.evaluate(() => { document.querySelector(".apage main > .status").style.visibility = "hidden"; }); } },
  { file: "3-today.png", caption: "Everything Due Today, In One List", run: async (h) => { await h.tap('[data-act="tab"][data-t="today"]'); } },
  { file: "4-log.png", caption: "Log A Feeding In A Couple Of Taps", keepCut: true, run: async (h) => { await h.tap(".fab"); await h.blur(); } },
  { file: "5-freezer.png", caption: "Know How Many Feeders Are Left", run: async (h) => { await h.tap('[data-act="tab"][data-t="more"]'); await h.tap('[data-act="more:freezer"]'); } },
  { file: "6-money.png", caption: "Track What You Spend And Sell", run: async (h) => { await h.tap('[data-act="tab"][data-t="money"]'); } },
  { file: "7-supplies.png", caption: "Know When Supplies Run Low", run: async (h) => { await h.tap('[data-act="tab"][data-t="more"]'); await h.tap('[data-act="more:supplies"]'); } },
];

// ---------- made-up collection (runs in the page; dates relative to the fixed clock) ----------
function seed() {
  const L = window.ReptileLogic, db = window.__reptile.db, NOWMS = Date.now();
  let t = NOWMS - 400 * 864e5;
  const d = (n) => { const x = new Date(NOWMS - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
  const add = (name, ch) => db.apply(L.update(db.forLogic(), { animal: name, add: true, changes: ch }, ++t));
  const lg = (x, ago) => {
    const p = L.log(db.forLogic(), { source: "app", ...x, date: d(ago) }, NOWMS - ago * 864e5 + (++t % 1000));
    if (!p.result.ok) throw new Error("seed: " + JSON.stringify(x) + " " + p.result.error);
    p.adds.forEach((a) => { const e = JSON.parse(a.description); e.id = "app-" + (++t); a.description = JSON.stringify(e); });
    db.apply(p);
  };
  db.settings.pro = true; // six animals: past the free five
  for (const [id, name, low] of [["small_rats", "Small Rats", 6], ["weaned_rats", "Weaned Rats", 4], ["adult_mice", "Adult Mice", 4], ["fuzzy_mice", "Fuzzy Mice", 5]])
    db.lists.freezer.push({ uid: "f" + id, summary: name, status: "needs_action", description: JSON.stringify({ id, name, low }) });
  add("Noodle", { species: "Ball Python", morph: "Pastel Clown", sex: "Female", feedDays: 7, prey: "Small Rat", freezerItem: "small_rats", care: { water: 3 }, enclosure: "PVC 4x2x2", acquired: d(380),
    gear: [{ name: "Heat Mat Thermostat", every: 365, last: d(300) }] });
  add("Kaa", { species: "Carpet Python", morph: "Jungle", sex: "Male", feedDays: 14, prey: "Weaned Rat", freezerItem: "weaned_rats", acquired: d(300) });
  add("Pickle", { species: "Leopard Gecko", morph: "Tangerine", sex: "Female", feedDays: 3, prey: "Dubia Roaches", care: { dust: 2 }, acquired: d(200) });
  add("Ziggy", { species: "Veiled Chameleon", sex: "Male", feedDays: 2, prey: "Crickets", care: { mist: 1 }, acquired: d(150),
    gear: [{ name: "UVB Tube", every: 180, last: d(180) }] });
  add("Mango", { species: "Crested Gecko", morph: "Harlequin", sex: "Unknown", feedDays: 3, prey: "Fruit Diet", acquired: d(100) });
  add("Biscuit", { species: "Corn Snake", morph: "Amelanistic", sex: "Male", feedDays: 10, prey: "Fuzzy Mouse", freezerItem: "fuzzy_mice", acquired: d(24), qSince: d(24), qDays: 60 });

  lg({ type: "freezer", item: "small_rats", kind: "buy", qty: 25, price: 52 }, 60);
  lg({ type: "freezer", item: "weaned_rats", kind: "buy", qty: 10, price: 18 }, 40);
  lg({ type: "freezer", item: "adult_mice", kind: "count", qty: 3 }, 20);
  lg({ type: "freezer", item: "fuzzy_mice", kind: "buy", qty: 20, price: 16 }, 24);
  for (let i = 54; i >= 5; i -= 7) { lg({ type: "feed", animal: "Noodle", prey: "Small Rat", freezer_item: "small_rats" }, i); lg({ type: "freezer", item: "small_rats", kind: "pull", qty: 1, animal: "Noodle" }, i); }
  [420, 432, 445, 451, 462].forEach((g, i) => lg({ type: "weight", animal: "Noodle", grams: g }, 117 - i * 28));
  lg({ type: "care", animal: "Noodle", what: "Water Changed", extra: { care: "water" } }, 1);
  [70, 38, 6].forEach((n) => lg({ type: "shed", animal: "Noodle", quality: "clean" }, n));
  lg({ type: "feed", animal: "Kaa", prey: "Weaned Rat", freezer_item: "weaned_rats" }, 30); lg({ type: "freezer", item: "weaned_rats", kind: "pull", qty: 1, animal: "Kaa" }, 30);
  lg({ type: "refuse", animal: "Kaa" }, 16); lg({ type: "blue", animal: "Kaa" }, 3);
  [1240, 1265, 1290].forEach((g, i) => lg({ type: "weight", animal: "Kaa", grams: g }, 90 - i * 30));
  lg({ type: "feed", animal: "Pickle", prey: "Dubia Roaches", from_shop: true }, 3); lg({ type: "care", animal: "Pickle", what: "Dusted", extra: { care: "dust" } }, 2);
  [52, 55, 58].forEach((g, i) => lg({ type: "weight", animal: "Pickle", grams: g }, 60 - i * 20));
  lg({ type: "feed", animal: "Ziggy", prey: "Crickets", live: true }, 1); lg({ type: "care", animal: "Ziggy", what: "Misted", extra: { care: "mist" } }, 1);
  lg({ type: "feed", animal: "Mango", prey: "Fruit Diet", from_shop: true }, 2);
  lg({ type: "med", animal: "Mango", what: "Silver Sulfadiazine", extra: { days: 7, doseMl: 0.1 } }, 2);
  [14, 4].forEach((n) => { lg({ type: "feed", animal: "Biscuit", prey: "Fuzzy Mouse", freezer_item: "fuzzy_mice" }, n); lg({ type: "freezer", item: "fuzzy_mice", kind: "pull", qty: 1, animal: "Biscuit" }, n); });
  lg({ type: "weight", animal: "Biscuit", grams: 38 }, 12);
  lg({ type: "expense", what: "Bioactive Substrate", price: 28, cat: "Enclosure" }, 12);
  lg({ type: "expense", what: "UVB Bulb", price: 35, cat: "Heat / Light", animal: "Ziggy" }, 9);
  lg({ type: "sale", what: "Leopard Gecko Hatchling", price: 75, count: 1, buyer: "Reptile Expo", cat: "Animal" }, 5);
  lg({ type: "expense", what: "Calcium With D3", price: 9, cat: "Supplements" }, 4);
  lg({ type: "sale", what: "Crested Gecko Juvenile", price: 120, count: 1, buyer: "Local Keeper", cat: "Animal" }, 3);
  lg({ type: "expense", what: "Corn Snake", price: 65, cat: "Animal", animal: "Biscuit" }, 24);
  lg({ type: "expense", what: "Ball Python", price: 150, cat: "Animal", animal: "Noodle" }, 380);
  lg({ type: "expense", what: "Isopod Culture", price: 22, cat: "Enclosure" }, 35);
  db.lists.supplies = db.lists.supplies || [];
  for (const [id, name, level, exp] of [["calcium", "Calcium With D3", "low", d(-200)], ["multivit", "Multivitamin", "ok", d(-10)], ["substrate", "Bioactive Substrate", "ok", ""],
    ["repashy", "Crested Gecko Diet", "out", d(-90)], ["dubia", "Dubia Roach Colony", "ok", ""], ["paper", "Paper Towels", "low", ""]])
    db.lists.supplies.push({ uid: "s" + id, summary: name, status: "needs_action", description: JSON.stringify({ id, name, level, expires: exp }) });
  return db.save();
}

// ---------- frame: caption on top, the screen inside a drawn phone ----------
const ICONS = `<svg viewBox="0 0 92 24" width="92" height="24" fill="#efe6d6" aria-hidden="true">
  <path d="M2 20h3v-4H2zM7 20h3v-8H7zM12 20h3V8h-3zM17 20h3V4h-3z"/>
  <path d="M40 20.5l-4.2-4.6a6.2 6.2 0 0 1 8.4 0zM33.3 13.4a9.8 9.8 0 0 1 13.4 0l2.2-2.4a13 13 0 0 0-17.8 0zM29 9a16 16 0 0 1 22 0l2.2-2.4a19.2 19.2 0 0 0-26.4 0z"/>
  <rect x="61" y="6" width="25" height="13" rx="3.5" fill="none" stroke="#efe6d6" stroke-width="2"/><rect x="64" y="9" width="17" height="7" rx="1.5"/><rect x="87.5" y="10" width="2.5" height="5" rx="1"/></svg>`;
function frameHtml(caption, img) {
  const sw = PHONE.width - 2 * PHONE.bezel, sh = PHONE.height - 2 * PHONE.bezel, st = Math.round(STATUS * SCALE), nv = Math.round(NAV * SCALE);
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;width:${FRAME.width}px;height:${FRAME.height}px;overflow:hidden;background:radial-gradient(ellipse at 50% 0%,#1f4a2a 0%,#0d2215 50%,#06140a 100%)}
  .cap{position:absolute;left:70px;right:70px;top:0;height:${FRAME.capHeight}px;display:flex;align-items:center;justify-content:center;text-align:center;
    text-wrap:balance;font-family:Georgia,"Iowan Old Style","Palatino Linotype",serif;font-weight:700;font-size:72px;line-height:1.1;color:#f3e3c4}
  .phone{position:absolute;top:${PHONE.top}px;left:${(FRAME.width - PHONE.width) / 2}px;width:${PHONE.width}px;height:${PHONE.height}px;box-sizing:border-box;
    border-radius:${PHONE.radius}px;background:linear-gradient(160deg,#35302b 0%,#0d0c0b 18%,#060505 80%,#2b2722 100%);padding:${PHONE.bezel}px;
    box-shadow:0 0 0 2px #4a4038,inset 0 0 0 2px #1a1714,0 40px 90px rgba(0,0,0,.65),0 10px 30px rgba(0,0,0,.4)}
  .btn{position:absolute;right:-5px;width:5px;border-radius:0 3px 3px 0;background:#3a332c}
  .screen{position:relative;width:${sw}px;height:${sh}px;border-radius:${PHONE.radius - PHONE.bezel}px;overflow:hidden;background:var(--top,#06140a);display:flex;flex-direction:column}
  .status{height:${st}px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 46px 0 58px;color:#efe6d6;font:600 27px "Roboto","Segoe UI",system-ui,sans-serif;background:var(--top,#06140a)}
  .hole{position:absolute;top:${Math.round(st / 2 - 13)}px;left:50%;width:26px;height:26px;margin-left:-13px;border-radius:50%;background:#000;box-shadow:inset 0 0 0 3px #111,inset 4px -3px 6px #2a241e}
  .shot{flex:1;min-height:0;overflow:hidden}
  .shot img{display:block;width:100%}
  .nav{height:${nv}px;flex:none;display:flex;align-items:center;justify-content:center;background:var(--bot,#06140a)}
  .pill{width:210px;height:9px;border-radius:5px;background:rgba(239,230,214,.82)}
  </style></head><body><div class="cap">${caption}</div>
  <div class="phone"><div class="btn" style="top:300px;height:110px"></div><div class="btn" style="top:450px;height:170px"></div>
    <div class="screen" id="scr"><div class="status"><span>10:00</span>${ICONS}</div><div class="hole"></div>
      <div class="shot"><img id="img" src="data:image/png;base64,${img.toString("base64")}"></div><div class="nav"><div class="pill"></div></div></div></div>
  <script>
  window.ready = new Promise((res) => { const im = document.getElementById("img"); const go = () => {
    const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext("2d"); x.drawImage(im, 0, 0);
    const px = (y) => { const d = x.getImageData(4, y, 1, 1).data; return "rgb(" + d[0] + "," + d[1] + "," + d[2] + ")"; };
    const s = document.getElementById("scr").style; s.setProperty("--top", px(2)); s.setProperty("--bot", px(c.height - 3)); res(); };
    im.complete ? go() : im.onload = go; });
  </script></body></html>`;
}

async function openApp(browser) {
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: DPR, colorScheme: "dark", locale: "en-US", timezoneId: "America/Phoenix" });
  const page = await ctx.newPage();
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.clock.setFixedTime(new Date(NOW));
  await page.goto(APP); await page.waitForTimeout(300);
  await page.evaluate(seed); await page.reload(); await page.waitForTimeout(400);
  const h = {
    page, ctx, errs,
    tap: async (sel) => { await page.click(sel); await page.waitForTimeout(250); },
    // scroll so this element's top sits just under the app bar
    showTop: async (sel) => { await page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(), bar = document.querySelector(".appbar").getBoundingClientRect().bottom;
      window.scrollBy(0, r.top - bar - 8); }, sel); await page.waitForTimeout(150); },
    blur: async () => { await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.waitForTimeout(100); },
  };
  return h;
}

// rows and cards cut by the bottom tabs (or the screen edge) are hidden, so nothing shows half cut off
async function trimRows(page) {
  await page.evaluate(() => {
    const nav = document.querySelector(".nav"), limit = nav ? nav.getBoundingClientRect().top : innerHeight;
    const sel = "main > *, main .grid > *, main .list > *";
    const all = [...document.querySelectorAll(sel)], leaves = all.filter((e) => !all.some((o) => o !== e && e.contains(o)));
    const hide = (e) => { e.style.visibility = "hidden"; };
    leaves.forEach((e) => { const r = e.getBoundingClientRect(); if (r.bottom > limit + 1 && r.height) hide(e); });
    // a list left with nothing showing goes too, with its date heading
    document.querySelectorAll("main .list, main .grid").forEach((l) => {
      if ([...l.children].every((c) => c.style.visibility === "hidden")) hide(l);
    });
    // headings with nothing showing under them
    [...document.querySelectorAll("main .sect, main .lday")].reverse().forEach((h) => { const n = h.nextElementSibling; if (!n || getComputedStyle(n).visibility === "hidden") hide(h); });
  });
}

async function main() {
  const want = process.argv.slice(2).map(Number).filter(Boolean);
  const list = SHOTS.filter((s, i) => !want.length || want.includes(i + 1));
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  try {
    const fpage = await (await browser.newContext({ viewport: { width: FRAME.width, height: FRAME.height }, deviceScaleFactor: 1 })).newPage();
    for (const s of list) {
      const h = await openApp(browser);
      await s.run(h);
      await h.page.waitForTimeout(300);
      await h.page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden"); });
      if (!s.keepCut) await trimRows(h.page);
      const raw = await h.page.screenshot();
      if (h.errs.length) throw new Error(s.file + ": page errors: " + h.errs.join("; "));
      await h.ctx.close();
      await fpage.setContent(frameHtml(s.caption, raw));
      await fpage.evaluate(() => window.ready);
      await fpage.waitForTimeout(100);
      await fpage.screenshot({ path: path.join(OUT, s.file) });
      console.log("wrote store/reptile/screenshots/" + s.file + "  (" + s.caption + ")");
    }
  } finally { await browser.close(); }
}

module.exports = { seed, frameHtml, SHOTS, NOW, VIEW, FRAME, PHONE };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
