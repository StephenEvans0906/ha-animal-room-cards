// Corkbark merge check (polish + care guide) at 412x915: Animals, a ball python (prey %, growth, sheds, payday,
// care guide button), a frog (humidity targets, no weights or prey %), Today (payday feeding, quarantine last), the
// Care Guide list and a species page, Add An Animal with the guide's suggestion, and More. Forest-green theme (Dec 2026).
// Run: node docs/design/corkbark-merge/capture.js   (seed from docs/design/corkbark-polish/capture.js, plus guide data)
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs");
const { seed, ANIMALS } = require("../corkbark-polish/capture.js");
const ROOT = path.join(__dirname, "..", "..", "..");
const APP = "file://" + path.join(ROOT, "apps", "reptile", "www", "index.html");
const OUT = __dirname;
const NOW = "2026-12-24T10:00:00";
const extra = {
  Pip: { stage: "juv", guide: "ball-python", group: "snake", sched: "payday", tgt: { tDay: [76, 90], tNight: [72, 78], bask: [88, 92], rhDay: [50, 60] } },
  Bowser: { stage: "adult", guide: "ball-python", sched: "payday" },
  Cali: { qSince: "2026-12-04", qDays: 60 },
  Azul: { guide: "blue-poison-dart-frog", group: "amphibian", feedMode: "log", trackWeight: false, tgt: { tDay: [72, 80], tNight: [65, 72], rhDay: [80, 100], rhNight: [90, 100] } },
};
function after(ex) {
  const db = window.__reptile.db;
  db.settings.payday = "2026-12-18"; db.settings.payEvery = 14;
  db.lists.freezer.forEach((f) => { const d = JSON.parse(f.description); d.grams = { pinkies: 3, fuzzies: 6, small_hoppers: 9, small_rats: 50, weaned_rats: 30 }[d.id] || null; f.description = JSON.stringify(d); });
  db.lists.animals.forEach((it) => { const x = ex[it.summary]; if (!x) return; const d = JSON.parse(it.description); Object.assign(d, x); it.description = JSON.stringify(d); });
  return db.save();
}
async function main() {
  const browser = await chromium.launch();
  const shoot = async (name, fn, { full = false } = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, colorScheme: "dark", timezoneId: "America/Phoenix" });
    const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
    await page.clock.setFixedTime(new Date(NOW));
    await page.goto(APP); await page.waitForTimeout(250);
    await page.evaluate((a) => { window.__seedAnimals = a; }, ANIMALS); await page.evaluate(seed); await page.evaluate(after, extra);
    await page.reload(); await page.waitForTimeout(300);
    const tap = async (s) => { await page.click(s); await page.waitForTimeout(250); };
    await fn(page, tap);
    await page.waitForTimeout(400);
    await page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden"); });
    await page.screenshot({ path: path.join(OUT, name + ".png"), fullPage: full });
    if (errs.length) { console.log(name, "ERRORS", errs); process.exitCode = 1; }
    await ctx.close(); console.log("wrote", name);
  };
  const id = (n) => `[data-act="animal"][data-id="${n}"]`;
  await shoot("01-animals", async () => {});
  await shoot("02-ball-python", async (p, tap) => { await tap(id("pip")); });
  await shoot("02b-ball-python-full", async (p, tap) => { await tap(id("pip")); }, { full: true });
  await shoot("03-frog", async (p, tap) => { await tap(id("azul")); });
  await shoot("03b-frog-full", async (p, tap) => { await tap(id("azul")); }, { full: true });
  await shoot("04-today", async (p, tap) => { await tap('[data-act="tab"][data-t="today"]'); }, { full: true });
  await shoot("05-care-guide", async (p, tap) => { await tap('[data-act="tab"][data-t="more"]'); await tap('[data-act="more:guide"]'); await p.waitForTimeout(500); });
  await shoot("06-guide-species", async (p, tap) => { await tap('[data-act="tab"][data-t="more"]'); await tap('[data-act="more:guide"]'); await p.waitForTimeout(500); await tap('[data-act="gshow"][data-id="ball-python"]'); });
  await shoot("07-add-animal-suggest", async (p, tap) => { await tap('.appbar [data-act="addanimal"]'); await p.fill("#a_species", "whites tree frog"); await p.waitForTimeout(600); await p.evaluate(() => document.activeElement && document.activeElement.blur()); });
  await shoot("08-add-animal-filled", async (p, tap) => { await tap('.appbar [data-act="addanimal"]'); await p.fill("#a_species", "whites tree frog"); await p.waitForTimeout(600); await tap('#a_sugg [data-act="guse"]'); await p.evaluate(() => { document.activeElement && document.activeElement.blur(); const t = document.getElementById("a_tgts"); if (t) t.scrollIntoView({ block: "start" }); }); });
  await shoot("09-settings", async (p, tap) => { await tap('[data-act="tab"][data-t="more"]'); await tap('[data-act="more:settings"]'); }, { full: true });
  await shoot("10-more", async (p, tap) => { await tap('[data-act="tab"][data-t="more"]'); }, { full: true });
  await browser.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
