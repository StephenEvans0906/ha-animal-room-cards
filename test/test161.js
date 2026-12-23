// The emulator's restore and widget steps, in the browser rig (test161): scripts/emulator/seed-backup.json restores
// through Phone Data (Paste Backup, the same import as Import File) with the counts device_check.py expects, the main
// screen then shows its 6 tanks, and on Sun Dec 20 2026 at 10:00 (the emulator's clock) the widget rows include the
// Guppy Tank's water change, a row ticked off on the widget (not one that opens a form).
const path = require("path");
const fs = require("fs");
const assert = require("assert");
const ROOT = path.join(__dirname, "..");
let chromium;
try { ({ chromium } = require("playwright")); } catch (e) { console.log("FAIL: Playwright is not installed (CI installs it)"); process.exit(1); }
require("child_process").execFileSync(process.execPath, [path.join(ROOT, "app/scripts/copy-card.js")], { stdio: "ignore" });
const { start } = require("./rig/lib.js");
const seedText = fs.readFileSync(path.join(ROOT, "scripts/emulator/seed-backup.json"), "utf8");
const seed = JSON.parse(seedText);

(async () => {
  const h = await start({ width: 412, height: 915 });
  const { page } = h;
  try {
    await page.clock.install({ time: new Date("2026-12-20T10:00:00") });
    await page.reload(); await h.wait(600);
    // a tank first, as on the emulator (so the import says Replace Everything)
    await h.R("#firsttank").click(); await h.wait(300);
    await h.R("#ed_name").fill("Living Room Tank"); await h.R("#edsave2").click(); await h.wait(600);
    assert.match(await h.toast(), /✅ Added Living Room Tank/);
    await h.wait(800);
    if (await page.isVisible("text=Skip")) await page.click("text=Skip"); // Quick Tips, as on the emulator
    await h.wait(300);
    // (Redesign B: Phone Data is More → Backup & Restore)
    await page.click("#nav_more"); await h.wait(300); await page.click('[data-more="backup"]'); await h.wait(300);
    assert.ok(await page.isVisible("text=Restore A Backup"));
    await page.click("#pasteopen"); await page.fill("#pastetext", seedText); await page.click("#pastego"); await h.wait(300);
    assert.ok(await page.isVisible("text=Backup Found"));
    assert.strictEqual(await page.textContent("#p_tanks"), String(seed.lists.tanks.length));
    assert.strictEqual(await page.textContent("#pgo"), "Replace Everything");
    await page.click("#pgo"); await h.wait(800);
    const msg = await page.textContent("#msg");
    assert.ok(msg.includes(`✅ Imported ${seed.lists.tanks.length} tanks, ${seed.lists.log.length} log entries`), msg);
    // On This Phone: the numbers device_check.py reads (number, then its label)
    for (const [id, n] of [["c_tanks", seed.lists.tanks.length], ["c_log", seed.lists.log.length], ["c_sup", 0]]) assert.strictEqual(await page.textContent("#" + id), String(n), id);
    await page.click("#nav_tanks"); await h.wait(500);
    const tiles = await h.R("[data-open]").allTextContents();
    for (const nm of seed.lists.tanks.map((t) => t.summary)) assert.ok(tiles.some((t) => t.includes(nm)), "no tile for " + nm);
    assert.ok(!tiles.some((t) => t.includes("Living Room Tank")), "Replace Everything kept the old tank");
    // the widget's rows that morning
    const rows = await page.evaluate(() => document.querySelector("fish-room-card").widgetRows());
    const wc = rows.find((r) => /Water Change/.test(r.title) && r.sub === "Guppy Tank");
    assert.ok(wc, "no Guppy Tank water change row: " + JSON.stringify(rows.map((r) => `${r.title} / ${r.sub}`)));
    assert.ok(!wc.open, "the water change row opens a form instead of ticking off");
    assert.ok(rows.indexOf(wc) < 4, "the water change row isn't among the first four (it must be on screen to tap)");
    assert.deepStrictEqual(h.errors, []);
    console.log(`test161 ok: ${rows.length} widget rows on Dec 20 (${rows.slice(0, 4).map((r) => r.title).join(" · ")})`);
  } finally { await h.browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
