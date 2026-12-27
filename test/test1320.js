// 📷 Take Photo (test1320), Siphon in Chromium: in the app layout every add-photo spot (a Tanks row's Add Photo, the tank
// page's Add Photo, a livestock row's 📷, a plant's 📷 in its history, the Log sheet's Photo) asks first: "Add A Photo" with
// "📷 Take Photo", "🖼️ Choose From Photos" and Cancel (48px targets, Title Case). Take Photo opens a file input with
// capture="environment" (the phone's camera app), Choose From Photos one without; the picture then goes through the same
// resize / save as before (whole: never cropped, a ✅ toast, one more photo under that key). Cancel, a tap outside, Escape and
// Android Back close the sheet with no picker and nothing saved. A redraw while it's open keeps it. The dashboard (no app
// layout) opens the picker at once, no capture, no sheet.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
let S, chromium;
try { ({ chromium } = require("playwright")); S = require("../scripts/store-shots.js"); } catch (e) { console.log("test1320 skipped: no Playwright"); process.exit(0); }
const JPG = path.join(__dirname, "..", "store", "photos", fs.readdirSync(path.join(__dirname, "..", "store", "photos")).find((f) => /\.jpe?g$/i.test(f)));
(async () => {
  const srv = await S.serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch();
  try {
    const h = await S.openApp({ newContext: (o) => b.newContext({ ...o, viewport: { width: 412, height: 900 }, deviceScaleFactor: 1 }) }, url, { photos: false });
    const p = h.page;
    const inCard = (fn, arg) => p.evaluate(([src, a]) => { const c = document.querySelector("fish-room-card"); return (0, eval)(src)(c, c.shadowRoot, a); }, [fn.toString(), arg]);
    const sheet = () => inCard((c, R) => { const el = R.querySelector(".phsrc"); if (!el) return null; return { title: el.querySelector("h2").textContent, dialog: !!el.querySelector('[role="dialog"][aria-modal="true"]'), btns: [...el.querySelectorAll("button")].map((x) => { const r = x.getBoundingClientRect(); return { id: x.id, text: x.textContent.trim(), w: r.width, h: r.height }; }), focus: R.activeElement && R.activeElement.id }; });
    const count = (key) => p.evaluate((k) => window.ARC.photos.list(k).then((l) => l.length), key);
    const toast = () => p.evaluate(() => document.getElementById("toasttext").textContent);
    const tapSrc = async (id) => {
      const fc = p.waitForEvent("filechooser", { timeout: 4000 });
      await inCard((c, R, id) => R.getElementById(id).click(), id);
      return fc;
    };
    // one add-photo spot: the sheet shows, then Take Photo or Choose From Photos saves a photo under that key
    const spot = async (name, open, key, how) => {
      await open();
      const s = await sheet();
      assert.ok(s, `${name}: the Add A Photo sheet shows`);
      assert.strictEqual(s.title, "Add A Photo", name);
      assert.ok(s.dialog, `${name}: a modal dialog`);
      assert.deepStrictEqual(s.btns.map((x) => x.text), ["📷 Take Photo", "🖼️ Choose From Photos", "Cancel"], `${name}: the buttons, in Title Case`);
      for (const x of s.btns) assert.ok(x.h >= 48 && x.w >= 48, `${name}: ${x.text} is at least 48px (${x.w}x${x.h})`);
      assert.strictEqual(s.focus, "phsrccam", `${name}: focus on Take Photo`);
      const before = await count(key);
      const fc = await tapSrc(how === "camera" ? "phsrccam" : "phsrclib");
      const cap = await fc.element().evaluate((x) => ({ capture: x.getAttribute("capture"), accept: x.accept }));
      assert.deepStrictEqual(cap, { capture: how === "camera" ? "environment" : null, accept: "image/*" }, `${name}: ${how} opens the right input`);
      assert.strictEqual(await sheet(), null, `${name}: the sheet closes when the picker opens`);
      await fc.setFiles(JPG);
      await p.waitForFunction(([k, n]) => window.ARC.photos.list(k).then((l) => l.length > n), [key, before], { timeout: 8000 });
      await p.waitForFunction(() => /✅ Photo Saved/.test(document.getElementById("toasttext").textContent), null, { timeout: 4000 }).catch(() => {});
      assert.ok(/✅ Photo Saved/.test(await toast()), `${name}: ✅ Photo Saved toast (${await toast()})`);
      await p.evaluate(() => { document.getElementById("toasttext").textContent = ""; });
      assert.strictEqual(await count(key), before + 1, `${name}: one photo more`);
      await h.wait(200);
    };
    await p.evaluate(() => localStorage.setItem("fishroom/pref.tankView", "list")); // (the rows: the shared kit's List view)
    await p.click("#nav_tanks"); await h.wait(400);
    const T = await inCard((c) => c._model().tanks.filter((t) => !t.archived).map((t) => ({ id: t.id, uid: t.uid, name: t.name, rows: (t.livestock || []).length })));
    const t0 = T[0], t1 = T.find((t) => t.rows && t.id !== t0.id) || T[1];
    const tk = (t) => p.evaluate((id) => window.ARC.photos.tankKey(id), t.id);
    // 1. a Tanks row's Add Photo (the camera)
    await spot("Tanks row", () => inCard((c, R, k) => R.querySelector(`.trows .phbtn[data-photo="${k}"]`).click(), `tank:${t0.id}`), await tk(t0), "camera");
    // 2. the tank page's Add Photo (Choose From Photos)
    await inCard((c, R, uid) => R.querySelector(`.tr[data-open="${uid}"]`).click(), t1.uid); await h.wait(400);
    const k1 = await tk(t1);
    await spot("Tank page", () => inCard((c, R, k) => [...R.querySelectorAll(`.phbtn[data-photo="${k}"]`)].find((x) => !x.classList.contains("addmini") && x.offsetParent).click(), k1), k1, "library");
    // 3. a livestock row's 📷 (the camera)
    const rk = await inCard((c, R) => { const x = R.querySelector('.phbtn[data-photo^="row:"]'); return x && x.dataset.photo; });
    assert.ok(rk, "a livestock row has a 📷");
    await spot("Livestock row", () => inCard((c, R, k) => R.querySelector(`.phbtn[data-photo="${k}"]`).click(), rk), rk, "camera");
    // 4. a plant's 📷 in its history (Choose From Photos)
    const pl = await inCard(async (c, R, name) => {
      const r = await c._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_tank_update", service_data: { tank: name, changes: { plants2: [{ id: "p1", name: "Java Fern", cells: ["mc"], tags: ["wood"] }] } }, return_response: true });
      await new Promise((res) => setTimeout(res, 300));
      const t = c._model().tanks.find((x) => x.name === name), s = c._state;
      Object.assign(s, { open: t.uid, ttab: "overview", plHist: "p1" }); c._render();
      await new Promise((res) => setTimeout(res, 100));
      const x = R.querySelector('.plhist .phbtn[data-photo^="plant:"]');
      return { ok: r && r.response && r.response.ok !== false, key: x && x.dataset.photo };
    }, t1.name);
    assert.ok(pl.ok && pl.key, `a plant's history has a 📷 (${JSON.stringify(pl)})`);
    await spot("Plant", () => inCard((c, R, k) => R.querySelector(`.plhist .phbtn[data-photo="${k}"]`).click(), pl.key), pl.key, "library");
    // 5. the Log sheet's Photo (the camera): the tank page opens, then the sheet
    await spot("Log sheet", () => inCard((c, R, uid) => { c._state.logTank = uid; c._appLogKind("photo"); }, t0.uid), await tk(t0), "camera");
    // Cancel, a tap outside, Escape and Android Back: closed, no picker, nothing saved
    const t2 = T.find((t) => t.id !== t0.id && t.id !== t1.id), key = await tk(t2), n0 = await count(key);
    let chooser = false; const onFc = () => { chooser = true; }; p.on("filechooser", onFc);
    const openIt = () => inCard((c, R, k) => R.querySelector(`.trows .phbtn[data-photo="${k}"]`).click(), key);
    await inCard((c) => { Object.assign(c._state, { open: null, plHist: null }); c._render(); }); await h.wait(200);
    await openIt(); await inCard((c, R) => R.getElementById("phsrcx").click()); assert.strictEqual(await sheet(), null, "Cancel closes the sheet");
    await openIt(); await inCard((c, R) => R.querySelector(".phsrc").click()); assert.strictEqual(await sheet(), null, "a tap outside closes the sheet");
    await openIt(); await inCard((c, R) => R.querySelector(".phsrc .phsrcsh").click()); assert.ok(await sheet(), "a tap on the sheet itself keeps it");
    await inCard((c, R) => R.getElementById("phsrccam").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true }))); assert.strictEqual(await sheet(), null, "Escape closes the sheet");
    await openIt(); await inCard((c) => c._render()); assert.ok(await sheet(), "a redraw keeps the sheet");
    assert.strictEqual(await inCard((c) => c._appBack(1)), true, "Android Back is handled"); assert.strictEqual(await sheet(), null, "Android Back closes the sheet");
    await h.wait(300);
    assert.strictEqual(chooser, false, "no picker opened on Cancel / outside / Escape / Back");
    assert.strictEqual(await count(key), n0, "nothing saved");
    p.off("filechooser", onFc);
    // the dashboard: no app layout, the picker opens at once (no sheet, no capture)
    const dash = await p.evaluate(() => {
      const c = document.querySelector("fish-room-card"), cfg = { ...c._config }; delete cfg.layout;
      const made = [];
      const old = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { made.push({ type: this.type, capture: this.getAttribute("capture"), accept: this.accept }); };
      const was = c._config; c._config = cfg;
      try { c._phPick(window.ARC.photos.tankKey("x")); } finally { HTMLInputElement.prototype.click = old; c._config = was; }
      const sh = !!c.shadowRoot.querySelector(".phsrc"); document.querySelectorAll('input[type="file"][accept="image/*"]').forEach((x) => { if (x.style.display === "none") x.remove(); });
      return { made, sh };
    });
    assert.deepStrictEqual(dash, { made: [{ type: "file", capture: null, accept: "image/*" }], sh: false }, "the dashboard opens the picker at once");
    console.log("ok - Siphon: Take Photo / Choose From Photos at every add-photo spot, same save path, dashboard unchanged");
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
