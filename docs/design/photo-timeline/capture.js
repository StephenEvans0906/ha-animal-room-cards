// Screenshots of the Photo Timeline (cards/phototimeline.js) in Siphon and Leaflitter, phone size 412x915 at DPR 2:
//   node docs/design/photo-timeline/capture.js
// Siphon: the store-shots harness (real app/www and card, sample tanks), Planted Community given a timeline made from its
// store photo (earlier dates: a darker, sparser copy of it, at other shapes to show the letterboxing). Leaflitter: a store
// build of apps/isopod in a temp folder, sample colonies, drawn stand-in bin photos. Corkbark's are made by its own helper.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const S = require("../../../scripts/store-shots.js");
const ROOT = path.join(__dirname, "../../.."), OUT = __dirname;

(async () => {
  const b = await chromium.launch();
  // ---------- Siphon ----------
  const srv = await S.serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  try {
    const h = await S.openApp(b, url);
    await h.page.setViewportSize({ width: 412, height: 915 });
    const src = "data:image/jpeg;base64," + fs.readFileSync(path.join(ROOT, "store/photos/1-betta-planted.jpg")).toString("base64");
    await h.page.evaluate(async ({ src }) => {
      const c = document.querySelector("fish-room-card"), P = window.ARC.photos, t = c._model().tanks.find((x) => x.name === "Planted Community");
      const im = await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = src; });
      // an earlier stage: part of the photo, darker and greyer (fewer plants grown in), at its own shape
      const stage = (crop, f, side = 1280) => { const [x, y, w, h] = crop, sw = im.naturalWidth * w, sh = im.naturalHeight * h, k = Math.min(1, side / Math.max(sw, sh)); const cv = document.createElement("canvas"); cv.width = Math.round(sw * k); cv.height = Math.round(sh * k); const g = cv.getContext("2d"); g.filter = f; g.drawImage(im, im.naturalWidth * x, im.naturalHeight * y, sw, sh, 0, 0, cv.width, cv.height); return cv.toDataURL("image/jpeg", 0.8); };
      const D = (s) => new Date(`${s}T12:00:00`).getTime();
      const key = P.tankKey(t.id), now = await P.list(key);
      await P.restore([
        { key, at: D("2025-05-02"), data: stage([0, 0.25, 1, 0.75], "saturate(.25) brightness(.7)"), cap: "Day One: Just Planted" },
        { key, at: D("2025-08-18"), data: stage([0.2, 0, 0.6, 1], "saturate(.55) brightness(.82)") },
        { key, at: D("2026-02-09"), data: stage([0, 0, 1, 1], "saturate(.8) brightness(.92)"), cap: "Carpet Filling In" },
      ]);
      if (now[0]) await P.setMeta(now[0].id, { cap: "Grown In" });
      P.rev = (P.rev || 0) + 1; c._render();
    }, { src });
    await h.wait(400);
    const R = h.R;
    await R(`[data-open]`).filter({ hasText: "Planted Community" }).first().click(); await h.wait(500);
    await R("#tt-photos").click(); await h.wait(900);
    await h.page.screenshot({ path: path.join(OUT, "siphon-timeline.png") });
    await R("#tp-photos .ptl-it").nth(1).click(); await h.wait(500);
    await h.page.screenshot({ path: path.join(OUT, "siphon-photo-viewer.png") });
    await R('.ptlv [data-v="close"]').click(); await h.wait(200);
    await R("#tp-photos [data-ptl-ba]").first().click(); await h.wait(200);
    const n = await R("#tp-photos [data-ptl-g]").first().locator(".ptl-it").count();
    await R("#tp-photos [data-ptl-g]").first().locator(".ptl-it").nth(n - 1).click(); await h.wait(150);
    await R("#tp-photos [data-ptl-g]").first().locator(".ptl-it").nth(0).click(); await h.wait(250);
    await h.page.screenshot({ path: path.join(OUT, "siphon-before-after-pick.png") });
    await R("#tp-photos [data-ptl-cmp]").click(); await h.wait(600);
    await h.page.screenshot({ path: path.join(OUT, "siphon-before-after.png") });
    await R('.ptlv [data-v="slider"]').click(); await h.wait(500);
    await h.page.screenshot({ path: path.join(OUT, "siphon-before-after-slider.png") });
    // the share image itself
    const png = await h.page.evaluate(async () => {
      const c = document.querySelector("fish-room-card"), st = c._ptl, l = st.lists.get(st.cmp.key), a = l.find((x) => x.id === st.cmp.a), bb = l.find((x) => x.id === st.cmp.b), T = window.ARC.photoTL;
      const t = c._model().tanks.find((x) => x.name === "Planted Community");
      return T.png({ name: t.name, sub: "Before & After · 40 gal · Fish", brand: "Siphon", apart: T.apartText(a.at, bb.at), a: { date: T.fmtDate(a.at), age: T.ageText(t.started, a.at, "Tank Age") }, b: { date: T.fmtDate(bb.at), age: T.ageText(t.started, bb.at, "Tank Age") } }, [a, bb]);
    });
    fs.writeFileSync(path.join(OUT, "siphon-share-image.png"), Buffer.from(png, "base64"));
    await h.ctx.close();
  } finally { srv.close(); }

  // ---------- Leaflitter ----------
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ptl-leaf-"));
  cp.execFileSync(process.execPath, [path.join(ROOT, "apps/isopod/scripts/build.js")], { env: { ...process.env, ISO_WWW: tmp }, stdio: "inherit" });
  const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
  await p.addInitScript(() => { localStorage.clear(); });
  await p.goto("file://" + path.join(tmp, "index.html")); await p.waitForTimeout(400);
  await p.evaluate(async () => {
    await IsoApp.samples();
    const c = document.querySelector("isopod-room-card"), P = window.ARC.photos;
    const rec = IsoApp.store.lists.tanks.find((x) => x.summary === "Dairy Cow"), key = c._binKey(rec);
    // stand-in bin photos: leaf litter with more isopods each time
    const bin = (n, w, h, seed) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const g = cv.getContext("2d"); let r = seed; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
      g.fillStyle = "#3b2616"; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) { g.save(); g.translate(rnd() * w, rnd() * h); g.rotate(rnd() * 6.3); g.fillStyle = ["#7a4a22", "#9b6a2f", "#5c3a1c", "#b88a44"][i % 4]; g.beginPath(); g.ellipse(0, 0, 22 + rnd() * 26, 9 + rnd() * 9, 0, 0, 6.3); g.fill(); g.restore(); }
      for (let i = 0; i < n; i++) { g.save(); g.translate(rnd() * w, rnd() * h); g.rotate(rnd() * 6.3); const s = 0.6 + rnd() * 0.8; g.fillStyle = "#e9e4da"; g.beginPath(); g.ellipse(0, 0, 13 * s, 7 * s, 0, 0, 6.3); g.fill(); g.fillStyle = "#2a2a2a"; for (let k = -2; k <= 2; k++) { g.fillRect(k * 4 * s - 1, -7 * s, 2, 14 * s); } g.restore(); }
      return cv.toDataURL("image/jpeg", 0.8); };
    const D = (s) => new Date(`${s}T12:00:00`).getTime();
    await P.restore([
      { key, at: D("2026-12-24") + 3600e3, data: bin(6, 1280, 960, 3), cap: "Starter Culture" },
      { key, at: D("2027-03-20"), data: bin(22, 960, 1280, 7) },
      { key, at: D("2027-07-02"), data: bin(60, 1280, 960, 11), cap: "Mancae Everywhere" },
    ]);
    P.rev = (P.rev || 0) + 1; c._render();
  });
  await p.waitForTimeout(400);
  const L = (sel) => p.locator(`isopod-room-card >> ${sel}`).first();
  await L('[data-open="Dairy Cow"]').click(); await p.waitForTimeout(600);
  await L(".ptl").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(OUT, "leaflitter-timeline.png") });
  await L("[data-ptl-ba]").click(); await p.waitForTimeout(200);
  await p.locator("isopod-room-card >> .ptl-it").nth(0).click(); await p.waitForTimeout(100);
  await p.locator("isopod-room-card >> .ptl-it").nth(2).click(); await p.waitForTimeout(200);
  await L("[data-ptl-cmp]").click(); await p.waitForTimeout(600);
  await p.screenshot({ path: path.join(OUT, "leaflitter-before-after.png") });
  await p.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  await b.close();
  console.log("wrote docs/design/photo-timeline/*.png");
})().catch((e) => { console.error(e); process.exit(1); });
