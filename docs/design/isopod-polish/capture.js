// Before/after screenshots for the Leaflitter polish pass (412x915, DPR 2, browser preview with sample colonies):
// node apps/isopod/scripts/build.js && node docs/design/isopod-polish/capture.js <before|after>
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");
const www = path.join(__dirname, "../../../apps/isopod/www/index.html");
const out = path.join(__dirname, process.argv[2] || "after");
fs.mkdirSync(out, { recursive: true });
if (process.argv[3] !== "tools") (async () => {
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
// breeder tools (after only): node docs/design/isopod-polish/capture.js after tools
if (process.argv[3] === "tools") (async () => {
  const b = await chromium.launch();
  const shot = async (name, steps) => {
    const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
    await p.addInitScript(() => { localStorage.clear(); });
    await p.goto("file://" + www); await p.waitForTimeout(400);
    await p.evaluate(async () => {
      await IsoApp.samples();
      const run = (s, d) => IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: s, service_data: d });
      for (let i = 1; i <= 4; i++) await run("isopod_add", { species: `Dairy Cow (Line B) #${i}`, count: "25" });
      await run("isopod_add", { species: "Zebra", count: "40" });
      await run("isopod_log", { species: "Zebra", event: "Sold", quantity: "12", price: "60", buyer: "Reptile Expo", cat: "Isopods" });
      await run("isopod_log", { species: "Dairy Cow (Line B) #2", event: "Sold", quantity: "5", price: "25", buyer: "Reptile Expo", cat: "Isopods" });
      document.getElementById("toast").classList.add("hidden");
    });
    await p.waitForTimeout(300);
    await steps(p); await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(out, `${name}.png`) }); await p.close();
  };
  const sr = (p, sel) => p.locator(`isopod-room-card >> ${sel}`).first().click();
  const open = (t) => (p) => p.evaluate((t) => ARC.ISOBREED.open(document.querySelector("isopod-room-card"), t), t);
  await shot("12-breeder-colonies", async () => {});
  await shot("13-colony-tools", open("tools"));
  await shot("14-add-several-bins", async (p) => { await open("bulk")(p); await p.locator("isopod-room-card >> #bk_sp").fill("Orange Cream"); await p.locator("isopod-room-card >> #bk_line").fill("F2"); await p.locator("isopod-room-card >> #bk_n").fill("6"); });
  await shot("15-split-into-new-bins", async (p) => { await open("split")(p); await p.locator("isopod-room-card >> #sp_n").fill("2"); await p.locator("isopod-room-card >> #sp_each").fill("8"); });
  await shot("16-cull-or-sell-out", open("cull"));
  await shot("17-sales-log", open("sales"));
  await shot("18-list-view", async (p) => { await open("tools")(p); await sr(p, "#isoview"); await p.evaluate(() => document.getElementById("toast").classList.add("hidden")); });
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
