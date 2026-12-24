// Closed-test update 1, part 3 (Chromium, 412×915, the app layout): Move Livestock shows no empty banner (a hidden
// .banner stays hidden although the app's .banner is display: flex); More screens with one card don't repeat their title
// as the card's heading (Siphon Pro, Phone Reminders, About, Tank Journal, Import); Add A Tank's second reminder choice
// is "📋 Just Track" and stays on at most 2 lines at 130% text.
const assert = require("assert");
require("../app/scripts/copy-card.js");
(async () => {
  let start; try { ({ start } = require("./rig/lib.js")); } catch (e) { console.log("test732 skipped: no Playwright"); process.exit(0); }
  const h = await start({ width: 412, height: 915 }); const { page } = h; const J = JSON.stringify;
  const rec = (s, d) => ({ uid: "x" + d.id, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
  try {
    // (as test161: a first tank, then a backup pasted in More → Backup & Restore replaces it)
    const lists = { tanks: [rec("Alpha", { id: "a", name: "Alpha", group: "Fish", wcDays: 7, livestock: [{ name: "Neon Tetra", count: 10 }] }), rec("Beta", { id: "b", name: "Beta", group: "Fish", wcDays: 7, livestock: [] })], log: [], supplies: [], deleted: [] };
    await h.R("#firsttank").click(); await h.wait(300);
    await h.R("#ed_name").fill("First"); await h.R("#edsave2").click(); await h.wait(1200);
    if (await page.isVisible("text=Skip")) await page.click("text=Skip");
    await page.click("#nav_more"); await h.wait(300); await page.click('[data-more="backup"]'); await h.wait(300);
    await page.click("#pasteopen"); await page.fill("#pastetext", J({ format: "fish-room-backup", version: 1, exported: new Date().toISOString(), lists })); await page.click("#pastego"); await h.wait(300);
    await page.click("#pgo"); await h.wait(800);
    await page.click("#moreback"); await h.wait(300);
    const app = await page.evaluate(() => document.body.classList.contains("app"));
    assert.ok(app, "the app layout is on");
    // 1. Move Livestock: no empty banner
    await page.click("#nav_tanks"); await h.wait(300);
    await h.R("[data-open]").filter({ hasText: "Alpha" }).first().click(); await h.wait(500);
    await h.R("#tpmenu").click(); await h.wait(300);
    await h.R('[data-proxy="movebtn"]').click(); await h.wait(400);
    const warn = await h.R("#mvqwarn").evaluate((e) => ({ hidden: e.hidden, h: e.getBoundingClientRect().height }));
    assert.ok(warn.hidden && warn.h === 0, "the quarantine question box takes no room until it asks: " + J(warn));
    await h.R("#mvcancel").click(); await h.wait(300);
    if (await h.R("#close").count()) { await h.R("#close").first().click(); await h.wait(300); } // (back from the tank page)
    // 2. More: a one-card screen doesn't repeat its title
    await page.click("#nav_more"); await h.wait(300);
    for (const [k, card] of [["pro", "procard"], ["about", "ratecard"], ["import", "sheetcard"]]) {
      const row = page.locator(`#morehome [data-more="${k}"]`); if (!(await row.count())) continue;
      await row.click(); await h.wait(300);
      const t = await page.evaluate((card) => { const c = document.getElementById(card), h2 = c && c.querySelector("h2"); return { title: document.getElementById("datatitle").textContent, shown: !!(h2 && h2.getClientRects().length), card: !!(c && c.getClientRects().length) }; }, card);
      assert.ok(t.card && !t.shown, `${k}: the card shows without its heading (${J(t)})`);
      await page.click("#moreback"); await h.wait(300);
    }
    // 3. Add A Tank at 130% text: Just Track on at most 2 lines
    await page.addStyleTag({ content: "html{-webkit-text-size-adjust:130%;text-size-adjust:130%}" });
    await page.click("#nav_tanks"); await h.wait(300);
    await h.R("#addtankbtn").click(); await h.wait(500);
    const b = await h.R("#wcq0").evaluate((e) => ({ text: e.textContent.trim(), h: e.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.25 }));
    assert.ok(b.text.endsWith("Just Track"), b.text); // (the app draws its own icon for 📋)
    assert.ok(b.h <= b.lh * 2 + 30, "2 lines at most: " + J(b));
    assert.deepStrictEqual(h.errors, []);
    console.log("test732 ok");
  } finally { await h.browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
