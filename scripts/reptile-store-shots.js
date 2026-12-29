// Makes Corkbark's Google Play phone screenshots in store/reptile/screenshots/ (1080x1920 PNG) from the real app UI
// (apps/reptile/www, opened straight from disk), each inside a drawn phone under a Title Case caption, the same layout as
// Siphon's scripts/store-shots.js in Corkbark's forest-green colors.
// Run: node apps/reptile/scripts/configure.js && node scripts/reptile-store-shots.js   (all 8 shots)
//      node scripts/reptile-store-shots.js 2 4      (just shots 2 and 4)
// The clock is fixed to Sun Dec 20 2026 10:00 (Arizona). A made-up collection like a real keeper's (ball pythons, a green
// tree python, a veiled chameleon, a crested gecko, dart frogs) with a few months of log, freezer, money, gear and supplies
// is written through the app's own ReptileLogic (window.__reptile.db), then the page reloads. No real names or photos:
// animals show the app's own placeholder, so nothing is ever cropped. Needs Playwright with Chromium.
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
  { file: "1-animals.png", caption: "Every Snake, Lizard And Frog At A Glance", run: async (h) => { await h.page.evaluate(() => { document.querySelector(".fab").style.display = "none"; const band = document.querySelector(".k-fabband"); if (band) band.style.display = "none"; }); } }, // (the Log button, and the solid band behind it, would sit over a card)
  { file: "2-animal.png", caption: "Feedings, Sheds And Weights In One Place", run: async (h) => { await h.tap('[data-act="animal"][data-id="pip"]'); } },
  { file: "3-prey-size.png", caption: "Know When It's Time To Size Up", run: async (h) => { await h.tap('[data-act="animal"][data-id="pip"]'); await h.showTop(".apage main .sect");
    await h.page.evaluate(() => { document.querySelector(".appbar").style.background = "#07120a"; }); } }, // (solid bar: the rows scrolled under it don't show through)
  { file: "4-today.png", caption: "Everything Due Today, In One List", run: async (h) => { await h.tap('[data-act="tab"][data-t="today"]'); } },
  { file: "5-log.png", caption: "Log A Feeding In A Couple Of Taps", keepCut: true, run: async (h) => { await h.tap(".fab"); await h.page.selectOption("#f_animal", "azul"); await h.page.waitForTimeout(300);
    await h.page.click('[data-act="pickprey"][data-v="Fruit Flies"]').catch(() => {}); await h.page.fill("#f_cnt", "20").catch(() => {}); await h.blur(); } },
  { file: "6-care-guide.png", caption: null, keepCut: true, run: async (h) => { // the caption counts the guide's species
    await h.tap('[data-act="tab"][data-t="more"]'); await h.tap('[data-act="more:guide"]'); await h.page.waitForTimeout(400);
    await h.page.evaluate(() => { const b = document.querySelector('[data-act="gshow"][data-id="ball-python"]'); if (!b) throw new Error("no ball-python in the guide"); b.click(); });
    await h.page.waitForTimeout(500); await h.tap('[data-act="gcompare"]');
    await h.page.fill("#gc_q", "Green Tree Python"); await h.page.waitForTimeout(300);
    await h.tap('[data-act="gcmp"][data-id="green-tree-python"]'); await h.page.waitForTimeout(300); await h.blur();
    await h.page.evaluate(() => document.querySelectorAll(".cmp-row").forEach((r) => { if (r.getBoundingClientRect().bottom > innerHeight - 4) r.style.visibility = "hidden"; })); // (no row cut at the bottom)
    return `Compare Any 2 Of ${await h.page.evaluate(() => window.ReptileGuide.data().length)} Species`; } },
  { file: "7-freezer.png", caption: "Know How Many Feeders Are Left", run: async (h) => { await h.tap('[data-act="tab"][data-t="more"]'); await h.tap('[data-act="more:freezer"]'); } },
  { file: "8-money.png", caption: "Track What You Spend And Sell", run: async (h) => { await h.tap('[data-act="tab"][data-t="money"]'); } },
];

// ---------- made-up collection (runs in the page; dates relative to the fixed clock) ----------
function seed() {
  const L = window.ReptileLogic, db = window.__reptile.db, NOWMS = Date.now();
  let t = NOWMS - 400 * 864e5;
  // Arizona's date (UTC-7, no daylight saving), as the logic checks it: the machine's own date is a day ahead from 5 PM in Arizona on a UTC runner
  const d = (n) => { const x = new Date(NOWMS - n * 864e5 - 7 * 36e5); return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, "0")}-${String(x.getUTCDate()).padStart(2, "0")}`; };
  // (each animal is added on its acquired day, noon in Arizona: the logic refuses an Acquired date after the day it is added on)
  const add = (name, ch) => { const p = L.update(db.forLogic(), { animal: name, add: true, changes: ch }, new Date(ch.acquired + "T12:00:00-07:00").getTime() + (++t % 1000)); if (!p.result.ok) throw new Error("seed: " + name + " " + p.result.error); db.apply(p); };
  const lg = (x, ago) => {
    const p = L.log(db.forLogic(), { source: "app", ...x, date: d(ago) }, NOWMS - ago * 864e5 + (++t % 1000));
    if (!p.result.ok) throw new Error("seed: " + JSON.stringify(x) + " " + p.result.error);
    p.adds.forEach((a) => { const e = JSON.parse(a.description); e.id = "app-" + (++t); a.description = JSON.stringify(e); });
    db.apply(p);
  };
  db.settings.pro = true; // nine animals: past the free five
  for (const [id, name, low, grams] of [["small_hoppers", "Small Hoppers", 6, 28], ["medium_rats", "Medium Rats", 4, 100], ["small_rats", "Small Rats", 4, 60], ["adult_mice", "Adult Mice", 4, 25]])
    db.lists.freezer.push({ uid: "f" + id, summary: name, status: "needs_action", description: JSON.stringify({ id, name, low, grams }) });
  add("Pip", { species: "Ball Python", guide: "ball-python", stage: "juv", morph: "Pastel Clown", sex: "Female", feedDays: 7, prey: "Small Hopper", freezerItem: "small_hoppers",
    care: { water: 3 }, enclosure: "PVC 4x2x2", acquired: d(240), source: "Local Breeder", gear: [{ name: "Heat Mat Thermostat", every: 365, last: d(240) }] });
  add("Bowser", { species: "Ball Python", guide: "ball-python", stage: "adult", morph: "Banana Enchi", sex: "Male", feedDays: 14, prey: "Medium Rat", freezerItem: "medium_rats", acquired: d(380) });
  add("Duchess", { species: "Ball Python", guide: "ball-python", stage: "adult", morph: "Mojave", sex: "Female", feedDays: 14, prey: "Medium Rat", freezerItem: "medium_rats", acquired: d(390) });
  add("Jade", { species: "Green Tree Python", guide: "green-tree-python", stage: "adult", morph: "Aru", sex: "Female", feedDays: 14, prey: "Small Rat", freezerItem: "small_rats", care: { mist: 1 }, acquired: d(300) });
  add("Ziggy", { species: "Veiled Chameleon", guide: "veiled-chameleon", sex: "Male", feedDays: 2, prey: "Crickets", care: { mist: 1, dust: 2 }, acquired: d(150),
    gear: [{ name: "UVB Tube", every: 180, last: d(180) }] });
  add("Mango", { species: "Crested Gecko", guide: "crested-gecko", morph: "Harlequin", sex: "Unknown", feedDays: 3, prey: "Fruit Diet", acquired: d(100) });
  add("Azul", { species: "Blue Poison Dart Frog", guide: "blue-poison-dart-frog", feedDays: 2, prey: "Fruit Flies", care: { mist: 1 }, acquired: d(90), tgt: { rhDay: [80, 100], rhNight: [90, 100] } });
  add("Bumble", { species: "Yellow-Banded Dart Frog", guide: "yellow-banded-dart-frog", feedDays: 2, prey: "Fruit Flies", acquired: d(60) });
  add("Tar", { species: "Black-Legged Dart Frog", guide: "black-legged-dart-frog", feedDays: 2, prey: "Fruit Flies", acquired: d(21), qSince: d(21), qDays: 30 });

  const feedFz = (n, fz, prey, ago) => { lg({ type: "feed", animal: n, prey, freezer_item: fz }, ago); lg({ type: "freezer", item: fz, kind: "pull", qty: 1, animal: n }, ago); };
  lg({ type: "freezer", item: "small_hoppers", kind: "buy", qty: 20, price: 30 }, 60);
  lg({ type: "freezer", item: "medium_rats", kind: "buy", qty: 12, price: 42 }, 50);
  lg({ type: "freezer", item: "small_rats", kind: "buy", qty: 6, price: 16 }, 40);
  lg({ type: "freezer", item: "adult_mice", kind: "count", qty: 3 }, 20);
  for (let i = 56; i >= 7; i -= 7) feedFz("Pip", "small_hoppers", "Small Hopper", i);
  [262, 281, 297, 312, 326].forEach((g, i) => lg({ type: "weight", animal: "Pip", grams: g }, 122 - i * 28));
  [92, 57, 22].forEach((n, i) => lg({ type: "shed", animal: "Pip", quality: i === 1 ? "pieces" : "clean" }, n));
  lg({ type: "care", animal: "Pip", what: "Water Changed", extra: { care: "water" } }, 1);
  [43, 29, 15].forEach((n) => feedFz("Bowser", "medium_rats", "Medium Rat", n));
  [1610, 1640].forEach((g, i) => lg({ type: "weight", animal: "Bowser", grams: g }, 60 - i * 30));
  feedFz("Duchess", "medium_rats", "Medium Rat", 30); lg({ type: "refuse", animal: "Duchess" }, 16);
  lg({ type: "weight", animal: "Duchess", grams: 1850 }, 30);
  lg({ type: "pair", animal: "Duchess", what: "Paired With Bowser" }, 18);
  [33, 19].forEach((n) => feedFz("Jade", "small_rats", "Small Rat", n)); lg({ type: "blue", animal: "Jade" }, 3);
  lg({ type: "weight", animal: "Jade", grams: 1060 }, 33);
  lg({ type: "feed", animal: "Ziggy", prey: "Crickets", live: true }, 1); lg({ type: "care", animal: "Ziggy", what: "Misted", extra: { care: "mist" } }, 0);
  lg({ type: "feed", animal: "Mango", prey: "Fruit Diet", from_shop: true }, 2);
  ["Azul", "Bumble", "Tar"].forEach((n) => lg({ type: "feed", animal: n, prey: "Fruit Flies", live: true }, n === "Tar" ? 1 : 2));
  lg({ type: "care", animal: "Azul", what: "Misted", extra: { care: "mist" } }, 1);
  lg({ type: "reading", animal: "Azul", extra: { rh: 92, tempF: 74 } }, 1);
  lg({ type: "expense", what: "Bioactive Substrate", price: 28, cat: "Enclosure" }, 12);
  lg({ type: "expense", what: "UVB Tube", price: 35, cat: "Heat / Light", animal: "Ziggy" }, 9);
  lg({ type: "expense", what: "Fruit Fly Cultures", price: 18, cat: "Food" }, 6);
  lg({ type: "sale", what: "Ball Python Hatchling", price: 150, count: 1, buyer: "Reptile Expo", cat: "Animal" }, 5);
  lg({ type: "expense", what: "Calcium With D3", price: 9, cat: "Supplements" }, 4);
  lg({ type: "sale", what: "Crested Gecko Juvenile", price: 120, count: 1, buyer: "Local Keeper", cat: "Animal" }, 3);
  lg({ type: "expense", what: "Black-Legged Dart Frog", price: 85, cat: "Animal", animal: "Tar" }, 21);
  lg({ type: "expense", what: "Ball Python", price: 175, cat: "Animal", animal: "Pip" }, 240);
  lg({ type: "expense", what: "Springtail Culture", price: 14, cat: "Enclosure" }, 35);
  db.lists.supplies = db.lists.supplies || [];
  for (const [id, name, level, exp] of [["calcium", "Calcium With D3", "low", d(-200)], ["multivit", "Multivitamin", "ok", d(-10)], ["substrate", "Bioactive Substrate", "ok", ""],
    ["repashy", "Crested Gecko Diet", "out", d(-90)], ["ff", "Fruit Fly Media", "ok", ""], ["paper", "Paper Towels", "low", ""]])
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
    showTop: async (sel) => { await page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(), bar = Math.max(...[...document.querySelectorAll(".appbar, .k-tabs")].filter((e) => getComputedStyle(e).position === "sticky").map((e) => (parseFloat(getComputedStyle(e).top) || 0) + e.getBoundingClientRect().height)); // (under the app bar and the sticky tabs)
      window.scrollBy(0, r.top - bar - 8); }, sel); await page.waitForTimeout(150); },
    blur: async () => { await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.waitForTimeout(100); },
  };
  return h;
}

// rows and cards cut by the bottom tabs, the solid band behind the Log button (.k-fabband) or the screen edge are hidden,
// so nothing shows half cut off
async function trimRows(page) {
  await page.evaluate(() => {
    const tops = [".nav", ".k-fabband"].map((q) => document.querySelector(q)).filter((e) => e && e.getClientRects().length && getComputedStyle(e).visibility !== "hidden").map((e) => e.getBoundingClientRect().top);
    const limit = Math.min(innerHeight, ...tops);
    const sel = "main > *, main .grid > *, main .list > *, main .k-group > *, main .k-rows > *";
    const all = [...document.querySelectorAll(sel)], leaves = all.filter((e) => !all.some((o) => o !== e && e.contains(o)));
    const hide = (e) => { e.style.visibility = "hidden"; }, gone = (e) => e.style.visibility === "hidden" || e.style.display === "none";
    // (a row in a grouped box (.k-group, .k-rows) is taken out, so the box ends at its last whole row; the rows after it are
    // then measured again)
    for (let n = 0; n < 60; n++) {
      const cut = leaves.filter((e) => { const r = e.getBoundingClientRect(); return !gone(e) && r.height && r.bottom > limit + 1; });
      if (!cut.length) break;
      cut.forEach((e) => { if (e.parentElement && e.parentElement.matches(".k-group, .k-rows")) e.style.display = "none"; else hide(e); });
    }
    // a list left with nothing showing goes too, with its date heading
    document.querySelectorAll("main .list, main .grid, main .k-group, main .k-rows").forEach((l) => {
      if ([...l.children].every(gone)) hide(l);
    });
    // headings with nothing showing under them
    [...document.querySelectorAll("main .sect, main .lday, main .k-sect")].reverse().forEach((h) => { const n = h.nextElementSibling; if (!n || getComputedStyle(n).visibility === "hidden") hide(h); });
  });
}

async function main() {
  const want = process.argv.slice(2).map(Number).filter(Boolean);
  const list = SHOTS.filter((s, i) => !want.length || want.includes(i + 1));
  fs.mkdirSync(OUT, { recursive: true });
  const { chromium } = require("playwright"); // (only when run: test3650 borrows the seed without Playwright)
  const browser = await chromium.launch();
  try {
    const fpage = await (await browser.newContext({ viewport: { width: FRAME.width, height: FRAME.height }, deviceScaleFactor: 1 })).newPage();
    for (const s of list) {
      const h = await openApp(browser);
      const cap = (await s.run(h)) || s.caption;
      await h.page.waitForTimeout(300);
      await h.page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden"); });
      if (!s.keepCut) await trimRows(h.page);
      const raw = await h.page.screenshot();
      if (h.errs.length) throw new Error(s.file + ": page errors: " + h.errs.join("; "));
      await h.ctx.close();
      await fpage.setContent(frameHtml(cap, raw));
      await fpage.evaluate(() => window.ready);
      await fpage.waitForTimeout(100);
      await fpage.screenshot({ path: path.join(OUT, s.file) });
      console.log("wrote store/reptile/screenshots/" + s.file + "  (" + cap + ")");
    }
  } finally { await browser.close(); }
}

module.exports = { seed, frameHtml, trimRows, SHOTS, NOW, VIEW, FRAME, PHONE };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
