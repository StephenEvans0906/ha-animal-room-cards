// Speed with lots of data, Corkbark and Leaflitter (docs/playbook/device-checks.md): the phone sweeps' "heavy" data (60
// animals / colonies with long logs, phone-sweep-scenes-<app>.js), CPU throttled to imitate a cheap phone. Times a cold
// start, each bottom tab and opening a record.   node scripts/device/perf-rooms.js <corkbark|leaflitter> [--rate=6]
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), cp = require("child_process"), http = require("http");
const ROOT = path.join(__dirname, "..", "..");
const APP = process.argv[2]; const RATE = +((process.argv.find((x) => x.startsWith("--rate=")) || "--rate=6").slice(7));
if (!["corkbark", "leaflitter"].includes(APP)) { console.error("usage: perf-rooms.js <corkbark|leaflitter> [--rate=6]"); process.exit(2); }
const ROOMS = fs.readFileSync(path.join(ROOT, "scripts", "phone-sweep-rooms.js"), "utf8");
const raw = (n) => new RegExp("const " + n + " = String\\.raw`([\\s\\S]*?)`;\\n").exec(ROOMS)[1];
const WWW = APP === "corkbark" ? path.join(ROOT, "apps/reptile/www") : path.join(ROOT, "apps/isopod/www");
cp.execFileSync(process.execPath, [path.join(ROOT, APP === "corkbark" ? "apps/reptile/scripts/configure.js" : "apps/isopod/scripts/build.js")], { stdio: "ignore" });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png" };
(async () => {
  const srv = await new Promise((res) => { const s = http.createServer((q, r) => { const p = path.join(WWW, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html")); if (!p.startsWith(WWW) || !fs.existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); }).listen(0, "127.0.0.1", () => res(s)); });
  const url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const browser = await chromium.launch();
  const C = { tag: "base", width: 412, height: 915, t: 32, b: 24, l: 0, r: 0 };
  const ctx = await browser.newContext({ viewport: { width: C.width, height: C.height }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(`window.__sweepCond = ${JSON.stringify(C)};`); await ctx.addInitScript(raw("INIT")); await ctx.addInitScript(raw("AUDIT"));
  const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  const SC = require(`../phone-sweep-scenes-${APP}.js`);
  const H = { page, C, LONG: "x", LONGSP: "y", url, wait: (ms = 250) => page.waitForTimeout(ms),
    async tap(sel, text) { const ok = await page.evaluate(([sel, text]) => { const els = window.__sweepDeep(sel).filter((e) => e.getBoundingClientRect().height > 0 && (!text || (e.textContent || "").includes(text))); if (!els.length) return false; els[0].click(); return true; }, [sel, text || ""]); return ok; },
    async has(sel) { return page.evaluate((sel) => window.__sweepDeep(sel).some((e) => e.getBoundingClientRect().height > 0), sel); },
    async back() { await page.evaluate(() => window.__sweepBacks.forEach((f) => f({ canGoBack: false }))); await page.waitForTimeout(300); } };
  await page.goto(url); await page.evaluate(() => localStorage.clear()); await page.goto(url); await page.waitForTimeout(700);
  await SC.setup(H, "heavy");
  const out = { app: APP, rate: RATE, steps: {} };
  out.bytes = await page.evaluate(() => { let n = 0; for (let i = 0; i < localStorage.length; i++) n += (localStorage.getItem(localStorage.key(i)) || "").length; return n; });
  const cdp = await ctx.newCDPSession(page); await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
  const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const time = async (k, fn) => { const t0 = Date.now(); const ok = await fn(); await frame(); out.steps[k] = ok === false ? "not found" : Date.now() - t0; };
  const cards = APP === "corkbark" ? "[data-act=animal]" : "[data-open]";
  await time("cold start (list drawn)", async () => { await page.reload(); await page.waitForFunction((s) => window.__sweepDeep && window.__sweepDeep(s).length >= 20, cards, { timeout: 60000, polling: 50 }); });
  await page.waitForTimeout(1000);
  out.heapMB = +((await cdp.send("Runtime.getHeapUsage")).usedSize / 1e6).toFixed(1);
  const tabs = APP === "corkbark" ? [["Today", "[data-act=tab][data-t=today]"], ["Log", "[data-act=tab][data-t=log]"], ["Money", "[data-act=tab][data-t=money]"], ["More", "[data-act=tab][data-t=more]"], ["Animals", "[data-act=tab][data-t=animals]"]]
    : [["Today", ".iso-nav [data-tab=today]"], ["Log", ".iso-nav [data-tab=log]"], ["Money", ".iso-nav [data-tab=money]"], ["More", ".iso-nav [data-tab=more]"], ["Colonies", ".iso-nav [data-tab]"]];
  for (const [n, sel] of tabs) await time(`${n} tab`, () => H.tap(sel));
  await time("open a record", () => H.tap(cards));
  await page.waitForTimeout(300);
  out.errors = errs.slice(0, 3);
  console.log(JSON.stringify(out, null, 1));
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(2); });
