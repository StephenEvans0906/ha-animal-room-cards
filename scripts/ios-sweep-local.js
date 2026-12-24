// The iPhone screen sweep in Chromium, for a quick look before spending Mac minutes (the real one: app/ios/scripts/sweep.sh).
// Runs app/ios/scripts/sweep-page.js on the made-up tanks of scripts/store-shots.js at an iPhone SE's size (375x667, status bar
// 20) and a Pro Max's (440x956, Dynamic Island 62, home indicator 34), each at the usual text size and at AX3 (150%, the most
// the iPhone build gives the page: CapacitorView.swift). No keyboard here. Pictures and find.json land in OUT.
//   node scripts/ios-sweep-local.js <out> [scene names...]
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const S = require("./store-shots.js");
const OUT = process.argv[2] || path.join(require("os").tmpdir(), "ios-sweep");
const ONLY = process.argv.slice(3);
const PAGE = fs.readFileSync(path.join(__dirname, "../app/ios/scripts/sweep-page.js"), "utf8");
const PHONES = [{ tag: "se", width: 375, height: 667, t: 20, b: 0 }, { tag: "max", width: 440, height: 956, t: 62, b: 34 }];
(async () => {
  const srv = await S.serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch();
  const report = {};
  try {
    for (const ph of PHONES) for (const k of [1, 1.5]) {
      const tag = `${ph.tag}-${k === 1 ? "default" : "ax3"}`, dir = path.join(OUT, tag); fs.mkdirSync(dir, { recursive: true });
      const h = await S.openApp({ newContext: (o) => b.newContext({ ...o, viewport: { width: ph.width, height: ph.height }, deviceScaleFactor: 1 }) }, url, {});
      const p = h.page;
      await p.evaluate(({ ph, k, ONLY }) => {
        window.__siphonInsets = { t: ph.t, b: ph.b, l: 0, r: 0 };
        const s = document.documentElement.style; s.setProperty("--sat", ph.t + "px"); s.setProperty("--sab", ph.b + "px"); s.webkitTextSizeAdjust = k * 100 + "%"; s.textSizeAdjust = k * 100 + "%";
        window.dispatchEvent(new Event("siphon-insets")); window.dispatchEvent(new Event("resize"));
        if (ONLY.length) window.__sweepOnly = ONLY;
        window.__shotHold = 20000;
        window.Capacitor.Plugins.NativePurchases = {};
        if (window.SiphonPro && !window.SiphonPro.reason) window.SiphonPro.reason = "local";
      }, { ph, k, ONLY });
      await p.addScriptTag({ content: PAGE });
      const files = () => p.evaluate(() => window.__sweepFiles || {});
      const found = [];
      for (let n = 0; ; n++) {
        let f;
        for (let t = 0; t < 400; t++) { f = await files(); if (f["ready-" + n] || f.done || f.failed) break; await p.waitForTimeout(100); }
        if (!f["ready-" + n]) { if (f.failed) found.push({ name: "failed", issues: [f.failed] }); break; }
        const r = JSON.parse(f["ready-" + n]);
        await p.screenshot({ path: path.join(dir, `${String(n).padStart(2, "0")}-${r.name}.png`) });
        await p.evaluate((n) => { window.__sweepFiles["go-" + n] = "ok"; }, n);
        for (let t = 0; t < 100; t++) { f = await files(); if (f["find-" + n]) break; await p.waitForTimeout(100); }
        if (f["find-" + n]) found.push(JSON.parse(f["find-" + n]));
      }
      fs.writeFileSync(path.join(dir, "find.json"), JSON.stringify(found, null, 1));
      report[tag] = found.filter((x) => x.issues && x.issues.length).map((x) => `${x.name}: ${x.issues.join(" | ")}`);
      await h.ctx.close();
    }
  } finally { await b.close(); srv.close(); }
  for (const [t, l] of Object.entries(report)) { console.log(`== ${t}`); l.forEach((x) => console.log("  " + x)); }
})().catch((e) => { console.error(e); process.exit(1); });
