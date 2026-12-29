// Fish Room in Siphon's look on a Home Assistant dashboard (docs/design/applook/fish.md): the same screens on the pretend
// dashboard (dash-page.js: the dashboard bundle + build/applook-fish.json, a stand-in hass) and in the Siphon app (app/www,
// as scripts/store-shots.js runs it), with the same made-up tanks (store-shots.js steps()), the same clock (Sun Dec 20 2026
// 10:00, America/Chicago) and no photos on either side (the dashboard has no phone photo store).
// Run: node docs/design/applook/fish/capture.js            (dashboard + app + side-by-side compare images)
//      node docs/design/applook/fish/capture.js dash|app|compare
// Writes docs/design/applook/fish/dash/*.png, app/*.png (412x915, deviceScaleFactor 1; dash-desktop-* at 1280x800) and
// compare-*.png. Needs Playwright with Chromium.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const S = require("../../../../scripts/store-shots.js");
const D = require("./dash-page.js");
const WHICH = process.argv[2] || "all";
const PHONE = { width: 412, height: 915 }, DESK = { width: 1280, height: 800 };
const TANK = "Planted Community";
const out = (dir) => { const d = path.join(__dirname, dir); fs.mkdirSync(d, { recursive: true }); return d; };

async function openDash(b, url, view, q = "") {
  const ctx = await b.newContext({ viewport: view, deviceScaleFactor: 1, timezoneId: S.TZ, colorScheme: "dark", locale: "en-US", ...(view.width < 600 ? { hasTouch: true, isMobile: true } : {}) });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error("dash pageerror:", e.message));
  await page.clock.install({ time: new Date(S.NOW) });
  await page.goto(url + q);
  await page.waitForFunction(() => window.__ready, null, { timeout: 15000 });
  const bad = await page.evaluate(() => window.__seedBad);
  if (bad.length) throw new Error("seed: " + bad.join("\n"));
  await page.waitForTimeout(1200);
  const R = (sel) => page.locator("fish-room-card").locator(sel);
  return { ctx, page, R, wait: (ms) => page.waitForTimeout(ms), tab: async (k) => { await R(`#alk_${k}`).click(); await page.waitForTimeout(500); } };
}
async function openApp(b, url) {
  const h = await S.openApp(b, url, { photos: false, view: PHONE, dpr: 1 });
  h.tab = async (k) => { await h.page.click(`#nav_${k}`); await h.wait(500); };
  return h;
}

// a tap on something that may sit under + Log's band: scrolled to the middle of the screen first
const tap = async (h, loc) => { await loc.evaluate((el) => el.scrollIntoView({ block: "center" })); await h.wait(150); await loc.click(); };
// the screens, the same on both sides
async function screens(h, dir, pre) {
  const shot = (n) => h.page.screenshot({ path: path.join(dir, `${pre}${n}.png`) });
  await h.tab("today"); await shot("01-today");
  await h.tab("tanks"); await shot("02-tanks");
  await tap(h, h.R("[data-open]").filter({ hasText: TANK }).first()); await h.wait(700);
  await shot("03-tank-overview");
  for (const [i, t] of [["04", "water"], ["05", "livestock"], ["06", "log"]]) { await h.R(`#tt-${t}`).click(); await h.wait(500); await shot(`${i}-tank-${t}`); }
  await h.R("#tt-overview").click(); await h.wait(300);
  await h.tab("log"); await shot("07-log");
  await h.tab("money"); await h.wait(400); await shot("08-money");
  await h.tab("more"); await shot("09-more");
  // the Log sheet: + Log on Today, the tank picked, then Water Change
  await h.tab("today");
  await h.R("#appfab").click(); await h.wait(500);
  await h.R("[data-logtank]").filter({ hasText: TANK }).first().click(); await h.wait(400);
  await shot("10-log-sheet");
  await h.R('[data-logkind="wc"]').first().click(); await h.wait(600);
  await shot("11-log-water-change");
  // saved: 30%, Log, and the toast (on the dashboard Home Assistant shows it; dash-page.js draws one like it)
  await h.R("#f_pct").fill("30"); await h.wait(100);
  await tap(h, h.R("#logbtn")); await h.wait(900);
  await shot("12-water-change-saved");
}

async function dash(b) {
  const dir = out("dash"), srv = await D.serve(S.steps()), url = `http://127.0.0.1:${srv.address().port}/`;
  try {
    const h = await openDash(b, url, PHONE);
    await screens(h, dir, "");
    await h.ctx.close();
    // the same tank page on a desktop (Home Assistant's sidebar on the left)
    const d = await openDash(b, url, DESK, "?sidebar");
    await d.page.screenshot({ path: path.join(dir, "desk-01-tanks.png") });
    await tap(d, d.R("[data-open]").filter({ hasText: TANK }).first()); await d.wait(700);
    await d.page.screenshot({ path: path.join(dir, "desk-02-tank-overview.png") });
    await d.R("#tt-water").click(); await d.wait(500);
    await d.page.screenshot({ path: path.join(dir, "desk-03-tank-water.png") });
    await d.ctx.close();
  } finally { srv.close(); }
  console.log("wrote", dir);
}

async function app(b) {
  const dir = out("app"), srv = await S.serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  try { const h = await openApp(b, url); await screens(h, dir, ""); await h.ctx.close(); } finally { srv.close(); }
  console.log("wrote", dir);
}

// side by side: the app on the left, the dashboard on the right
async function compare(b) {
  const page = await (await b.newContext({ viewport: { width: 2 * PHONE.width + 90, height: PHONE.height + 70 }, deviceScaleFactor: 1 })).newPage();
  const uri = (f) => "data:image/png;base64," + fs.readFileSync(f).toString("base64");
  for (const f of fs.readdirSync(path.join(__dirname, "dash")).filter((n) => /^\d\d-.*\.png$/.test(n))) {
    const a = path.join(__dirname, "app", f), z = path.join(__dirname, "dash", f);
    if (!fs.existsSync(a)) { console.log("skip", f); continue; }
    await page.setContent(`<body style="margin:0;background:#05090b;display:flex;gap:30px;padding:10px 30px;font:600 20px system-ui;color:#cfe">
      <div><div style="height:40px">Siphon App</div><img src="${uri(a)}" width="${PHONE.width}"></div>
      <div><div style="height:40px">Dashboard (app-look.js)</div><img src="${uri(z)}" width="${PHONE.width}"></div></body>`);
    await page.waitForTimeout(80);
    await page.screenshot({ path: path.join(__dirname, `compare-${f}`) });
  }
  console.log("wrote compare-*.png");
}

(async () => {
  const b = await chromium.launch();
  try {
    if (WHICH === "all" || WHICH === "dash") await dash(b);
    if (WHICH === "all" || WHICH === "app") await app(b);
    if (WHICH === "all" || WHICH === "compare") await compare(b);
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
