// Before/after screenshots for the Leaflitter polish pass (412x915, DPR 2, browser preview with sample colonies):
// node apps/isopod/scripts/build.js && node docs/design/isopod-polish/capture.js <before|after>
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");
const www = path.join(__dirname, "../../../apps/isopod/www/index.html");
const out = path.join(__dirname, process.argv[2] || "after");
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const shot = async (name, { width = 412, height = 915, big = false, empty = false, full = false } = {}, steps) => {
    const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    await p.addInitScript(() => { localStorage.clear(); });
    await p.goto("file://" + www); await p.waitForTimeout(400);
    if (big) await p.addStyleTag({ content: "html, body { font-size: 20.8px !important; } isopod-room-card { font-size: 20.8px; }" });
    if (!empty) {
      await p.evaluate(async () => {
        await IsoApp.samples();
        const run = (d) => IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: d });
        await run({ species: "Rubber Ducky", event: "Misted & Fed", date: new Date(Date.now() - 9 * 864e5).toISOString().slice(0, 10) });
        await run({ species: "Powder Orange", event: "Mold / Mites", note: "Grain mites on the food dish" });
        await run({ species: "Dairy Cow", event: "Count Update", quantity: "55" });
      });
    }
    await p.waitForTimeout(300);
    if (steps) await steps(p);
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(out, `${name}.png`), fullPage: full });
    await p.close();
  };
  const sr = (p, sel) => p.locator(`isopod-room-card >> ${sel}`).first().click();
  await shot("01-first-run", { empty: true });
  await shot("02-colonies");
  await shot("03-colony-page", {}, (p) => sr(p, '[data-open="Dairy Cow"]'));
  await shot("04-log-sheet", {}, (p) => sr(p, "#isofab"));
  await shot("05-today", {}, (p) => sr(p, '[data-tab="today"]'));
  await shot("06-log", {}, (p) => sr(p, '[data-tab="log"]'));
  await shot("07-money", {}, (p) => sr(p, '[data-tab="money"]'));
  await shot("08-more", { full: true }, (p) => sr(p, '[data-tab="more"]'));
  await shot("09-add-species", {}, (p) => sr(p, "#addbtn"));
  await shot("10-colonies-130pct-text", { big: true });
  await shot("11-today-empty", { empty: true }, (p) => sr(p, '[data-tab="today"]'));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
