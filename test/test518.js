// Redesign B (test518), in Chromium with the store screenshots' made-up tanks and Stephen's tank photos: a user's photo
// is never cropped. On the Tanks cards and the tank page every photo is drawn with object-fit: contain at its own shape
// (the box it sits in has the photo's own aspect, or the photo is letterboxed inside it), the blurred copy behind it is
// stretched (fill), never cropped, and nothing in the app shows a photo with object-fit: cover or background-size: cover.
// And one main button on every page but Today (+ Log; on Money it still offers Purchase or Sale), bottom right, never over a check circle, a quick button
// or the last card; it shrinks to its icon while scrolling down.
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
    // one main button on every page (bottom right, an icon and its word), never over a check circle, a quick button
    // or the last card: scrolled to the end, nothing tappable is under it; no Log / Purchase / Sale pill in a top bar
    const under = (where, scroller) => h.page.evaluate(async ([where, scroller]) => {
      const R = document.querySelector("fish-room-card").shadowRoot, box = scroller ? R.querySelector(scroller) : document.scrollingElement;
      box.scrollTop = 1e6; await new Promise((r) => setTimeout(r, 1200)); // (and at rest it says its word again)
      const fab = [...R.querySelectorAll(".xfab")].find((x) => !x.closest("[inert]")); if (!fab) return { bad: [`${where}: no main button`] };
      const f = fab.getBoundingClientRect(), bad = [];
      for (const e of R.querySelectorAll("button, [role=button], a[href], input, select")) {
        if (e === fab || fab.contains(e) || !e.getClientRects().length || e.closest(".appbar, .tpbar, .amenu") || (scroller && !box.contains(e)) || e.closest("[inert]")) continue; // (what a page covers isn't under it)
        const b = e.getBoundingClientRect();
        if (b.right > f.left && b.left < f.right && b.bottom > f.top && b.top < f.bottom) bad.push(`${where}: ${e.id || e.className || e.tagName} "${(e.textContent || "").trim().slice(0, 20)}" under the main button`);
      }
      if (R.querySelector(".appbar .logpill, .tpbar .logpill, .tpbar #tpfab, .appbar #appfab")) bad.push(`${where}: Log in a top bar`);
      return { bad, word: fab.querySelector(".xl").textContent, mini: fab.classList.contains("mini"), w: f.width, label: fab.getAttribute("aria-label") };
    }, [where, scroller]);
    let u = await under("Tanks");
    assert.deepStrictEqual(u.bad, []); assert.strictEqual(u.word, "Log"); assert.ok(!u.mini && u.w > 60, `Tanks: + Log, with its word at rest ${JSON.stringify(u)}`);
    await h.page.evaluate(() => window.scrollTo(0, 0));
    await h.R(".tc").first().click(); await h.wait(700);
    c = await check("tank page"); assert.deepStrictEqual(c.bad, []); assert.ok(c.n >= 1, "the tank page's photo");
    u = await under("tank page", "#ov"); assert.deepStrictEqual(u.bad, []); assert.ok(/^Log Something For /.test(u.label), "tank page: + Log for this tank");
    await h.R("#close").click(); await h.wait(300);
    await h.page.click("#nav_today"); await h.wait(400);
    u = await under("Today"); assert.deepStrictEqual(u.bad, ["Today: no main button"], "Today: no + Log (it is for checking off; declutter, Dec 29 2026)");
    await h.page.click("#nav_money"); await h.wait(500);
    u = await under("Money", "#ov"); assert.deepStrictEqual(u.bad, []); assert.strictEqual(u.word, "Log"); // (with the shared kit Money's button says + Log too)
    assert.strictEqual(await h.page.evaluate(() => [...document.querySelector("fish-room-card").shadowRoot.querySelectorAll("#moneybuy, #moneysale")].filter((e) => e.getClientRects().length).length), 0, "Money: no Purchase / Sale pills in its top bar");
    // scrolling down shrinks it to its icon
    const mini = await h.page.evaluate(async () => { const R = document.querySelector("fish-room-card").shadowRoot, ov = R.getElementById("ov"); ov.scrollTop = 0; await new Promise((r) => setTimeout(r, 50)); ov.scrollTop = 200; ov.dispatchEvent(new Event("scroll")); await new Promise((r) => setTimeout(r, 100)); return [...R.querySelectorAll(".xfab")].find((x) => !x.closest("[inert]")).classList.contains("mini"); });
    assert.ok(mini, "scrolling down shrinks the main button to its icon");
    await h.ctx.close();
    console.log(`test518 ok: photos uncropped on Tanks and the tank page`);
  } finally { await b.close(); srv.close(); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
