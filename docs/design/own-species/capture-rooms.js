// Your Own Species pictures for Corkbark and Leaflitter (docs/design/own-species/corkbark-*.png, leaflitter-*.png): the
// guide's search with no match, Add An Animal / Add Species with a name the guide doesn't have, the form (top and end),
// the saved species' guide page and the No Email App text with Copy at 360x740, and the form at 2x text (412x915).
//   node docs/design/own-species/capture-rooms.js
// Reuses the phone-conditions sweep's phone shell and sample data (scripts/phone-sweep-rooms.js, phone-sweep-scenes-*.js).
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), http = require("http"), cp = require("child_process");
const ROOT = path.join(__dirname, "../../.."), OUT = __dirname;
const src = fs.readFileSync(path.join(ROOT, "scripts/phone-sweep-rooms.js"), "utf8");
const { INIT, AUDIT } = new Function(src.slice(src.indexOf("const INIT"), src.indexOf("// ---------- the app scenes")) + "; return { INIT, AUDIT };")();
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2" };
const serve = (WWW) => new Promise((res) => { const s = http.createServer((q, r) => { const p = path.join(WWW, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html")); if (!p.startsWith(WWW) || !fs.existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "Content-Type": TYPES[path.extname(p)] || "application/octet-stream" }); r.end(fs.readFileSync(p)); }).listen(0, "127.0.0.1", () => res(s)); });
const CONDS = [{ tag: "360", width: 360, height: 740, t: 24, b: 48, l: 0, r: 0 }, { tag: "text2x", width: 412, height: 915, t: 32, b: 24, l: 0, r: 0, text: 2 }];
// (in the page: a tap on the first visible match, through shadow roots)
const TAP = `window.__osTap = (sel, text) => { const els = window.__sweepDeep(sel).filter((e) => e.getBoundingClientRect().height > 0 && (!text || (e.textContent || "").includes(text))); if (!els.length) throw new Error("no " + sel); els[0].click(); };
window.__osType = (sel, v) => { const el = window.__sweepDeep(sel)[0]; el.value = v; el.dispatchEvent(new Event("input", { bubbles: true, composed: true })); };
window.__osSet = (vals) => { for (const [id, v] of Object.entries(vals)) document.getElementById(id).value = v; };`;
const APPS = {
  corkbark: {
    www: "apps/reptile/www", build: "apps/reptile/scripts/configure.js",
    async guide(H) { await H.ev(() => { window.__osTap('[data-act="tab"][data-t="more"]'); }); await H.wait(300); await H.ev(() => window.__osTap('[data-act="more:guide"]')); await H.wait(700); },
    async noMatch(H) { await H.ev(() => { window.__osType("#g_q", "Cinder Ridge Kingsnake"); document.getElementById("g_q").scrollIntoView({ block: "start" }); }); await H.wait(300); },
    async open(H) { await H.ev(() => window.__osTap('#glist [data-act="ownadd"]')); await H.wait(400); },
    async fill(H) { await H.ev(() => { window.__osSet({ os_sci: "Lampropeltis sp.", os_day_lo: "78", os_day_hi: "86", os_night_lo: "70", os_night_hi: "75", os_rh_lo: "40", os_rh_hi: "60", os_len_lo: "36", os_len_hi: "48", os_feed_adult_lo: "7", os_feed_adult_hi: "10", os_note: "From a local breeder; calm once settled." }); window.__osTap('#ownspov [data-osset="g"][data-osv="Snake"]'); }); await H.wait(200); },
    async picker(H) { await H.ev(() => window.__osTap('[data-act="tab"][data-t="animals"]')); await H.wait(300); await H.ev(() => window.__osTap('[data-act="addanimal"]')); await H.wait(400); await H.ev(() => { document.getElementById("a_name").value = "Smudge"; window.__osType("#a_species", "Ember Spot Gecko"); }); await H.wait(700); await H.ev(() => { const b = document.getElementById("a_sugg"); b.scrollIntoView({ block: "center" }); }); await H.wait(200); },
  },
  leaflitter: {
    www: "apps/isopod/www", build: "apps/isopod/scripts/build.js",
    async guide(H) { await H.ev(() => window.__osTap('.iso-nav [data-tab="more"]')); await H.wait(300); await H.ev(() => window.__osTap("#guideopen")); await H.wait(700); },
    async noMatch(H) { await H.ev(() => { window.__osType("#gq", "Porcellio Emberline"); window.__sweepDeep("#gq")[0].scrollIntoView({ block: "start" }); }); await H.wait(300); },
    async open(H) { await H.ev(() => window.__osTap("#glist [data-ownadd]")); await H.wait(400); },
    async fill(H) { await H.ev(() => { window.__osSet({ os_sci: "Porcellio sp. Emberline", os_g: "Porcellio", os_t_lo: "68", os_t_hi: "82", os_grad: "Half damp, half dry", os_diet: "Leaf litter, vegetables, fish flakes", os_note: "From a local breeder." }); window.__osTap('#ownspov [data-osset="moist"][data-osv="medium"]'); window.__osTap('#ownspov [data-osset="breed"][data-osv="Moderate"]'); }); await H.wait(200); },
    async picker(H) { await H.ev(() => window.__osTap('.iso-nav [data-tab="colonies"]')); await H.wait(300); await H.ev(() => window.__osTap("#addbtn")); await H.wait(400); await H.ev(() => window.__osType("#newname", "Cubaris Lantern")); await H.wait(400); },
  },
};
(async () => {
  const browser = await chromium.launch();
  for (const [app, A] of Object.entries(APPS)) {
    cp.execFileSync(process.execPath, [path.join(ROOT, A.build)], { stdio: "ignore" });
    const srv = await serve(path.join(ROOT, A.www)), url = `http://127.0.0.1:${srv.address().port}/index.html`;
    const SC = require(path.join(ROOT, `scripts/phone-sweep-scenes-${app}.js`));
    for (const C of CONDS) {
      const ctx = await browser.newContext({ viewport: { width: C.width, height: C.height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      await ctx.addInitScript(`window.__sweepCond = ${JSON.stringify(C)};`); await ctx.addInitScript(INIT); await ctx.addInitScript(AUDIT); await ctx.addInitScript(TAP);
      // (no email app on this "phone": the text with Copy shows)
      await ctx.addInitScript("window.__openUrl = () => {}; window.__noDownload = true;");
      const page = await ctx.newPage();
      const H = { page, C, url, wait: (ms = 250) => page.waitForTimeout(ms), ev: (fn) => page.evaluate(fn),
        async tap(sel, text) { await page.evaluate(([s, t]) => window.__osTap(s, t), [sel, text || ""]); await page.waitForTimeout(300); },
        async has(sel, text) { return page.evaluate(([sel, text]) => window.__sweepDeep(sel).some((e) => e.getBoundingClientRect().height > 0 && (!text || (e.textContent || "").includes(text))), [sel, text || ""]); },
        async back() { await page.evaluate(() => window.__sweepBacks.forEach((f) => f({ canGoBack: false }))); await page.waitForTimeout(300); } };
      await page.goto(url); await page.evaluate(() => localStorage.clear()); await page.goto(url); await page.waitForTimeout(800);
      await SC.setup(H, "samples");
      if (C.text) await page.evaluate((k) => { const s = document.documentElement.style; s.webkitTextSizeAdjust = k * 100 + "%"; s.textSizeAdjust = k * 100 + "%"; }, C.text);
      const shot = (name) => page.screenshot({ path: path.join(OUT, `${app}-${name}-${C.tag}.png`) });
      const end = () => page.evaluate(() => { const o = document.getElementById("ownspov"); o.scrollTop = o.scrollHeight; });
      await A.guide(H); await A.noMatch(H); await SC.hideToast(H);
      if (!C.text) await shot("1-no-match");
      await A.open(H); await A.fill(H); await SC.hideToast(H);
      await shot("2-form"); await end(); await H.wait(200); await shot("3-form-end");
      if (C.text) { await ctx.close(); continue; }
      await page.evaluate(() => document.querySelector("#ownspov [data-ossave]").click()); await H.wait(600); await SC.hideToast(H);
      await shot("4-guide-page");
      await page.evaluate(() => { const b = window.__sweepDeep("[data-act=ownsugid], [data-ownsug]").filter((e) => e.getBoundingClientRect().height > 0); b[b.length - 1].click(); });
      await H.wait(1900); await SC.hideToast(H);
      await shot("5-no-email-app");
      await page.evaluate(() => { const o = document.getElementById("ownspov"); if (o) o.querySelector("[data-osclose]").click(); }); await H.wait(200);
      await H.back(); await H.back(); await H.wait(300);
      await A.picker(H); await SC.hideToast(H);
      await shot("6-picker");
      console.log(app, C.tag);
      await ctx.close();
    }
    srv.close();
  }
  await browser.close();
  console.log("ok");
})().catch((e) => { console.error(e); process.exit(1); });
