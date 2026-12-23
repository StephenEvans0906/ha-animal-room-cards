// Redesign B (test518), in Chromium with the store screenshots' made-up tanks and Stephen's tank photos: a user's photo
// is never cropped. On the Tanks cards and the tank page every photo is drawn with object-fit: contain at its own shape
// (the box it sits in has the photo's own aspect, or the photo is letterboxed inside it), the blurred copy behind it is
// stretched (fill), never cropped, and nothing in the app shows a photo with object-fit: cover or background-size: cover.
// And the Log button never sits over a task's check circle or a quick button: Today and the tank page have it in their
// top bar; on Tanks it is a round button and the last card scrolls clear of it.
const assert = require("assert");
let S, chromium;
try { ({ chromium } = require("playwright")); S = require("../scripts/store-shots.js"); } catch (e) { console.log("test518 skipped: no Playwright"); process.exit(0); }
(async () => {
  const srv = await S.serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch();
  try {
    const h = await S.openApp({ newContext: (o) => b.newContext({ ...o, viewport: { width: 360, height: 740 }, deviceScaleFactor: 1 }) }, url);
    const check = (where) => h.page.evaluate((where) => {
      const R = document.querySelector("fish-room-card").shadowRoot, out = [];
      const fg = [...R.querySelectorAll("img.phfg")].filter((i) => i.getClientRects().length && i.naturalWidth);
      for (const i of fg) {
        const cs = getComputedStyle(i), r = i.getBoundingClientRect(), nat = i.naturalWidth / i.naturalHeight, box = r.width / r.height;
        if (cs.objectFit !== "contain") out.push(`${where}: photo object-fit ${cs.objectFit}`);
        if (Math.abs(box - nat) / nat > 0.02 && cs.objectFit !== "contain") out.push(`${where}: photo box ${box.toFixed(2)} vs photo ${nat.toFixed(2)}`);
      }
      for (const i of R.querySelectorAll("img.phbg")) if (getComputedStyle(i).objectFit === "cover") out.push(`${where}: the blurred copy is cropped`);
      for (const e of R.querySelectorAll("*")) { const cs = getComputedStyle(e); if (/url\(/.test(cs.backgroundImage) && cs.backgroundSize === "cover") out.push(`${where}: background-size cover on ${e.className}`); }
      return { bad: out, n: fg.length };
    }, where);
    await h.page.click("#nav_tanks"); await h.wait(600);
    let c = await check("Tanks"); assert.deepStrictEqual(c.bad, []); assert.ok(c.n >= 2, `photos drawn on Tanks (${c.n})`);
    // the last card scrolls clear of the round Log button
    const clear = await h.page.evaluate(async () => {
      window.scrollTo(0, document.scrollingElement.scrollHeight); await new Promise((r) => setTimeout(r, 300));
      const R = document.querySelector("fish-room-card").shadowRoot, f = R.getElementById("appfab").getBoundingClientRect(), cards = [...R.querySelectorAll(".tc")], last = cards[cards.length - 1].getBoundingClientRect();
      return { fabW: Math.round(f.width), lastBottom: Math.round(last.bottom), fabTop: Math.round(f.top) };
    });
    assert.ok(clear.fabW <= 60 && clear.lastBottom <= clear.fabTop, `Tanks: a round Log button, the last card clear of it ${JSON.stringify(clear)}`);
    await h.page.evaluate(() => window.scrollTo(0, 0));
    await h.R(".tc").first().click(); await h.wait(700);
    c = await check("tank page"); assert.deepStrictEqual(c.bad, []); assert.ok(c.n >= 1, "the tank page's photo");
    assert.ok(!(await h.R("#ov .fab").count()) && (await h.R(".tpbar #tpfab").count()) === 1, "tank page: Log in the top bar, nothing floating");
    await h.R("#close").click(); await h.wait(300);
    await h.page.click("#nav_today"); await h.wait(400);
    assert.ok(!(await h.R(".fab").count()) && (await h.R(".appbar #appfab").count()) === 1, "Today: Log in the top bar, nothing over the check circles");
    await h.ctx.close();
    console.log(`test518 ok: photos uncropped on Tanks and the tank page`);
  } finally { await b.close(); srv.close(); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
