// Renders scripts/feature-graphic.html to store/feature-graphic.png (1024x500), the Google Play feature graphic.
// Usage: node scripts/feature-graphic.js [out.png]. Play wants JPEG or 24-bit PNG without alpha: the page is fully
// opaque, so the screenshot has no see-through pixels; check with `file store/feature-graphic.png` if in doubt.
const path = require("path");
const { chromium } = require("playwright");

(async () => {
  const out = path.resolve(process.argv[2] || path.join(__dirname, "..", "store", "feature-graphic.png"));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
    await page.goto("file://" + path.join(__dirname, "feature-graphic.html"));
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: out, omitBackground: false, clip: { x: 0, y: 0, width: 1024, height: 500 } });
    console.log(`wrote ${out}`);
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
