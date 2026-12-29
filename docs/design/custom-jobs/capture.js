// Add A Job pictures (docs/design/custom-jobs/*.png): each app's item page with its Jobs, the Add A Job form, Today with
// a job due, and the form at 360 px wide with 200% text. Real apps, sample data, a job added through the form.
//   node docs/design/custom-jobs/capture.js   (playwright; Corkbark's configure.js and Leaflitter's build.js run first)
// Reuses the phone-conditions sweep's phone shell (scripts/phone-sweep-rooms.js) for Corkbark and Leaflitter.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), http = require("http"), cp = require("child_process");
const ROOT = path.join(__dirname, "../../.."), OUT = __dirname;
const src = fs.readFileSync(path.join(ROOT, "scripts/phone-sweep-rooms.js"), "utf8");
const { INIT, AUDIT } = new Function(src.slice(src.indexOf("const INIT"), src.indexOf("// ---------- the app scenes")) + "; return { INIT, AUDIT };")();
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2" };
// (Siphon's app/www asks for its card files under /card/, as app/scripts/copy-card.js puts them)
const serve = (WWW, cards) => new Promise((res) => { const s = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split("?")[0]); if (u.endsWith("/")) u += "index.html"; if (u === "/build.json") { r.writeHead(200, { "content-type": "application/json" }); return r.end('{"number":1,"commit":"0000000","date":"2026-12-29"}'); } const p = cards && u.startsWith("/card/") ? path.join(ROOT, u === "/card/appkit.js" ? "apps/shared/appkit.js" : "cards/" + path.basename(u)) : path.join(WWW, u); if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); }); s.listen(0, "127.0.0.1", () => res(s)); });
const BIG = "html{-webkit-text-size-adjust:200%;text-size-adjust:200%}";
const APPS = [
  // [app, www, build, item, open the item, the add button, Today]
  ["siphon", "app/www", null, "tank", "[data-tank]", "[data-jobadd]", "[data-tab=today], [data-apptab=today]"],
  ["corkbark", "apps/reptile/www", "apps/reptile/scripts/configure.js", "animal", "[data-act=animal]", "[data-act=jobadd]", "[data-act=tab][data-t=today]"],
  ["leaflitter", "apps/isopod/www", "apps/isopod/scripts/build.js", "colony", "[data-open]", "[data-jobadd]", "[data-tab=today]"],
];
const SAMPLES = { corkbark: "[data-act=samples]", leaflitter: "[data-app=samples]" };
(async () => {
  const browser = await chromium.launch();
  for (const [app, www, build, item, openSel, addSel, todaySel] of APPS) {
    if (build) cp.execFileSync(process.execPath, [path.join(ROOT, build)], { stdio: "ignore" });
    const srv = await serve(path.join(ROOT, www), app === "siphon"), url = `http://127.0.0.1:${srv.address().port}/index.html`;
    for (const big of [false, true]) {
      const C = big ? { tag: "360", width: 360, height: 740, t: 24, b: 48, l: 0, r: 0 } : { tag: "412", width: 412, height: 915, t: 32, b: 24, l: 0, r: 0 };
      const ctx = await browser.newContext({ viewport: { width: C.width, height: C.height }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, timezoneId: "America/Phoenix", locale: "en-US" });
      await ctx.addInitScript(`window.__sweepCond = ${JSON.stringify(C)};`); await ctx.addInitScript(INIT); await ctx.addInitScript(AUDIT);
      const page = await ctx.newPage(), errs = [];
      page.on("pageerror", (e) => errs.push(e.message));
      const wait = (ms = 300) => page.waitForTimeout(ms);
      const tap = (sel, text) => page.evaluate(([sel, text]) => { const els = window.__sweepDeep(sel).filter((e) => e.getBoundingClientRect().height > 0 && (!text || (e.textContent || "").includes(text))); if (!els.length) return false; els[0].scrollIntoView({ block: "center" }); els[0].click(); return true; }, [sel, text || ""]);
      const fill = (id, v) => page.evaluate(([id, v]) => { const e = window.__sweepDeep(`#${id}`)[0]; if (!e) return false; e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); return true; }, [id, v]);
      const toTop = () => page.evaluate(() => { const e = window.__sweepScroller && window.__sweepScroller(); if (e) e.scrollTop = 0; window.scrollTo(0, 0); });
      const show = (sel) => page.evaluate((sel) => { const e = window.__sweepDeep(sel)[0]; if (e) e.scrollIntoView({ block: "center" }); return !!e; }, sel);
      const hideToast = () => page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden"); });
      const shot = async (name) => { await wait(350); await page.screenshot({ path: path.join(OUT, `${app}-${name}.png`) }); console.log("wrote", `${app}-${name}.png`); };
      await page.goto(url); await page.evaluate(() => localStorage.clear()); await page.goto(url); await wait(900);
      if (big) await page.addStyleTag({ content: BIG });
      // (Siphon: Try Sample Tanks is the app's siphon-samples event)
      if (app === "siphon") { await page.evaluate(() => { localStorage.setItem("fishroom/pref.tipsSeen", "1"); document.dispatchEvent(new Event("siphon-samples")); }); await wait(1500); }
      else await tap(SAMPLES[app]);
      await wait(900);
      if (app === "siphon") await page.evaluate(() => { const c = document.querySelector("fish-room-card"); c.appTab && c.appTab("tanks"); c._state.open = c._model().tanks.filter((t) => !t.archived && !t.planned)[0].uid; c._render(); });
      else await tap(openSel);
      await wait(600);
      if (process.env.DEBUG) console.log(await page.evaluate(() => window.__sweepDeep("[data-open], [data-jobadd]").map((e) => e.tagName + ":" + (e.dataset.open || "add") + ":" + e.getBoundingClientRect().height).slice(0, 12).join(" | ")));
      // the Add A Job form, filled in
      if (!(await tap(addSel))) throw new Error(`${app}: no Add A Job button`);
      await wait(500);
      await fill("jb_name", app === "corkbark" ? "Replace UVB Bulb" : app === "leaflitter" ? "Swap Leaf Litter" : "Clean Glass");
      await fill("jb_rep", app === "corkbark" ? "m" : "w");
      await fill("jb_n", app === "corkbark" ? "6" : "2");
      await fill("jb_start", "2026-12-20");
      await fill("jb_note", app === "corkbark" ? "T5 HO 12%, 22 inch" : app === "leaflitter" ? "Oak and magnolia from the bag in the garage" : "Magnetic cleaner, then the front corners by hand");
      await show("#jb_name"); await hideToast();
      await shot(big ? "add-job-360-big-text" : "add-job");
      if (big) { await ctx.close(); continue; }
      await tap(app === "corkbark" ? "[data-act=save]" : "#jbsave"); await wait(700);
      await shot("added-toast");
      // a Just Once job too, so the page shows both kinds
      await tap(addSel); await wait(400);
      await fill("jb_name", app === "corkbark" ? "Deep Clean Enclosure" : app === "leaflitter" ? "Check For Mites" : "Replace Air Stone");
      await fill("jb_rep", "once"); await fill("jb_start", "2027-01-03");
      await tap(app === "corkbark" ? "[data-act=save]" : "#jbsave"); await wait(700); await hideToast();
      await show(".cj-list"); await shot(`${item}-jobs`);
      // Edit Job (Pause and Delete at its foot)
      await tap(app === "corkbark" ? "[data-act=jobedit]" : "[data-jobedit]"); await wait(500);
      await page.evaluate(() => { const e = window.__sweepDeep(".cj-more")[0]; if (e) e.scrollIntoView({ block: "end" }); });
      await shot("edit-job");
      await page.evaluate(() => { const b = window.__sweepDeep("[data-act=close], #jbcancel")[0]; if (b) b.click(); }); await wait(400);
      // Today: the job is due (overdue since Dec 26)
      if (app === "siphon") await page.evaluate(() => { const c = document.querySelector("fish-room-card"); c._state.open = null; c._state.modal = null; c.appTab("today"); c._render(); });
      else { await page.evaluate(() => { for (const b of window.__sweepBacks || []) b({ canGoBack: false }); }); await wait(300); await tap(todaySel); }
      await wait(600); await hideToast(); await toTop();
      await show(".cj-row, [data-jobdo], [data-act=jobdone], .k-row");
      await page.evaluate(() => { const j = window.__sweepDeep("[data-jobdo], [data-act=jobdone]")[0] || window.__sweepDeep(".k-row").find((r) => /Clean Glass/.test(r.textContent)); if (j) j.scrollIntoView({ block: "center" }); });
      await shot("today");
      if (errs.length) console.error(app, "page errors:", errs.slice(0, 3));
      await ctx.close();
    }
    srv.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
