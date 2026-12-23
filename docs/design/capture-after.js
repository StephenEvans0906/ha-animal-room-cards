// Redesign B: captures the new app layout with the same scenes as docs/design/current/, into docs/design/after/ (a side-by-side
// comparison is docs/design/after/compare-*.png, made by `node docs/design/capture-after.js compare`). Was: every screen of the old app into docs/design/current/ (360x640 at DPR 3 = 1080x1920), using the
// store-shots app harness (real app/www and card, pretend Capacitor shell, sample tanks). Run: node docs/design/capture-current.js [scene prefixes]
const S = require("../../scripts/store-shots.js");
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const OUT = path.join(__dirname, "after");
fs.mkdirSync(OUT, { recursive: true });
const DPR = +(process.env.DPR || 3);
const VIEW = { width: 360, height: 640 };
const only = process.argv.slice(2);
let srv, url, b;

// scroll box: open popup's scrolling ancestor, else the page
async function pages(h, name, max = 6) {
  const n = await h.page.evaluate(() => {
    const R = document.querySelector("fish-room-card").shadowRoot;
    const vis = (e) => e && e.getClientRects().length;
    let box = null;
    const m = R.querySelector("#ov .modal");
    if (vis(m)) { let p = m; while (p && !(p.scrollHeight > p.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement; box = p; }
    if (!box) { const sh = [...document.querySelectorAll(".sheet,#prosheet,#tips,#dataview")].find(e => vis(e) && e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)); box = sh || null; }
    window.__box = box || document.scrollingElement;
    window.__box.scrollTop = 0;
    return Math.ceil((window.__box.scrollHeight - 20) / (window.__box.clientHeight - 80));
  });
  const k = Math.max(1, Math.min(n, max));
  for (let i = 0; i < k; i++) {
    await h.page.evaluate((i) => { const bx = window.__box; bx.scrollTop = i * (bx.clientHeight - 80); }, i);
    await h.wait(200);
    await h.page.screenshot({ path: path.join(OUT, `${name}${k > 1 ? "-p" + (i + 1) : ""}.png`) });
  }
  console.log(name, k, "pages (of", n + ")");
}
async function fontScale(h, f = 1.3) {
  await h.page.evaluate((f) => {
    const walk = (root) => { root.querySelectorAll("*").forEach((e) => { const fs = parseFloat(getComputedStyle(e).fontSize); e.dataset.fs0 = e.dataset.fs0 || fs; });
      root.querySelectorAll("*").forEach((e) => { e.style.fontSize = (e.dataset.fs0 * f) + "px"; if (e.shadowRoot) walk(e.shadowRoot); }); };
    walk(document);
  }, f);
  await h.wait(300);
}
const ctxWrap = () => ({ newContext: (o) => b.newContext({ ...o, viewport: VIEW, deviceScaleFactor: DPR }) });
const app = () => S.openApp(ctxWrap(), url);
const shell = (h, sel) => h.page.locator(sel).first().click();

const tab = (h, k) => h.page.click(`#nav_${k}`);
const tank = async (h, n) => { await tab(h, "tanks"); await h.wait(300); await h.R(".tc").filter({ hasText: n }).first().click(); await h.wait(600); };
const ttab = async (h, k) => { await h.R(`#tt-${k}`).click(); await h.wait(300); };
const menu = async (h) => { await h.R((await h.R("#tpmenu").count()) ? "#tpmenu" : "#appmenu").click(); await h.wait(300); };
const scenes = {
  async "01-home"(h) { await pages(h, "01-tanks", 4); await tab(h, "today"); await h.wait(300); await pages(h, "01-today", 4); },
  async "02-tank"(h) { await tank(h, "Betta Sorority"); await pages(h, "02-tank-betta-overview", 4); await ttab(h, "livestock"); await pages(h, "02-tank-betta-livestock", 2); await ttab(h, "log"); await pages(h, "02-tank-betta-log", 3); await menu(h); await h.page.screenshot({ path: path.join(OUT, "02-tank-betta-menu.png") }); },
  async "03-tank-graph"(h) { await tank(h, "Betta Sorority"); await ttab(h, "water"); await h.R("[data-wp=no3]").first().click(); await h.wait(300); await pages(h, "03-water", 2); },
  async "04-test-form"(h) { await tank(h, "Betta Sorority"); await h.R("#tp-overview [data-test]").first().click(); await h.wait(500); await pages(h, "04-log-test", 3); },
  async "05-treat-form"(h) { await tank(h, "Cory Tank"); await pages(h, "05-tank-cory-treating", 1); await h.R("#tp-overview [data-treat]").first().click(); await h.wait(500); await pages(h, "05-log-treat", 2); },
  async "06-wc-toast"(h) { await tank(h, "Guppy Tank"); await h.R('[data-wc="50"]').click(); await h.wait(600); await h.page.screenshot({ path: path.join(OUT, "06-log-wc-toast.png") }); },
  async "07-edit-tank"(h) { await tank(h, "Betta Sorority"); await menu(h); await h.R('[data-proxy="editbtn"]').click(); await h.wait(600); await pages(h, "07-edit-tank", 2);
    await h.page.evaluate(() => document.querySelector("fish-room-card").shadowRoot.querySelectorAll("details.esect").forEach((d) => { d.open = true; })); await h.wait(300); await pages(h, "07-edit-tank-open", 6); },
  async "08-add-tank"(h) { await tab(h, "tanks"); await h.R("#addtankbtn").click(); await h.wait(600); await pages(h, "08-add-tank", 3); },
  async "09-money"(h) { await tab(h, "money"); await h.wait(600); await pages(h, "09-money", 4); },
  async "10-purchase"(h) { await tab(h, "today"); await h.wait(300); await h.R("#appfab").click(); await h.wait(300); await h.page.screenshot({ path: path.join(OUT, "10-log-sheet.png") }); await h.R("[data-logtank]").first().click(); await h.wait(200); await h.R('[data-logkind="expense"]').click(); await h.wait(500); await pages(h, "10-purchase", 2); },
  async "11-sale"(h) { await h.R("#appfab").click(); await h.wait(300); await h.R("[data-logtank]").first().click(); await h.wait(200); await h.R('[data-logkind="sale"]').click(); await h.wait(500); await pages(h, "11-sale", 2); },
  async "12-search"(h) { await h.R("#searchbtn").click(); await h.wait(500); await pages(h, "12-search", 1); },
  async "13-calc"(h) { await tab(h, "tanks"); await menu(h); await h.R("#calcopen").click(); await h.wait(500); await pages(h, "13-calculators", 2); },
  async "14-species"(h) { await tank(h, "Betta Sorority"); await ttab(h, "livestock"); await h.R("#spreview").click(); await h.wait(600); await pages(h, "14-species-match", 2);
    for (let i = 0; i < 10; i++) { const y = h.R("button").filter({ hasText: /^✓ Yes$/ }).first(); if (!(await y.count())) break; await y.click(); await h.wait(300); }
    const si = h.R("[data-spinfo]").first(); if (await si.count()) { await si.click(); await h.wait(500); await h.page.screenshot({ path: path.join(OUT, "14-species-card.png") }); } },
  async "15-share"(h) { await tank(h, "Betta Sorority"); await h.R("#sharebtn").first().click(); await h.wait(1500); await pages(h, "15-share-tank", 2); },
  async "16-phone-data"(h) { await tab(h, "more"); await h.wait(400); await pages(h, "16-more", 2);
    for (const k of ["pro", "backup", "reminders", "units", "import", "help", "about"]) { const r = h.page.locator(`#morehome [data-more="${k}"]`); if (!(await r.count())) continue; await r.click(); await h.wait(300); await pages(h, `16-more-${k}`, 2); await h.page.click("#moreback"); await h.wait(300); } },
  async "17-pro"(h) { await h.page.evaluate(() => document.dispatchEvent(new CustomEvent("siphon-pro"))); await h.wait(700); await pages(h, "17-pro-sheet", 2); },
  async "18-tips"(h) { await h.page.evaluate(() => localStorage.removeItem("fishroom/pref.tipsSeen")); await tab(h, "more"); await h.wait(300); await h.page.click('#morehome [data-more="tips"]'); await h.wait(600); await h.page.screenshot({ path: path.join(OUT, "18-quick-tips.png") }); },
  async "20-font13"(h) { await tab(h, "today"); await h.wait(300); await fontScale(h); await pages(h, "20-font1.3-today", 1); await tank(h, "Betta Sorority"); await fontScale(h); await pages(h, "20-font1.3-tank", 2); await h.R("#close").click(); await h.wait(300); await tab(h, "money"); await h.wait(400); await fontScale(h); await pages(h, "20-font1.3-money", 1); },
  async "21-menu-move"(h) { await tank(h, "Betta Sorority"); await menu(h); await h.R('[data-proxy="movebtn"]').click(); await h.wait(500); await pages(h, "21-move-tank", 1); },
  async "22-livestock-info"(h) { await tank(h, "Betta Sorority"); await ttab(h, "livestock"); await h.R("#lsinfo").click(); await h.wait(500); await pages(h, "22-livestock-info", 1); },
};

async function onboarding() {
  // a fresh install: no tanks
  const ctx = await b.newContext({ viewport: VIEW, deviceScaleFactor: DPR, hasTouch: true, isMobile: true, timezoneId: S.TZ, colorScheme: "dark", locale: "en-US" });
  const src = fs.readFileSync(path.join(__dirname, "../../scripts/store-shots.js"), "utf8");
  // reuse the pretend Capacitor shell from store-shots (between addInitScript(() => { ... }); )
  const m = /await ctx\.addInitScript\(\(\) => \{([\s\S]*?)\n  \}\);\n  const page/.exec(src);
  await ctx.addInitScript(new Function(m[1].replace(/window\.localStorage\.setItem\("fishroom\/pref\.tipsSeen", "1"\);/, "")));
  const page = await ctx.newPage(); await page.clock.install({ time: new Date(S.NOW) }); await page.goto(url); await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(OUT, "19-onboarding-1.png") });
  // dismiss tips if shown, screenshot again
  const skip = page.locator("#tipskip"); if (await skip.isVisible().catch(() => false)) { await skip.click(); await page.waitForTimeout(500); }
  await page.screenshot({ path: path.join(OUT, "19-onboarding-2.png"), fullPage: false });
  await page.evaluate(() => window.scrollTo(0, 600)); await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(OUT, "19-onboarding-3.png") });
  await ctx.close(); console.log("onboarding");
}

// side by side: each old screen (current/) beside its new one (after/), for the scenes both have
async function compare() {
  const pairs = [["01-home-p1", "01-tanks-p1"], ["01-home-p2", "01-today-p1"], ["02-tank-betta-p1", "02-tank-betta-overview-p1"], ["02-tank-betta-p3", "02-tank-betta-livestock-p1"], ["03-water-graph", "03-water-p1"],
    ["06-log-wc-toast", "06-log-wc-toast"], ["07-edit-tank-p1", "07-edit-tank-p1"], ["09-money-p1", "09-money-p1"], ["16-phone-data-p1", "16-more-p1"], ["19-onboarding-2", "19-onboarding-2"], ["20-font1.3-home-p1", "20-font1.3-today-p1"]];
  const page = await (await b.newContext({ viewport: { width: 1200, height: 1060 } })).newPage();
  const uri = (f) => "data:image/png;base64," + fs.readFileSync(f).toString("base64");
  for (const [a, z] of pairs) {
    const fa = path.join(__dirname, "current", a + ".png"), fz = path.join(OUT, z + ".png");
    if (!fs.existsSync(fa) || !fs.existsSync(fz)) { console.log("skip", a, z); continue; }
    await page.setContent(`<body style="margin:0;background:#05090b;display:flex;gap:40px;padding:20px 40px;font:600 22px system-ui;color:#cfe">
      <figure style="margin:0"><figcaption>Before</figcaption><img src="${uri(fa)}" style="width:540px"></figure><figure style="margin:0"><figcaption>After</figcaption><img src="${uri(fz)}" style="width:540px"></figure></body>`);
    await page.screenshot({ path: path.join(OUT, `compare-${z}.png`), fullPage: true });
  }
}
(async () => {
  srv = await S.serve(); url = `http://127.0.0.1:${srv.address().port}/`;
  b = await chromium.launch();
  try {
    if (only[0] === "compare") { await compare(); return; }
    for (const [k, fn] of Object.entries(scenes)) {
      if (only.length && !only.some((o) => k.startsWith(o))) continue;
      const h = await app();
      try { await fn(h); } catch (e) { console.error("FAIL", k, e.message.split("\n")[0]); }
      await h.ctx.close();
    }
    if (!only.length || only.includes("19")) await onboarding();
  } finally { await b.close(); srv.close(); }
})();
