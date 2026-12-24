// Store pack images for the Isopod app, from the real app (apps/isopod/www, browser preview) with sample colonies:
//   icon-512.png, feature-graphic.png (1024×500), screenshots/1-7 (1080×1920, a caption over the phone screen).
// node apps/isopod/scripts/build.js && node apps/isopod/store/make-store.js
// The name comes from app.config.json (working name until Stephen picks one: run this again after a rename).
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const here = __dirname, www = path.join(here, "..", "www", "index.html");
const cfg = JSON.parse(fs.readFileSync(path.join(here, "..", "app.config.json"), "utf8"));
const NAME = cfg.appName;
const ICON = fs.readFileSync(path.join(here, "..", "native", "icon", "leaflitter.svg"), "utf8").replace("<svg ", '<svg style="display:block;width:100%;height:100%" '); // the app icon (scripts/make-icons.js uses the same file)
const CAPS = [
  ["Every Colony At A Glance", "colonies"],
  ["Counts, Care And History For Each Bin", "bin"],
  ["See What's Due Today", "today"],
  ["Misting, Feeding And Notes In A Few Taps", "log"],
  ["Sales, Purchases And Profit By Year", "money"],
  ["Split A Colony Into A New Bin", "split"],
  ["What's Due, On Your Home Screen", "widget"],
];
(async () => {
  const b = await chromium.launch();
  fs.mkdirSync(path.join(here, "screenshots"), { recursive: true });
  // icon and feature graphic
  const p = await b.newPage({ viewport: { width: 512, height: 512 } });
  await p.setContent(`<body style="margin:0;width:512px;height:512px">${ICON}</body>`);
  await p.screenshot({ path: path.join(here, "icon-512.png") });
  await p.setViewportSize({ width: 1024, height: 500 });
  await p.setContent(`<body style="margin:0;width:1024px;height:500px;background:radial-gradient(ellipse at 20% 30%,#4a3020 0%,#140b06 70%);display:flex;align-items:center;gap:44px;padding:0 70px;box-sizing:border-box;font-family:Georgia,serif;color:#efe6d0">
    <div style="flex:0 0 250px;height:250px;border-radius:56px;overflow:hidden;border:3px solid #b9eaa0;box-shadow:0 12px 40px rgba(0,0,0,.5)">${ICON}</div>
    <div><div style="font-size:72px;font-weight:600;color:#b9eaa0;line-height:1.05">${NAME}</div>
    <div style="font-size:30px;font-style:italic;margin-top:18px;line-height:1.35">Colonies, counts, care and sales.<br>Kept on your phone.</div></div></body>`);
  await p.screenshot({ path: path.join(here, "feature-graphic.png") });
  await p.close();

  // raw app screens at 412×732 (DPR 2.62 → 1080 wide), then each framed with its caption
  const raw = {};
  for (const [, k] of CAPS) {
    if (k === "widget") continue;
    const q = await b.newPage({ viewport: { width: 412, height: 732 }, deviceScaleFactor: 2.62 });
    await q.addInitScript(() => { localStorage.clear(); });
    await q.goto("file://" + www); await q.waitForTimeout(400);
    await q.evaluate(async () => {
      await IsoApp.samples();
      const run = (d) => IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: d });
      const ago = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
      await run({ species: "Rubber Ducky", event: "Misted & Fed", date: ago(9) });
      await run({ species: "Dairy Cow", event: "Count Update", quantity: "55" });
      await run({ species: "Powder Orange", event: "Mancae Spotted" });
      await run({ species: "Rubber Ducky", event: "Sold", quantity: "6", price: "30", buyer: "Reptile Expo", cat: "Isopods", date: ago(20) });
      await run({ species: "", event: "Bought", what: "Oak Leaf Litter", price: "14.99", cat: "Substrate", date: ago(12) });
      document.getElementById("toast").classList.add("hidden");
    });
    const c = (sel) => q.locator(`isopod-room-card >> ${sel}`).first().click();
    if (k === "bin") await c('[data-open="Dairy Cow"]');
    if (k === "today") await c('[data-tab="today"]');
    if (k === "log") await c('[data-tab="log"]');
    if (k === "money") await c('[data-tab="money"]');
    if (k === "split") {
      await c('[data-open="Dairy Cow"]');
      await q.evaluate(() => { const card = document.querySelector("isopod-room-card"); card._state.ev = "Split"; card._render(); });
      await q.waitForTimeout(150);
      await q.evaluate(() => { const r = document.querySelector("isopod-room-card").shadowRoot; const el = r.getElementById("ev"); const ov = r.getElementById("ov"); if (el && ov) ov.scrollTop = el.offsetTop - 120; const qty = r.getElementById("qty"); if (qty) qty.value = "15"; const sel = r.getElementById("fsplit"); if (sel) sel.value = "\u0001new"; const nw = r.getElementById("fsplitnew"); if (nw) nw.value = "Dairy Cow (Bin 2)"; });
    }
    await q.evaluate(() => document.getElementById("toast").classList.add("hidden"));
    await q.waitForTimeout(300);
    raw[k] = (await q.screenshot()).toString("base64");
    if (k === "colonies") raw.widgetData = await q.evaluate(() => { const card = IsoApp.card; const d = card.dueSchedule(1)[0]; const by = {}; d.items.forEach((x) => { (by[x.bin] = by[x.bin] || []).push(x.kind); }); return Object.entries(by).map(([n, k]) => [n, k.join(", ")]); });
    await q.close();
  }
  const rows = (raw.widgetData && raw.widgetData.length ? raw.widgetData : [["Rubber Ducky", "Misting"]]).slice(0, 5);
  const widgetScreen = `<div style="width:412px;height:732px;background:linear-gradient(170deg,#4a6b5a,#22332a 60%,#151d17);position:relative;font-family:system-ui,sans-serif">
    <div style="position:absolute;top:40px;left:0;right:0;text-align:center;color:#fff;font-size:64px;font-weight:300">9:41</div>
    <div style="position:absolute;top:120px;left:0;right:0;text-align:center;color:#e6efe8;font-size:16px">Thursday, December 24</div>
    <div style="position:absolute;top:200px;left:24px;right:24px;background:#22160d;border-radius:24px;padding:18px 20px;box-shadow:0 10px 30px rgba(0,0,0,.45);border:1px solid #4a3423">
      <div style="display:flex;justify-content:space-between;align-items:baseline"><b style="color:#b9eaa0;font-family:Georgia,serif;font-size:21px">Due Today</b><span style="color:#b3ab94;font-size:14px">${rows.length} Of 3 Colonies</span></div>
      ${rows.map(([n, w]) => `<div style="margin-top:12px;color:#efe6d0;font-size:17px">${n} <span style="color:#b3ab94">— ${w}</span></div>`).join("")}
    </div>
    <div style="position:absolute;bottom:60px;left:0;right:0;display:flex;justify-content:space-around">${["#b9eaa0", "#a3afb8", "#6f8fa8", "#b8643f"].map((c) => `<div style="width:62px;height:62px;border-radius:18px;background:${c};opacity:.85"></div>`).join("")}</div></div>`;
  const f = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  for (let i = 0; i < CAPS.length; i++) {
    const [cap, k] = CAPS[i];
    const screen = k === "widget" ? `<div style="transform:scale(2.0);transform-origin:top left;width:412px;height:732px">${widgetScreen}</div>` : `<img src="data:image/png;base64,${raw[k]}" style="width:824px;height:1464px;display:block">`;
    await f.setContent(`<body style="margin:0;width:1080px;height:1920px;background:radial-gradient(ellipse at 30% 0%,#4a3020,#140b06 70%);font-family:Georgia,serif;overflow:hidden">
      <div style="height:330px;display:flex;align-items:center;justify-content:center;padding:0 70px;box-sizing:border-box;text-align:center;color:#b9eaa0;font-size:68px;font-weight:600;line-height:1.15">${cap}</div>
      <div style="margin:0 auto;width:824px;height:1464px;border-radius:48px;overflow:hidden;border:6px solid #b9eaa0;box-shadow:0 20px 60px rgba(0,0,0,.6)">${screen}</div></body>`);
    await f.screenshot({ path: path.join(here, "screenshots", `${i + 1}-${k}.png`) });
  }
  await b.close();
  console.log("made icon-512.png, feature-graphic.png and 7 screenshots in apps/isopod/store");
})().catch((e) => { console.error(e); process.exit(1); });
