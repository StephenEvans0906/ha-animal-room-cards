// Declutter proof pictures (docs/design/declutter/): Today, the main list and the detail page of Corkbark and Leaflitter
// at 412x915 (top and scrolled to the end, toast hidden) and the detail page at 360x740.
//   node docs/design/declutter/capture.js <before|after>
// Reuses the phone-conditions sweep's phone shell and scenes (scripts/phone-sweep-rooms.js, phone-sweep-scenes-*.js).
// Siphon's pictures come from the sweep itself: node scripts/phone-sweep.js siphon <dir> --phones=p412,p360 --scenes=tanks,today,tank-overview
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), http = require("http"), cp = require("child_process");
const ROOT = path.join(__dirname, "../../.."), OUT = path.join(__dirname, process.argv[2] || "after");
const src = fs.readFileSync(path.join(ROOT, "scripts/phone-sweep-rooms.js"), "utf8");
const { INIT, AUDIT } = new Function(src.slice(src.indexOf("const INIT"), src.indexOf("// ---------- the app scenes")) + "; return { INIT, AUDIT };")();
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2" };
const serve = (WWW) => new Promise((res) => { const s = http.createServer((q, r) => { const p = path.join(WWW, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html")); if (!p.startsWith(WWW) || !fs.existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); }).listen(0, "127.0.0.1", () => res(s)); });
const APPS = [["corkbark", "apps/reptile/www", "apps/reptile/scripts/configure.js", ["animals", "today", "animal"]], ["leaflitter", "apps/isopod/www", "apps/isopod/scripts/build.js", ["colonies", "today", "colony"]]];
const CONDS = [{ tag: "412", width: 412, height: 915, t: 32, b: 24, l: 0, r: 0, full: true }, { tag: "360", width: 360, height: 740, t: 24, b: 48, l: 0, r: 0, only: ["animal", "colony"] }];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [app, www, build, names] of APPS) {
    cp.execFileSync(process.execPath, [path.join(ROOT, build)], { stdio: "ignore" });
    const srv = await serve(path.join(ROOT, www)), url = `http://127.0.0.1:${srv.address().port}/index.html`;
    const SC = require(path.join(ROOT, `scripts/phone-sweep-scenes-${app}.js`));
    for (const C of CONDS) {
      const ctx = await browser.newContext({ viewport: { width: C.width, height: C.height }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
      await ctx.addInitScript(`window.__sweepCond = ${JSON.stringify(C)};`); await ctx.addInitScript(INIT); await ctx.addInitScript(AUDIT);
      const page = await ctx.newPage();
      const H = { page, C, url, LONG: "x", LONGSP: "x", wait: (ms = 250) => page.waitForTimeout(ms),
        async tap(sel, text) { const ok = await page.evaluate(([sel, text]) => { const els = window.__sweepDeep(sel).filter((e) => e.getBoundingClientRect().height > 0 && (!text || (e.textContent || "").includes(text))); if (!els.length) return false; els[0].scrollIntoView({ block: "center" }); els[0].click(); return true; }, [sel, text || ""]); await page.waitForTimeout(260); return ok; },
        async has(sel, text) { return page.evaluate(([sel, text]) => window.__sweepDeep(sel).some((e) => e.getBoundingClientRect().height > 0 && (!text || (e.textContent || "").includes(text))), [sel, text || ""]); },
        async back() { await page.evaluate(() => window.__sweepBacks.forEach((f) => f({ canGoBack: false }))); await page.waitForTimeout(300); },
        async fresh(state) { await page.goto(url); await page.evaluate(() => localStorage.clear()); await page.goto(url); await page.waitForTimeout(700); if (state) await SC.setup(H, state); } };
      for (const s of SC.scenes(H).filter((s) => names.includes(s.name) && (!C.only || C.only.includes(s.name)))) {
        await H.fresh("samples"); await s.go(H); await page.waitForTimeout(400); await SC.hideToast(H); await page.waitForTimeout(300);
        const f = (x) => path.join(OUT, `${app}-${s.name}-${C.tag}${x}.png`);
        await page.screenshot({ path: f("") });
        if (C.full) {
          await page.evaluate(() => { const e = window.__sweepScroller(); if (e) e.scrollTop = e.scrollHeight; window.scrollTo(0, document.documentElement.scrollHeight); });
          await page.waitForTimeout(300); await page.screenshot({ path: f("-end") });
        }
        console.log(app, s.name, C.tag);
      }
      await ctx.close();
    }
    srv.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
