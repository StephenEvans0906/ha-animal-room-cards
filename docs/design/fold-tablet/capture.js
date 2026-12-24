// Fold and tablet captures: every main screen of the app at the Galaxy Z Fold's cover (370 dp) and inner (880x720 dp)
// screens and a 10" tablet (800x1280 portrait, 1280x800 landscape), plus an "unfold" run that opens the app on the cover
// screen, scrolls and opens a sheet, then resizes to the inner screen with it all still open.
// Run: node docs/design/fold-tablet/capture.js <before|after> [size names]   (writes docs/design/fold-tablet/<before|after>/)
//      node docs/design/fold-tablet/capture.js compare                     (side-by-side compare-*.jpg)
const S = require("../../../scripts/store-shots.js");
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const WHICH = process.argv[2] || "after";
const OUT = path.join(__dirname, WHICH);
if (WHICH !== "compare") fs.mkdirSync(OUT, { recursive: true });
const SIZES = { cover: { width: 370, height: 860 }, inner: { width: 880, height: 720 }, tabletP: { width: 800, height: 1280 }, tabletL: { width: 1280, height: 800 } };
const only = process.argv.slice(3);
const DPR = 1;
let b, url;
const open = (view) => S.openApp({ newContext: (o) => b.newContext({ ...o, viewport: view, deviceScaleFactor: DPR }) }, url);
const tab = (h, k) => h.page.click(`#nav_${k}`);
const shot = (h, name) => h.page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: "jpeg", quality: 82 });
const tank = async (h, n) => { await tab(h, "tanks"); await h.wait(300); await h.R(".tc").filter({ hasText: n }).first().click(); await h.wait(600); };

async function screens(h, sz) {
  await tab(h, "tanks"); await h.wait(400); await shot(h, `${sz}-01-tanks`);
  await tab(h, "today"); await h.wait(400); await shot(h, `${sz}-02-today`);
  await tab(h, "money"); await h.wait(600); await shot(h, `${sz}-03-money`);
  await tab(h, "more"); await h.wait(400); await shot(h, `${sz}-04-more`);
  await tank(h, "Planted Community"); await shot(h, `${sz}-05-tank`);
  await h.R("#tt-water").click(); await h.wait(400); await shot(h, `${sz}-06-tank-water`);
  await h.R("#tt-overview").click(); await h.wait(300);
  await h.R("#tp-overview [data-test]").first().click(); await h.wait(500); await shot(h, `${sz}-07-log-test`);
  await h.R("#close").first().click().catch(() => {}); await h.wait(400);
  await h.page.keyboard.press("Escape").catch(() => {});
  const h2 = await open(SIZES[sz]); // a fresh start for the Log sheet (no page on top)
  try { await tab(h2, "today"); await h2.wait(300); await h2.R("#appfab").click(); await h2.wait(400); await shot(h2, `${sz}-08-log-sheet`); } finally { await h2.ctx.close(); }
}

async function unfold() {
  const h = await open(SIZES.cover);
  await tab(h, "tanks"); await h.wait(400);
  await h.page.evaluate(() => window.scrollTo(0, 500)); await h.wait(200);
  const y0 = await h.page.evaluate(() => window.scrollY);
  await shot(h, "unfold-1-cover-scrolled");
  await h.page.setViewportSize(SIZES.inner); await h.wait(600);
  const y1 = await h.page.evaluate(() => window.scrollY);
  await shot(h, "unfold-2-inner-after");
  await h.page.setViewportSize(SIZES.cover); await h.wait(600); await shot(h, "unfold-3-folded-again");
  // a tank page with the Log sheet open, then unfold
  await tank(h, "Planted Community"); await h.R("#tpfab").click(); await h.wait(400); await shot(h, "unfold-4-cover-sheet");
  await h.page.setViewportSize(SIZES.inner); await h.wait(600); await shot(h, "unfold-5-inner-sheet");
  console.log("unfold scrollY", y0, "->", y1);
  await h.ctx.close();
}

// side by side: before/ and after/ of the wide screens, into compare-<name>.jpg
async function compare() {
  const page = await (await b.newContext({ viewport: { width: 1400, height: 600 } })).newPage();
  const uri = (f) => "data:image/png;base64," + fs.readFileSync(f).toString("base64");
  for (const n of ["inner-01-tanks", "inner-05-tank", "inner-08-log-sheet", "tabletL-01-tanks", "tabletL-02-today", "tabletL-03-money", "tabletL-07-log-test", "tabletP-08-log-sheet"]) {
    const fa = path.join(__dirname, "before", n + ".jpg"), fz = path.join(__dirname, "after", n + ".jpg");
    if (!fs.existsSync(fa) || !fs.existsSync(fz)) { console.log("skip", n); continue; }
    await page.setContent(`<body style="margin:0;background:#05090b;display:flex;gap:30px;padding:20px 30px;font:600 22px system-ui;color:#cfe">
      <figure style="margin:0"><figcaption>Before</figcaption><img src="${uri(fa)}" style="width:640px"></figure><figure style="margin:0"><figcaption>After</figcaption><img src="${uri(fz)}" style="width:640px"></figure></body>`);
    await page.screenshot({ path: path.join(__dirname, `compare-${n}.jpg`), type: "jpeg", quality: 82, fullPage: true });
  }
}
(async () => {
  if (WHICH === "compare") { b = await chromium.launch(); try { await compare(); } finally { await b.close(); } return; }
  const srv = await S.serve(); url = `http://127.0.0.1:${srv.address().port}/`;
  b = await chromium.launch();
  try {
    for (const sz of Object.keys(SIZES)) {
      if (only.length && !only.includes(sz)) continue;
      const h = await open(SIZES[sz]);
      try { await screens(h, sz); console.log(sz, "ok"); } catch (e) { console.error("FAIL", sz, e.message.split("\n")[0]); }
      await h.ctx.close();
    }
    if (!only.length || only.includes("unfold")) await unfold().catch((e) => console.error("FAIL unfold", e.message.split("\n")[0]));
  } finally { await b.close(); srv.close(); }
})();
