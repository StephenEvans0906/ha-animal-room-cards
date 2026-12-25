// Share Tank in Chromium (Playwright): real PNGs for every layout x colour theme (right size, not blank, the theme's
// colours, every line of text measured inside the image by the browser's own fonts), with a photo and without, a huge
// tank; the card's Share popup at phone widths (no sideways scroll, tap targets, the preview drawn) and its Download PNG
// saving a real PNG. SHARE_SAMPLES=1 also writes the sample images in docs/playbook/share-card-samples/.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const FX = require("./share-fixtures.js");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const J = JSON.stringify;
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const pngSize = (b) => ({ w: b.readUInt32BE(16), h: b.readUInt32BE(20), sig: b.slice(0, 8).toString("hex") });

(async () => {
  let chromium = null; try { ({ chromium } = require("playwright")); } catch (e) {}
  let browser = null; if (chromium) { try { browser = await chromium.launch(); } catch (e) { browser = null; } }
  if (!browser && process.env.CI) throw new Error("test352: Chromium must be installed in CI (see .github/workflows/test.yml)");
  if (!browser) { console.log("test352: Chromium not available, skipped"); console.log("test352 ok"); return; }
  const errors = [];
  try {
    // ---- 1. the engine's PNGs ----
    const p = await browser.newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    await p.setContent("<!DOCTYPE html><body></body>");
    await p.addScriptTag({ content: read("cards/share-card.js") });
    await p.evaluate(`window.__photo = (${FX.photoScene.toString()})(1600, 1200, 11); window.__tall = (${FX.photoScene.toString()})(900, 1600, 5)`);
    await p.evaluate((b64) => { window.__betta = "data:image/jpeg;base64," + b64; }, fs.readFileSync(path.join(__dirname, "..", "store/photos/1-betta-planted.jpg")).toString("base64"));
    const SC = await p.evaluate(() => ({ layouts: ARC.shareCard.LAYOUTS, themes: ARC.shareCard.THEMES }));
    const ALL_ON = { gear: true };
    const shots = [];
    for (const layout of Object.keys(SC.layouts)) for (const theme of Object.keys(SC.themes)) for (const [sample, photo] of [["planted", true], ["shrimp", false], ["huge", true], ["betta", "betta"], ["planted", "tall"]]) {
      const at = `${sample}${photo === "tall" ? "-tall" : ""} ${layout} ${theme}`;
      const r = await p.evaluate(async ({ data, layout, theme, photo, show }) => {
        if (photo) data.photo = photo === "betta" ? window.__betta : photo === "tall" ? window.__tall : window.__photo;
        const img = await ARC.shareCard.png(data, { layout, theme, show });
        // read it back: size, pixel spread, the corners' colour, and each text op measured with the real font
        const im = new Image(); await new Promise((res) => { im.onload = res; im.src = img.dataUrl; });
        const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const x = c.getContext("2d"); x.drawImage(im, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height).data;
        const lum = []; for (let i = 0; i < d.length; i += 4 * 997) lum.push(d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11);
        const mean = lum.reduce((a, b) => a + b, 0) / lum.length, sd = Math.sqrt(lum.reduce((a, b) => a + (b - mean) ** 2, 0) / lum.length);
        const px = (X, Y) => { const i = (Y * c.width + X) * 4; return [d[i], d[i + 1], d[i + 2]]; };
        const out = [];
        for (const o of img.list.ops.filter((o) => o.k === "text")) {
          x.font = `${o.weight || 400} ${o.size}px ${ARC.shareCard.FONT}`; if ("letterSpacing" in x) x.letterSpacing = `${o.ls || 0}px`;
          const w = x.measureText(o.s).width, left = o.align === "right" ? o.x - w : o.align === "center" ? o.x - w / 2 : o.x;
          if (left < 16 || left + w > c.width - 16) out.push(`"${o.s}" ${Math.round(left)}..${Math.round(left + w)} of ${c.width}`);
          if (o.y > c.height - 8 || o.y - o.size < 0) out.push(`"${o.s}" y ${o.y} of ${c.height}`);
        }
        return { b64: img.base64, name: img.name, w: c.width, h: c.height, sd, bottom: px(Math.round(c.width * 0.8), c.height - 3), fits: img.list.fits, out, nText: img.list.ops.filter((o) => o.k === "text").length };
      }, { data: { ...(FX[sample] || FX.samples[sample]) }, layout, theme, photo, show: ALL_ON });
      const buf = Buffer.from(r.b64, "base64"), sz = pngSize(buf);
      assert.strictEqual(sz.sig, "89504e470d0a1a0a", `${at}: a PNG`);
      assert.deepStrictEqual([sz.w, sz.h], [SC.layouts[layout].w, SC.layouts[layout].h], `${at}: ${SC.layouts[layout].w}x${SC.layouts[layout].h}`);
      assert.ok(r.fits, `${at}: fits`);
      assert.ok(r.sd > 18, `${at}: not blank (spread ${r.sd.toFixed(1)})`);
      assert.deepStrictEqual(r.out, [], `${at}: every line inside the image (real font)`);
      const bg = SC.themes[theme].bg.match(/\w\w/g).map((h) => parseInt(h, 16));
      assert.ok(r.bottom.every((v, i) => Math.abs(v - bg[i]) < 60), `${at}: the theme's colour at the foot (${r.bottom} vs ${bg})`);
      assert.ok(/^siphon-[a-z0-9-]+-(square|story|wide)\.png$/.test(r.name), `${at}: file name ${r.name}`);
      shots.push({ at, buf, layout, theme, sample });
    }
    // the samples for the playbook (only when asked: they're committed images), on Stephen's own photos (store/photos/)
    if (process.env.SHARE_SAMPLES) {
      const dir = path.join(__dirname, "..", "docs/playbook/share-card-samples"); fs.mkdirSync(dir, { recursive: true });
      const sp = await browser.newPage(); await sp.setContent("<!DOCTYPE html><body></body>"); await sp.addScriptTag({ content: read("cards/share-card.js") });
      const jpg = (f) => "data:image/jpeg;base64," + fs.readFileSync(path.join(__dirname, "..", "store/photos", f)).toString("base64");
      for (const [name, sample, photo, layout, theme] of [["1-square-deep-teal.png", "betta", "1-betta-planted.jpg", "square", "deep"], ["2-story-planted-green.png", "betta", "1-betta-planted.jpg", "story", "planted"], ["3-landscape-reef-blue.png", "betta", "1-betta-planted.jpg", "wide", "reef"]]) {
        const b64 = await sp.evaluate(async ({ data, layout, theme }) => (await ARC.shareCard.png(data, { layout, theme, show: { gear: true } })).base64, { data: { ...FX.samples[sample], photo: jpg(photo) }, layout, theme });
        fs.writeFileSync(path.join(dir, name), Buffer.from(b64, "base64"));
      }
      await sp.close();
      console.log("test352: wrote the samples");
    }
    if (process.env.SHARE_SHOTS) { fs.mkdirSync(process.env.SHARE_SHOTS, { recursive: true }); for (const s of shots) fs.writeFileSync(path.join(process.env.SHARE_SHOTS, s.at.replace(/ /g, "-") + ".png"), s.buf); }
    await p.close();

    // ---- 2. the card's popup in Chromium: drawn preview, Download PNG, phone widths ----
    const tanks = [rec("The Jungle", { id: "j", name: "The Jungle", group: "Fish", volume: 29, volumeUnit: "gal", dimL: 30, dimW: 12, dimH: 18, started: "2025-11-06", wcDays: 7,
      livestock: FX.planted.livestock, plants2: FX.planted.plants.map((n, i) => ({ id: "p" + i, name: n, cells: ["mc"], tags: [] })), equipmentList: FX.planted.gear.map((g) => ({ ...g, every: 0 })) })];
    const DATA = { "todo.fish_tanks": tanks, "todo.fish_log": [], "todo.fish_notes": [], "todo.fish_supplies": [], "todo.fish_deleted": [] };
    for (const [W, Z] of [[320, 100], [360, 130], [412, 100], [800, 150]]) {
      const ctx = await browser.newContext({ viewport: { width: W, height: 800 }, isMobile: true, hasTouch: true, acceptDownloads: true });
      const q = await ctx.newPage(); q.on("pageerror", (e) => errors.push(`${W}: ${e.message}`));
      await q.setContent(`<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html{-webkit-text-size-adjust:${Z}%;text-size-adjust:${Z}%} body{margin:0;font-family:sans-serif}</style></head><body></body></html>`);
      for (const f of ["", ".guide", ".share", ".journal", ".calc", ".extras"]) await q.addScriptTag({ content: read(`dist/ha-animal-room-cards${f}.js`) }); // the bundle and its chunks (build/lazy.js)
      await q.evaluate((DATA) => { document.addEventListener("hass-notification", (e) => { window.__lastToast = e.detail.message; }); const c = document.createElement("fish-room-card"); c.setConfig({}); document.body.appendChild(c);
        c.hass = { states: {}, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: DATA[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: { ok: true } }) }, callService: async () => {} }; }, DATA);
      await q.waitForTimeout(250);
      const R = (sel) => q.locator("fish-room-card").locator(sel);
      await R("[data-open]").first().click(); await q.waitForTimeout(100);
      await R("#sharebtn").click(); await q.waitForTimeout(400);
      for (const layout of ["square", "story", "wide"]) {
        await R(`[data-shlayout="${layout}"]`).click(); await q.waitForTimeout(300);
        const bad = await q.evaluate(([W, layout]) => {
          const out = [], Rt = document.querySelector("fish-room-card").shadowRoot, ov = Rt.getElementById("ov");
          if (document.scrollingElement.scrollWidth > W + 1) out.push(`page scrolls sideways`);
          if (ov.scrollWidth > ov.clientWidth + 1) out.push(`popup scrolls sideways ${ov.scrollWidth}>${ov.clientWidth}`);
          for (const b of ov.querySelectorAll("button")) { const r = b.getBoundingClientRect(); if (!r.width) continue; if (r.height < 36) out.push(`small tap target "${b.textContent.trim()}" ${Math.round(r.height)}`); if (b.scrollWidth > b.clientWidth + 1) out.push(`button text cut "${b.textContent.trim()}"`); }
          const cv = Rt.getElementById("shcanvas"), r = cv.getBoundingClientRect();
          if (r.right > W + 1 || r.width < 100) out.push(`preview ${Math.round(r.width)} wide`);
          const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; let lit = 0; for (let i = 3; i < d.length; i += 400) if (d[i] > 0) lit++;
          if (lit < (d.length / 400) * 0.9) out.push(`${layout}: preview not drawn`);
          if (Math.abs(r.width / r.height - cv.width / cv.height) > 0.02) out.push(`${layout}: preview stretched`);
          return out;
        }, [W, layout]);
        assert.deepStrictEqual(bad, [], `${W}px @${Z}% ${layout}`);
      }
      if (W === 360) {
        const dl = q.waitForEvent("download");
        await R("#shdl").click();
        const d = await dl, file = await d.path(), buf = fs.readFileSync(file), sz = pngSize(buf);
        assert.strictEqual(d.suggestedFilename(), "siphon-the-jungle-wide.png");
        assert.strictEqual(sz.sig, "89504e470d0a1a0a"); assert.deepStrictEqual([sz.w, sz.h], [1200, 630], "Download PNG saves the full-size image");
        await q.waitForTimeout(100);
        assert.strictEqual(await q.evaluate(() => window.__lastToast), "✅ Downloaded siphon-the-jungle-wide.png", "the download says so");
        if (process.env.SHARE_SHOTS) await q.screenshot({ path: path.join(process.env.SHARE_SHOTS, `popup-${W}.png`) });
      }
      await ctx.close();
    }
  } finally { await browser.close(); }
  assert.deepStrictEqual(errors, [], "no page errors");
  console.log("test352 ok");
})().catch((e) => { console.error(e); process.exit(1); });
