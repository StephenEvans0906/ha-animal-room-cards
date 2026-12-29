// Your Own Species pictures (docs/design/own-species/): the guide's search with no match (Add Your Own Species and
// Suggest It To Us), the form (top and its end), the saved species' guide page, and the No Email App text with Copy,
// at 360x740 (the small phone) and the form at 2x text. Uses the store screenshots' made-up data and phone shell.
//   node docs/design/own-species/capture.js
const { chromium } = require("playwright");
const path = require("path");
const S = require("../../../scripts/store-shots.js");
const OUT = __dirname;
(async () => {
  const srv = await S.serve(), url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const browser = await chromium.launch();
  for (const [tag, view, text] of [["360", { width: 360, height: 740 }, 1], ["text2x", { width: 412, height: 915 }, 2]]) {
    const { page } = await S.openApp(browser, url, { photos: false, view, dpr: 2 });
    // 2x text as the phone-conditions sweep sets it (scripts/phone-sweep.js: text-size-adjust, as Android's font size does)
    if (text > 1) await page.evaluate((k) => { const s = document.documentElement.style; s.webkitTextSizeAdjust = k * 100 + "%"; s.textSizeAdjust = k * 100 + "%"; }, text);
    const shot = (name) => page.screenshot({ path: path.join(OUT, `${name}-${tag}.png`) });
    const hide = () => page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden"); });
    await page.evaluate(() => { const c = document.querySelector("fish-room-card"); window.ARC.GUIDE.open(c, ""); });
    await page.waitForTimeout(300);
    await page.evaluate(() => { const c = document.querySelector("fish-room-card"), q = c.shadowRoot.getElementById("sgdq"); q.value = "Blue Eye Tiger Pleco L-Number"; q.dispatchEvent(new Event("input", { bubbles: true })); });
    await page.waitForTimeout(300);
    if (tag === "360") await shot("1-no-match");
    await page.evaluate(() => { const c = document.querySelector("fish-room-card"); [...c.shadowRoot.querySelectorAll("#sgdres [data-ownadd]")].pop().click(); });
    await page.waitForTimeout(300);
    await page.evaluate(() => { const v = (id, x) => { document.getElementById(id).value = x; }; v("os_n", "Blue Eye Tiger Pleco"); v("os_sci", "Peckoltia compta"); v("os_t_lo", "75"); v("os_t_hi", "84"); v("os_ph_lo", "6"); v("os_ph_hi", "7.5"); v("os_sz", "4"); v("os_tank", "30"); document.getElementById("os_note").value = "Wood eater; needs driftwood and strong flow."; document.getElementById("os_note").dispatchEvent(new Event("input", { bubbles: true })); });
    await page.evaluate(() => document.querySelector('#ownspov [data-osset="temp"][data-osv="peaceful"]').click());
    await page.waitForTimeout(200);
    await shot("2-form");
    await page.evaluate(() => { const o = document.getElementById("ownspov"); o.scrollTop = o.scrollHeight; });
    await page.waitForTimeout(200);
    await shot("3-form-end");
    if (tag !== "360") continue;
    await page.evaluate(() => document.querySelector("#ownspov [data-ossave]").click());
    await page.waitForTimeout(500); await hide();
    await shot("4-guide-page");
    await page.evaluate(() => { const c = document.querySelector("fish-room-card"), id = window.ARC.OWNSP.all()[0].id; window.ARC.OWNSP.suggest(c, window.ARC.OWNSP.formOf(window.ARC.OWNSP.get(id), "F")); window.__openUrl = () => { throw new Error("no email app"); }; });
    await page.evaluate(() => { const c = document.querySelector("fish-room-card"); window.ARC.OWNSP.close(true); window.__openUrl = () => { throw new Error("no email app"); }; window.ARC.OWNSP.suggest(c, window.ARC.OWNSP.formOf(window.ARC.OWNSP.all()[0], "F")); });
    await page.waitForTimeout(400); await hide();
    await shot("5-no-email-app");
  }
  await browser.close(); srv.close();
  console.log("ok");
})().catch((e) => { console.error(e); process.exit(1); });
