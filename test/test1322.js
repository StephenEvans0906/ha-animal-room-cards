// 📷 Take Photo (test1322), Corkbark (apps/reptile/www) in Chromium: an animal's "📷 Add A Photo" (hero) and "📷 Change Photo" (Details) asks
// first: the "Add A Photo" sheet with 📷 Take Photo, 🖼️ Choose From Photos and Cancel (48px, Title Case). Take Photo opens
// the photo input with capture="environment" (the phone's camera app), Choose From Photos without it; the picture goes
// through the same shrink (whole, at most 1600 px, never cropped) and save, with a ✅ toast. Cancel and a tap outside
// close the sheet with no picker.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
let chromium;
try { ({ chromium } = require("playwright")); } catch (e) { console.log("test1322 skipped: no Playwright"); process.exit(0); }
require("child_process").execFileSync(process.execPath, [path.join(__dirname, "../apps/reptile/scripts/configure.js")], { stdio: "ignore" });
const WWW = path.join(__dirname, "../apps/reptile/www");
const JPG = path.join(__dirname, "..", "store", "photos", fs.readdirSync(path.join(__dirname, "..", "store", "photos")).find((f) => /\.jpe?g$/i.test(f)));
(async () => {
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    const p = await ctx.newPage();
    const errs = []; p.on("pageerror", (e) => errs.push(e.message));
    await p.goto("file://" + path.join(WWW, "index.html"));
    await p.waitForSelector('main [data-act="addanimal"]', { timeout: 10000 });
    await p.click('main [data-act="addanimal"]');
    await p.fill("#a_name", "Noodle");
    await p.click('#sheethost [data-act="save"]'); await p.waitForTimeout(550); // (taps just after a sheet closes are ignored for 450 ms)
    const id = await p.evaluate(() => Object.keys(window.__reptile.model.byId)[0]);
    await p.click(`[data-act="animal"][data-id="${id}"]`); await p.waitForTimeout(200);
    const sheet = () => p.evaluate(() => { const s = document.querySelector("#sheethost .sheet"); if (!s) return null; return { title: s.querySelector("#shtitle").textContent, btns: [...s.querySelectorAll("button")].filter((x) => x.dataset.act !== "close" || x.textContent.trim() === "Cancel").map((x) => { const r = x.getBoundingClientRect(); return { act: x.dataset.act, text: x.textContent.trim(), h: r.height, w: r.width }; }) }; });
    const toast = () => p.evaluate(() => document.getElementById("toastmsg").textContent);
    const one = async (how, sel) => {
      await p.click(sel); await p.waitForTimeout(100);
      const s = await sheet();
      assert.ok(s && s.title === "Add A Photo", `${how}: the sheet shows (${JSON.stringify(s)})`);
      assert.deepStrictEqual(s.btns.map((x) => x.text), ["📷 Take Photo", "🖼️ Choose From Photos", "Cancel"], `${how}: its buttons`);
      for (const x of s.btns) assert.ok(x.h >= 48, `${how}: ${x.text} is 48px tall (${x.h})`);
      const fc = p.waitForEvent("filechooser", { timeout: 4000 });
      await p.click(`#sheethost [data-act="${how === "camera" ? "phcam" : "phlib"}"]`);
      const ch = await fc;
      const cap = await ch.element().evaluate((x) => ({ capture: x.getAttribute("capture"), accept: x.accept, id: x.id }));
      assert.deepStrictEqual(cap, { capture: how === "camera" ? "environment" : null, accept: "image/*", id: "photofile" }, `${how}: the right input`);
      assert.strictEqual(await sheet(), null, `${how}: the sheet closed`);
      await ch.setFiles(JPG);
      await p.waitForFunction(() => /✅ Photo (Saved|Added)/.test(document.getElementById("toastmsg").textContent), null, { timeout: 8000 });
      await p.waitForSelector(".hero img", { timeout: 4000 });
      const dims = await p.evaluate(() => { const i = document.querySelector(".hero img"); return new Promise((res) => { const im = new Image(); im.onload = () => res({ w: im.naturalWidth, h: im.naturalHeight, jpeg: /^data:image\/jpeg/.test(i.src) }); im.src = i.src; }); });
      assert.ok(dims.jpeg && Math.max(dims.w, dims.h) <= 1600 && dims.w > dims.h * 0.5, `${how}: saved through the same shrink (${JSON.stringify(dims)})`);
      await p.evaluate(() => { document.getElementById("toastmsg").textContent = ""; });
      await p.waitForTimeout(500);
    };
    // no photo yet: the page's Add A Photo (the camera; with the shared kit, the last of the quick pills)
    await one("camera", '.k-pills [data-act="photo"]');
    // Details' Change Photo (Choose From Photos)
    await p.click('[data-act="atab"][data-t="details"]'); await p.waitForTimeout(200);
    const before = await p.evaluate(() => document.querySelector(".hero img").src.length);
    await one("library", `main .btn[data-act="photo"][data-id="${id}"]`);
    assert.ok(before > 0, "a photo was there");
    // Cancel, a tap outside: closed, no picker
    let opened = false; p.on("filechooser", () => { opened = true; });
    await p.click(`main .btn[data-act="photo"][data-id="${id}"]`); await p.click('#sheethost [data-act="close"]:text("Cancel")'); await p.waitForTimeout(500);
    assert.strictEqual(await sheet(), null, "Cancel closes it");
    await p.click(`main .btn[data-act="photo"][data-id="${id}"]`); await p.waitForTimeout(100); await p.evaluate(() => document.querySelector("#sheethost .overlay").click()); await p.waitForTimeout(500);
    assert.strictEqual(await sheet(), null, "a tap outside closes it");
    await p.waitForTimeout(200);
    assert.strictEqual(opened, false, "no picker");
    assert.deepStrictEqual(errs, [], "no page errors");
    console.log("ok - Corkbark: Take Photo / Choose From Photos, same shrink and save");
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
