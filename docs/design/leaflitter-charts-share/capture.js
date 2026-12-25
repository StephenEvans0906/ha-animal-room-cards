// Screenshots for Leaflitter's colony charts, Breeder Money, Could Split Soon and Share Colony (412x915, DPR 2, browser
// preview with backdated colonies): node apps/isopod/scripts/build.js && node docs/design/leaflitter-charts-share/capture.js
const { chromium } = require("playwright");
const path = require("path");
const www = path.join(__dirname, "../../../apps/isopod/www/index.html");
const out = __dirname;
(async () => {
  const b = await chromium.launch();
  const shot = async (name, steps, { full = false } = {}) => {
    const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
    await p.addInitScript(() => { localStorage.clear(); });
    await p.goto("file://" + www); await p.waitForTimeout(500);
    await p.evaluate(async () => {
      const st = IsoApp.store, day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
      const run = (svc, d, ago) => IsoScripts.runScript(st, svc, d, { now: Date.now() - ago * 864e5, today: day(ago) });
      await run("isopod_add", { species: "Dairy Cow", count: "40", starterPrice: "45" }, 300);
      await run("isopod_log", { species: "Dairy Cow", event: "Mancae Spotted" }, 240);
      await run("isopod_log", { species: "Dairy Cow", event: "Count Update", quantity: "70" }, 200);
      await run("isopod_log", { species: "Dairy Cow", event: "Sold", quantity: "15", price: "60", buyer: "Local Expo" }, 150);
      await run("isopod_log", { species: "Dairy Cow", event: "Count Update", quantity: "65" }, 100);
      await run("isopod_log", { species: "Dairy Cow", event: "Loss", quantity: "5" }, 80);
      await run("isopod_log", { species: "Dairy Cow", event: "Count Update", quantity: "150" }, 12);
      await run("isopod_add", { species: "Rubber Ducky", count: "12", starterPrice: "90" }, 200);
      await run("isopod_log", { species: "Rubber Ducky", event: "Count Update", quantity: "30" }, 60);
      await run("isopod_log", { species: "Rubber Ducky", event: "Sold", quantity: "4", price: "80", buyer: "Sam", fee: "6" }, 20);
      await run("isopod_add", { species: "Temperate White Springtails", count: "200" }, 120);
      await run("isopod_log", { species: "Temperate White Springtails", event: "Count Update", quantity: "600" }, 10);
      await run("isopod_log", { species: "", event: "Bought", what: "Oak Leaf Litter", price: "18", cat: "Supplies" }, 90);
      const sp = st.lists.tanks.find((x) => x.summary === "Temperate White Springtails"), d = JSON.parse(sp.description); d.kind = "springtail"; sp.description = JSON.stringify(d);
      // a photo for Dairy Cow (portrait, so the whole-photo letterbox shows)
      const c = document.createElement("canvas"); c.width = 600; c.height = 800; const g = c.getContext("2d");
      const gr = g.createLinearGradient(0, 0, 600, 800); gr.addColorStop(0, "#6b4a2b"); gr.addColorStop(1, "#2a1a0e"); g.fillStyle = gr; g.fillRect(0, 0, 600, 800);
      for (let i = 0; i < 40; i++) { g.fillStyle = `hsl(${25 + (i % 5) * 6},45%,${22 + (i % 7) * 4}%)`; g.beginPath(); g.ellipse((i * 137) % 600, (i * 211) % 800, 60, 24, i, 0, 7); g.fill(); }
      for (const [x, y, r] of [[300, 380, 0.3], [200, 560, -0.5], [420, 600, 1]]) { g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = "#f2efe6"; g.beginPath(); g.ellipse(0, 0, 70, 38, 0, 0, 7); g.fill(); g.fillStyle = "#222"; for (let k = -3; k <= 3; k++) { g.beginPath(); g.ellipse(k * 16, 0, 6, 22, 0, 0, 7); g.fill(); } g.restore(); }
      const id = JSON.parse(st.lists.tanks.find((x) => x.summary === "Dairy Cow").description).id;
      try { await ARC.photos.add(`tank:iso-${String(id).replace(/:/g, "_")}`, c.toDataURL("image/jpeg", 0.85)); } catch (e) { console.log("photo", e); }
      IsoApp.local.notify();
    });
    await p.waitForTimeout(400);
    if (steps) await steps(p);
    await p.waitForTimeout(500);
    await p.screenshot({ path: path.join(out, `${name}.png`), fullPage: full });
    await p.close();
  };
  const sr = (p, sel) => p.locator(`isopod-room-card >> ${sel}`).first().click();
  const scrollTo = (p, sel) => p.evaluate((s) => { const el = document.querySelector("isopod-room-card").shadowRoot.querySelector(s); if (el) el.scrollIntoView({ block: "start" }); }, sel);
  await shot("01-colony-chart-split", async (p) => { await sr(p, '[data-open="Dairy Cow"]'); await p.waitForTimeout(300); await scrollTo(p, "#isochbin"); await p.evaluate(() => { const m = document.querySelector("isopod-room-card").shadowRoot.querySelector(".modal"); if (m) m.scrollTop -= 60; }); });
  await shot("02-colonies-room-row", null);
  await shot("03-room-over-time", (p) => sr(p, "#isochroom"));
  await shot("04-breeder-money", async (p) => { await sr(p, '[data-tab="money"]'); await sr(p, "#isochmoney"); });
  await shot("05-breeder-money-empty", async (p) => { await p.evaluate(() => { IsoApp.store.lists.log = IsoApp.store.lists.log.filter((x) => !/"Sold"/.test(x.description)); IsoApp.local.notify(); }); await p.waitForTimeout(200); await sr(p, '[data-tab="money"]'); await sr(p, "#isochmoney"); });
  await shot("06-share-square", async (p) => { await sr(p, '[data-open="Dairy Cow"]'); await sr(p, "#editbtn"); await p.locator("isopod-room-card >> #ed_binsize").fill("32 qt"); await sr(p, "#edsave"); await p.waitForTimeout(400); await sr(p, "#isochshare"); await p.waitForTimeout(800); });
  await shot("09-edit-bin-size", async (p) => { await sr(p, '[data-open="Dairy Cow"]'); await sr(p, "#editbtn"); await p.locator("isopod-room-card >> #ed_binsize").fill("32 qt"); await scrollTo(p, "#ed_binsize"); });
  await shot("07-share-story-no-count", async (p) => { await sr(p, '[data-open="Dairy Cow"]'); await sr(p, "#isochshare"); await p.waitForTimeout(800); await sr(p, '[data-isochlay="story"]'); await sr(p, "#isochcount"); });
  // the full-size images, as they would be shared
  const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  await p.goto("file://" + www); await p.waitForTimeout(500);
  for (const layout of ["square", "story"]) {
    const url = await p.evaluate(async (layout) => {
      const c = document.createElement("canvas"); c.width = 600; c.height = 800; const g = c.getContext("2d"); g.fillStyle = "#5a3d22"; g.fillRect(0, 0, 600, 800); g.fillStyle = "#f2efe6"; g.beginPath(); g.ellipse(300, 400, 160, 90, 0.4, 0, 7); g.fill(); g.fillStyle = "#222"; for (let k = -4; k <= 4; k++) { g.beginPath(); g.ellipse(300 + k * 30, 400 + k * 12, 12, 50, 0.4, 0, 7); g.fill(); }
      const F = { name: "Dairy Cow #2", species: "Porcellio Laevis · Dairy Cow", sci: "Porcellio laevis", count: 150, started: "2025-03-10", bred: "2025-06-01", photo: c.toDataURL("image/jpeg", 0.9) };
      return (await ARC.ISOCHARTS.png(F, { layout, size: "32 qt" })).dataUrl;
    }, layout);
    require("fs").writeFileSync(path.join(out, `08-image-${layout}.png`), Buffer.from(url.split(",")[1], "base64"));
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
