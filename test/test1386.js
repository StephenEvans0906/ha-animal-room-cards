// First five minutes at big text (test1386): Corkbark and Leaflitter on a 5-inch phone (360 × 640) at Android font scale
// 1.0 and 2.0 (text-size-adjust, as the WebView's text zoom): the welcome, Add An Animal, the first-animal / first-colony
// card, the sample banner and an empty tab. Nothing makes the page scroll sideways, no button clips its text, and every
// button the pass added is at least 44 px tall. SHOTS=<folder> keeps the screenshots.
const path = require("path"), fs = require("fs"), cp = require("child_process"), os = require("os");
const ROOT = path.join(__dirname, "..");
(async () => {
  let chromium; try { ({ chromium } = require("playwright")); } catch (e) { console.log("test1386 skipped: no Playwright"); process.exit(0); }
  cp.spawnSync(process.execPath, [path.join(ROOT, "apps/reptile/scripts/configure.js")], { cwd: ROOT });
  const leafDir = fs.mkdtempSync(path.join(os.tmpdir(), "first5-leaf-"));
  cp.spawnSync(process.execPath, [path.join(ROOT, "apps/isopod/scripts/build.js")], { cwd: ROOT, env: { ...process.env, ISO_WWW: leafDir } });
  const CORK = "file://" + path.join(ROOT, "apps/reptile/www/index.html"), LEAF = "file://" + path.join(leafDir, "index.html");
  const shots = process.env.SHOTS ? path.resolve(process.env.SHOTS) : null; if (shots) fs.mkdirSync(shots, { recursive: true });
  let b; try { b = await chromium.launch(); } catch (e) { console.log("test1386 skipped: no browser"); process.exit(0); }
  const bad = []; let looks = 0;
  // checks run in the page (and inside the Leaflitter card's shadow root)
  const audit = (sel) => {
    const out = [], roots = [document]; const card = document.querySelector("isopod-room-card"); if (card && card.shadowRoot) roots.push(card.shadowRoot);
    const wide = document.documentElement.scrollWidth - document.documentElement.clientWidth; if (wide > 1) out.push(`page ${wide}px wider than the screen`);
    for (const r of roots) for (const el of r.querySelectorAll(sel)) {
      const st = getComputedStyle(el); if (st.display === "none" || st.visibility === "hidden" || !el.getClientRects().length) continue;
      const box = el.getBoundingClientRect();
      if (box.height < 44) out.push(`"${el.textContent.trim().slice(0, 30)}" only ${Math.round(box.height)}px tall`);
      if (el.scrollWidth > el.clientWidth + 2) out.push(`"${el.textContent.trim().slice(0, 30)}" clips its text`);
      if (box.right > innerWidth + 1) out.push(`"${el.textContent.trim().slice(0, 30)}" sticks out to the right`);
    }
    return out;
  };
  const NEW = ".firstacts .btn, .samplebar .btn, .hintcard .btn, .hintcard .link, .empty .btn, [data-act=saveadd], .iso-first .iso-btn, .iso-sample .iso-btn, .iso-empty .iso-btn";
  for (const Z of [100, 200]) {
    const page = async (url, label, steps) => {
      const p = await b.newPage({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });
      await p.addInitScript(() => localStorage.clear());
      await p.goto(url); await p.waitForTimeout(400);
      await p.addStyleTag({ content: `html{-webkit-text-size-adjust:${Z}%;text-size-adjust:${Z}%}` });
      if (steps) await steps(p);
      await p.waitForTimeout(300);
      const r = await p.evaluate(audit, NEW); looks++;
      r.forEach((x) => bad.push(`${Z}% ${label}: ${x}`));
      if (shots) await p.screenshot({ path: path.join(shots, `${Z}-${label}.png`), fullPage: true });
      await p.close();
    };
    const c = (p, s) => p.click(s, { timeout: 3000 });
    const corkAdd = async (p) => { await c(p, '[data-act="addanimal"]'); await p.fill("#a_name", "Mango"); await c(p, '[data-act="save"]'); await p.waitForTimeout(300); };
    await page(CORK, "cork-welcome");
    await page(CORK, "cork-add", (p) => c(p, '[data-act="addanimal"]'));
    await page(CORK, "cork-first-card", corkAdd);
    await page(CORK, "cork-samples", (p) => c(p, '[data-act="samples"]'));
    await page(CORK, "cork-empty-log", (p) => c(p, '.nav [data-t="log"]'));
    const l = (p, s) => p.locator(`isopod-room-card >> ${s}`).first().click({ timeout: 3000 });
    await page(LEAF, "leaf-welcome");
    await page(LEAF, "leaf-samples", async (p) => { await l(p, '[data-app="samples"]'); await p.waitForTimeout(500); });
    await page(LEAF, "leaf-first-card", async (p) => { await l(p, "#addbtn"); await p.locator("isopod-room-card >> #newname").fill("Rubber Ducky"); await l(p, "#addgo"); await p.waitForTimeout(500); });
    await page(LEAF, "leaf-empty-log", (p) => l(p, '[data-tab="log"]'));
  }
  await b.close(); fs.rmSync(leafDir, { recursive: true, force: true });
  if (bad.length) { console.log(bad.map((x) => `FAIL - ${x}`).join("\n")); console.log(`test1386: ${bad.length} failed`); process.exit(1); }
  console.log(`ok - ${looks} screens at 100% and 200% text: no sideways scroll, no clipped or short buttons`);
  console.log("test1386: all passed");
})().catch((e) => { console.error(e); process.exit(1); });
