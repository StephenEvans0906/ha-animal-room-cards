// First Five Minutes (test496): (1) test495's first-run screens at Android font scale 1.3 on a 5-inch phone; (2) Import From
// A Spreadsheet started on the welcome ends on the tanks it brought (not on Phone Data, a dead end), while an import
// started from Phone Data itself stays there; (3) at font scale 2.0 Phone Data never scrolls sideways (the feedback
// address wraps).
const assert = require("assert");
const path = require("path");
const { spawnSync } = require("child_process");
const CSV = path.join(__dirname, "fixtures", "import", "google-sheets-export.csv");
(async () => {
  let start; try { ({ start } = require("./rig/lib.js")); } catch (e) { console.log("test496 skipped: no Playwright"); process.exit(0); }
  const r = spawnSync(process.execPath, [path.join(__dirname, "test495.js")], { encoding: "utf8", env: { ...process.env, FF_SCALES: "130" }, timeout: 80000 });
  assert.ok(r.status === 0 && /test495 ok/.test(r.stdout), "font scale 1.3:\n" + (r.stdout + r.stderr).slice(-1500));
  // (the last: welcome → Import → back to the tanks → Phone Data by hand: an import started there stays there)
  for (const [Z, fromWelcome, backFirst] of [[100, true], [200, true], [100, false], [100, false, true]]) {
    const h = await start({ width: 360, height: 640 });
    const { page } = h;
    await page.addStyleTag({ content: `html{-webkit-text-size-adjust:${Z}%;text-size-adjust:${Z}%}` }); await h.wait(500);
    // (Redesign B: Phone Data is More; Import From A Spreadsheet is one of its screens; the bottom bar goes back to the tanks)
    if (backFirst) { await h.R("#importbtn").click(); await h.wait(300); await page.click("#nav_tanks"); await h.wait(300); }
    if (fromWelcome) await h.R("#importbtn").click(); else { await page.click("#nav_more"); await h.wait(300); await page.click('#morehome [data-more="import"]'); }
    await h.wait(400);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(wide <= 1, `${Z}%: Phone Data is ${wide}px wider than the screen`);
    await page.setInputFiles("#sheetfile", CSV); await h.wait(900);
    await page.click("#si_check"); await h.wait(500);
    await page.click("#si_go"); await h.wait(1200);
    const onTanks = await page.evaluate(() => !document.getElementById("cardview").classList.contains("hidden"));
    assert.strictEqual(onTanks, fromWelcome, fromWelcome ? "from the welcome: on the tanks" : "from Phone Data: stays there");
    if (fromWelcome) {
      assert.strictEqual(await h.R("[data-open]").count(), 2, "its two tanks are listed");
      assert.ok(/Imported/.test(await h.toast()) && /Undo/.test(await page.evaluate(() => document.getElementById("toast").textContent)), "the toast with Undo");
    }
    assert.deepStrictEqual(h.errors, [], "errors");
    await h.browser.close();
  }
  console.log("test496 ok");
  process.exit(0);
})().catch((err) => { console.error("FAIL test496", err); process.exit(1); });
