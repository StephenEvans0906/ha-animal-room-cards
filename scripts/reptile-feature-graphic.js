// Renders scripts/reptile-feature-graphic.html to the Reptile app's store art:
//   store/reptile/feature-graphic.png (1024x500) and store/reptile/icon-512.png (512x512, placeholder icon).
// Usage: node scripts/reptile-feature-graphic.js. Both pages are fully opaque, so the PNGs have no see-through pixels
// (Play wants 24-bit PNG without alpha for the feature graphic; check with `file`).
const path = require("path");
const { chromium } = require("playwright");

const OUT = path.join(__dirname, "..", "store", "reptile");
const JOBS = [["graphic", 1024, 500, "feature-graphic.png"], ["icon", 512, 512, "icon-512.png"]];

(async () => {
  const browser = await chromium.launch();
  try {
    for (const [mode, width, height, file] of JOBS) {
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
      await page.goto("file://" + path.join(__dirname, "reptile-feature-graphic.html") + "#" + mode);
      await page.waitForLoadState("networkidle");
      await page.screenshot({ path: path.join(OUT, file), omitBackground: false, clip: { x: 0, y: 0, width, height } });
      console.log("wrote store/reptile/" + file);
      await page.close();
    }
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
