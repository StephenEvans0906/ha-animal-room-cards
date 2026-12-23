// Writes scripts/emulator/seed-backup.json: the made-up tanks of the store screenshots (scripts/store-shots.js steps(),
// dated around Sun Dec 20 2026 10:00), as a Siphon backup file. The emulator check restores it through the app's own
// Phone Data → Import File, sets the emulator's clock to that morning, and then checks the home screen widget.
// Run after changing steps() in store-shots.js:  node scripts/emulator/make-seed.js   (needs Playwright + Chromium)
const path = require("path"), fs = require("fs");
const { chromium } = require("playwright");
const shots = require("../store-shots.js");
const OUT = path.join(__dirname, "seed-backup.json");

async function make() {
  const srv = await shots.serve(), browser = await chromium.launch();
  try {
    const h = await shots.openApp(browser, `http://127.0.0.1:${srv.address().port}/`, { photos: false }); // (a backup without photos: the emulator restores the lists)
    const lists = await h.page.evaluate(() => {
      const f = window.__files, out = {};
      for (const k of ["tanks", "log", "supplies", "deleted"]) {
        const key = Object.keys(f).find((p) => p.replace(/^.*\//, "") === `${k}.json`);
        out[k] = key ? JSON.parse(f[key]) : [];
      }
      return out;
    });
    await h.ctx.close();
    // the same shape Export and the automatic backup write (app.js autoDoc), with a fixed date so the file is stable
    return { format: "fish-room-backup", version: 1, exported: new Date(shots.NOW).toISOString(), lists: { tanks: lists.tanks, log: lists.log, supplies: lists.supplies, notes: [], deleted: lists.deleted } };
  } finally { await browser.close(); srv.close(); }
}

module.exports = { make, OUT };
if (require.main === module) make().then((doc) => {
  fs.writeFileSync(OUT, JSON.stringify(doc, null, 1) + "\n");
  console.log(`wrote ${path.relative(process.cwd(), OUT)}: ${doc.lists.tanks.length} tanks, ${doc.lists.log.length} log entries, ${doc.lists.supplies.length} supplies`);
}).catch((e) => { console.error(e); process.exit(1); });
