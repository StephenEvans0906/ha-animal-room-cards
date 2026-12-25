// First five minutes on a fresh install of Corkbark and Leaflitter, at phone size (412 × 915, DPR 2).
// node apps/reptile/scripts/configure.js && node apps/isopod/scripts/build.js && node docs/design/roomapps-first5/capture.js <before|after>
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "../../..");
const label = process.argv[2] || "after";
const out = path.join(__dirname, label);
fs.mkdirSync(out, { recursive: true });
const CORK = "file://" + path.join(ROOT, "apps/reptile/www/index.html");
const LEAF = "file://" + path.join(ROOT, "apps/isopod/www/index.html");
(async () => {
  const b = await chromium.launch();
  const shot = async (url, name, steps) => {
    const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
    await p.addInitScript(() => { if (!sessionStorage.getItem("kept")) { localStorage.clear(); sessionStorage.setItem("kept", "1"); } });
    await p.goto(url); await p.waitForTimeout(500);
    try { if (steps) await steps(p); } catch (e) { console.log(`${name}: ${e.message.split("\n")[0]}`); }
    await p.waitForTimeout(350);
    await p.screenshot({ path: path.join(out, `${name}.png`) });
    await p.close();
  };
  // Corkbark
  const c = (p, sel) => p.click(sel, { timeout: 2000 });
  const corkAdd = async (p) => { await c(p, '[data-act="addanimal"]'); await p.fill("#a_name", "Mango"); await p.fill("#a_species", "Leopard Gecko"); await p.waitForTimeout(400); const s = await p.$('#a_sugg button'); if (s) await s.click(); await c(p, '[data-act="save"]'); await p.waitForTimeout(400); };
  await shot(CORK, "cork-1-first-screen");
  await shot(CORK, "cork-2-add-sheet", (p) => c(p, '[data-act="addanimal"]'));
  await shot(CORK, "cork-3-after-first-add", corkAdd);
  await shot(CORK, "cork-4-today-after-add", async (p) => { await corkAdd(p); await c(p, '.nav [data-t="today"]'); });
  for (const t of ["today", "log", "money", "more"]) await shot(CORK, `cork-5-empty-${t}`, (p) => c(p, `.nav [data-t="${t}"]`));
  await shot(CORK, "cork-6-samples", async (p) => { await c(p, '[data-act="samples"]'); });
  await shot(CORK, "cork-7-samples-today", async (p) => { await c(p, '[data-act="samples"]'); await c(p, '.nav [data-t="today"]'); });
  // Leaflitter
  const l = (p, sel) => p.locator(`isopod-room-card >> ${sel}`).first().click({ timeout: 2000 });
  const leafAdd = async (p) => { await l(p, "#addbtn"); await p.locator("isopod-room-card >> #newname").fill("Rubber Ducky"); await p.waitForTimeout(400); const g = p.locator("isopod-room-card >> [data-gadd]").first(); if (await g.count()) await g.click(); await l(p, "#addgo"); await p.waitForTimeout(600); };
  await shot(LEAF, "leaf-1-first-screen");
  await shot(LEAF, "leaf-2-add-sheet", (p) => l(p, "#addbtn"));
  await shot(LEAF, "leaf-3-after-first-add", leafAdd);
  for (const t of ["today", "log", "money", "more"]) await shot(LEAF, `leaf-5-empty-${t}`, (p) => l(p, `[data-tab="${t}"]`));
  await shot(LEAF, "leaf-6-samples", (p) => l(p, `[data-app="samples"]`));
  await shot(LEAF, "leaf-7-samples-today", async (p) => { await l(p, `[data-app="samples"]`); await p.waitForTimeout(600); await l(p, `[data-tab="today"]`); });
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
