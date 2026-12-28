// Store pack images for Leaflitter, from the real app (apps/isopod/www, browser preview) with made-up colonies like a real
// keeper's (Dairy Cow, Rubber Ducky, Zebra, Powder Orange, Magic Potion, linked to the species guide as the Add sheet does):
//   icon-512.png (docs/design/icons/leaflitter.svg), feature-graphic.png (1024×500),
//   screenshots/1-8 (1080×1920, a Title Case caption over the phone screen). Every screen is the real app: no mock-ups.
// node apps/isopod/scripts/build.js && node apps/isopod/store/make-store.js        (all)
// node apps/isopod/store/make-store.js 3 6                                        (just screenshots 3 and 6; art too)
// The clock is fixed to Sun Dec 20 2026 10:00 (Arizona). The name comes from app.config.json (run again after a rename).
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const here = __dirname, www = path.join(here, "..", "www", "index.html");
const cfg = JSON.parse(fs.readFileSync(path.join(here, "..", "app.config.json"), "utf8"));
const NAME = cfg.appName;
const NOW = "2026-12-20T10:00:00";
const ICON = fs.readFileSync(path.join(here, "..", "native", "icon", "leaflitter.svg"), "utf8").replace("<svg ", '<svg style="display:block;width:100%;height:100%" '); // the app icon (scripts/make-icons.js uses the same file)
const CARD = "isopod-room-card";
const tap = (q, sel) => q.locator(`${CARD} >> ${sel}`).first().click();
const breed = (q, t) => q.evaluate((t) => ARC.ISOBREED.open(document.querySelector("isopod-room-card"), t), t);
const SHOTS = [
  ["Every Colony At A Glance", "colonies", async () => {}],
  ["Counts, Care And History For Each Bin", "bin", async (q) => { await tap(q, '[data-open="Dairy Cow"]'); }],
  ["See What's Due Today", "today", async (q) => { await tap(q, '[data-tab="today"]'); }],
  ["Misting, Feeding And Notes In A Few Taps", "log", async (q) => { await tap(q, '[data-tab="log"]'); }],
  [null, "guide", async (q) => { // the caption counts the guide's entries
    await q.evaluate(async () => { const G = ARC.ISOGUIDE; for (let i = 0; i < 40 && !G.ensure(); i++) await new Promise((r) => setTimeout(r, 100)); });
    await q.evaluate(() => { const c = document.querySelector("isopod-room-card"); ARC.ISOGUIDE.open(c, null); const s = c._state; s.gSel = "laevis-dairy-cow"; c._render(); });
    await q.waitForTimeout(150); await q.evaluate(() => { const a = document.querySelector("isopod-room-card").shadowRoot.activeElement; if (a) a.blur(); }); // (no focus ring on the title)
    // the guide feature: its Bin Mates section (the springtails that suit its bin, why it keeps its own bin) right under its name;
    // the care facts between are left out for the shot (shot 2 shows a care card), so nothing is cut at either edge
    await q.evaluate(() => { const R = document.querySelector("isopod-room-card").shadowRoot, m = R.getElementById("gmixes"), sci = R.querySelector(".gsci");
      if (!m || !sci) throw new Error("no Bin Mates on the species page");
      for (let n = sci.nextElementSibling; n && n !== m; n = n.nextElementSibling) n.style.display = "none";
      const add = R.getElementById("gaddsp"); if (add) add.style.display = "none"; });
    await q.waitForTimeout(200);
  }],
  ["Split A Colony Into New Bins", "split", async (q) => { await breed(q, "split"); await q.locator(`${CARD} >> #sp_n`).fill("2"); await q.locator(`${CARD} >> #sp_each`).fill("10"); }],
  ["Every Sale And Trade, With Top Buyers", "sales", async (q) => { await breed(q, "sales"); }],
  ["Sales, Purchases And Profit By Year", "money", async (q) => { await tap(q, '[data-tab="money"]'); }],
];

// made-up colonies and a few months of log: each entry is made with the page clock on its own day (10 AM), oldest first,
// so counts, recounts and history come out as they would for a keeper who logged as they went
const COLONIES = [["Dairy Cow", "40", "laevis-dairy-cow", 150], ["Rubber Ducky", "12", "cubaris-rubber-ducky", 140], ["Zebra", "30", "armadillidium-maculatum", 120],
  ["Powder Orange", "50", "pruinosus-powder-orange", 110], ["Magic Potion", "20", "vulgare-magic-potion", 60]];
const LOGS = [
  [100, { species: "Dairy Cow", event: "Mancae Spotted" }], [90, { species: "Rubber Ducky", event: "Misted & Fed" }],
  [75, { species: "Powder Orange", event: "Count Update", quantity: "80-100" }], [60, { species: "Dairy Cow", event: "Count Update", quantity: "70" }],
  [45, { species: "Zebra", event: "Mancae Spotted" }], [40, { species: "", event: "Bought", what: "Oak Leaf Litter", price: "14.99", cat: "Substrate" }],
  [30, { species: "Rubber Ducky", event: "Count Update", quantity: "20" }], [25, { species: "Zebra", event: "Count Update", quantity: "55" }],
  [20, { species: "Rubber Ducky", event: "Sold", quantity: "6", price: "30", buyer: "Reptile Expo", cat: "Isopods" }],
  [14, { species: "Zebra", event: "Sold", quantity: "12", price: "48", buyer: "Local Keeper", cat: "Isopods" }],
  [12, { species: "", event: "Bought", what: "Cuttlebone", price: "6.50", cat: "Supplies" }],
  [13, { species: "Dairy Cow", event: "Calcium" }], [13, { species: "Zebra", event: "Calcium" }], [12, { species: "Rubber Ducky", event: "Calcium" }],
  [12, { species: "Magic Potion", event: "Calcium" }], [7, { species: "Zebra", event: "Protein" }], [7, { species: "Powder Orange", event: "Protein" }],
  [9, { species: "Rubber Ducky", event: "Misted & Fed" }], [8, { species: "Dairy Cow", event: "Sold", quantity: "10", price: "35", buyer: "Reptile Expo", cat: "Isopods" }],
  [6, { species: "Powder Orange", event: "Calcium" }], [5, { species: "Dairy Cow", event: "Protein" }], [4, { species: "Dairy Cow", event: "Mancae Spotted" }],
  [3, { species: "Dairy Cow", event: "Count Update", quantity: "85" }], [3, { species: "Magic Potion", event: "Count Update", quantity: "30-40" }],
  [2, { species: "Zebra", event: "Misted & Fed" }], [2, { species: "Powder Orange", event: "Misted & Fed" }], [1, { species: "Magic Potion", event: "Misted & Fed" }],
  [1, { species: "Dairy Cow", event: "Misted & Fed" }],
];
async function seed(q) {
  const at = (ago) => new Date(new Date(NOW).getTime() - ago * 864e5);
  const run = (s, d) => q.evaluate(async ([s, d]) => {
    const r = await IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: s, service_data: d });
    if (r && r.ok === false) throw new Error(JSON.stringify(d) + " " + r.error);
  }, [s, d]);
  await q.evaluate(async () => { const G = ARC.ISOGUIDE; for (let i = 0; i < 40 && !G.ensure(); i++) await new Promise((r) => setTimeout(r, 100)); if (!G.ensure()) throw new Error("the species guide didn't load"); });
  const steps = COLONIES.map(([species, count, id, ago]) => [ago, "isopod_add", { species, count, gid: id }]).concat(LOGS.map(([ago, d]) => [ago, "isopod_log", d]));
  steps.sort((x, y) => y[0] - x[0]);
  let k = 0;
  for (const [ago, s, d] of steps) {
    await q.clock.setFixedTime(new Date(at(ago).getTime() + ++k * 60e3));
    if (s === "isopod_add") {
      const g = await q.evaluate((id) => { const G = ARC.ISOGUIDE, e = G.byId(id); return e ? { guide: e.id, tgt: G.targets(e), care: G.careCard(e) } : null; }, d.gid);
      if (!g) throw new Error("no guide entry " + d.gid);
      await run(s, { species: d.species, count: d.count, ...g });
    } else await run(s, { ...d, date: at(ago).toISOString().slice(0, 10) });
  }
  await q.clock.setFixedTime(new Date(NOW));
  await q.evaluate(() => { IsoApp.local.notify && IsoApp.local.notify(); document.getElementById("toast").classList.add("hidden"); });
}

async function main() {
  const want = process.argv.slice(2).map(Number).filter(Boolean);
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
  const f = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  for (let i = 0; i < SHOTS.length; i++) {
    if (want.length && !want.includes(i + 1)) continue;
    let [cap, k, steps] = SHOTS[i];
    const q = await b.newPage({ viewport: { width: 412, height: 732 }, deviceScaleFactor: 2.62, colorScheme: "dark", locale: "en-US", timezoneId: "America/Phoenix" });
    const errs = []; q.on("pageerror", (e) => errs.push(e.message));
    await q.clock.setFixedTime(new Date(NOW));
    await q.goto("file://" + www); await q.evaluate(() => localStorage.clear()); await q.reload(); await q.waitForTimeout(400);
    await seed(q);
    await q.reload(); await q.waitForTimeout(400); // (the saved data, opened as a keeper would find it)
    await steps(q);
    if (!cap) cap = `Which Springtails Suit Each Of ${await q.evaluate(() => ARC.ISOGUIDE.count())} Species And Morphs`;
    await q.evaluate(() => document.getElementById("toast").classList.add("hidden"));
    await q.waitForTimeout(300);
    const raw = (await q.screenshot()).toString("base64");
    if (errs.length) throw new Error(k + ": page errors: " + errs.join("; "));
    await q.close();
    await f.setContent(`<body style="margin:0;width:1080px;height:1920px;background:radial-gradient(ellipse at 30% 0%,#4a3020,#140b06 70%);font-family:Georgia,serif;overflow:hidden">
      <div style="height:330px;display:flex;align-items:center;justify-content:center;padding:0 70px;box-sizing:border-box;text-align:center;text-wrap:balance;color:#b9eaa0;font-size:68px;font-weight:600;line-height:1.15">${cap}</div>
      <div style="margin:0 auto;width:824px;height:1464px;border-radius:48px;overflow:hidden;border:6px solid #b9eaa0;box-shadow:0 20px 60px rgba(0,0,0,.6)"><img src="data:image/png;base64,${raw}" style="width:824px;height:1464px;display:block"></div></body>`);
    await f.screenshot({ path: path.join(here, "screenshots", `${i + 1}-${k}.png`) });
    console.log(`wrote apps/isopod/store/screenshots/${i + 1}-${k}.png  (${cap})`);
  }
  await b.close();
  console.log("made icon-512.png and feature-graphic.png in apps/isopod/store");
}

// (scripts/roomapp-ios-shots.js takes the same shots and colonies for the App Store pictures)
module.exports = { SHOTS, seed, NOW };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
