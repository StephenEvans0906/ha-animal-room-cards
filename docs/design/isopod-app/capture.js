// Screenshots of the Isopod app (browser preview of apps/isopod/www with sample colonies), at phone size and DPR 2:
// node apps/isopod/scripts/build.js && node docs/design/isopod-app/capture.js
const { chromium } = require("playwright");
const path = require("path");
const www = path.join(__dirname, "../../../apps/isopod/www/index.html"), out = __dirname;
(async () => {
  const b = await chromium.launch();
  const shot = async (name, { width = 412, height = 915, big = false } = {}, steps) => {
    const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    await p.addInitScript(() => { localStorage.clear(); });
    await p.goto("file://" + www); await p.waitForTimeout(400);
    if (big) await p.addStyleTag({ content: "html, body { font-size: 20.8px !important; } isopod-room-card { font-size: 20.8px; }" });
    await p.evaluate(async () => {
      await IsoApp.samples();
      const run = (d) => IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: d });
      await run({ species: "Rubber Ducky", event: "Misted & Fed", date: new Date(Date.now() - 9 * 864e5).toISOString().slice(0, 10) });
      await run({ species: "Powder Orange", event: "Mold / Mites", note: "Grain mites on the food dish" });
      await run({ species: "Dairy Cow", event: "Count Update", quantity: "55" });
    });
    await p.waitForTimeout(300);
    if (steps) await steps(p);
    await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(out, `${name}.png`) });
    await p.close();
  };
  const sr = (p, sel) => p.locator(`isopod-room-card >> ${sel}`).first().click();
  await shot("1-colonies");
  await shot("2-log-sheet", {}, (p) => sr(p, "#isofab"));
  await shot("3-colony-page", {}, (p) => sr(p, '[data-open="Dairy Cow"]'));
  await shot("4-today", {}, (p) => sr(p, '[data-tab="today"]'));
  await shot("5-log", {}, (p) => sr(p, '[data-tab="log"]'));
  await shot("6-money", {}, (p) => sr(p, '[data-tab="money"]'));
  await shot("7-more", {}, (p) => sr(p, '[data-tab="more"]'));
  await shot("8-add-species", {}, (p) => sr(p, '#addbtn'));
  await shot("9-colonies-130pct-text", { big: true });
  await shot("10-today-130pct-text", { big: true }, (p) => sr(p, '[data-tab="today"]'));
  await shot("11-fold-open-colonies", { width: 884, height: 1104 });
  await shot("12-small-phone-360", { width: 360, height: 740 }, (p) => sr(p, '[data-open="Rubber Ducky"]'));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
