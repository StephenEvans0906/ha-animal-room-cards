// Screenshots of the Isopod Grove dashboard card in Leaflitter's look (layout: "app", host: "dashboard") beside the Leaflitter
// app's same screens, with the same colonies. 412x915 (deviceScaleFactor 1), plus Colonies at 1280x800 with a sidebar.
//   npm run build && NODE_PATH=$(npm root -g) node docs/design/applook/iso/capture.js
// 1. Builds the app's web folder into a scratch folder (ISO_WWW: apps/isopod/www is left alone), opens it, loads its
//    sample colonies (and the polish captures' three extra entries), screenshots the app, then copies its lists out.
// 2. Writes a page shaped like Home Assistant's panel view (its 56px header, --header-height; a 256px sidebar on the
//    desktop shot) loading dist/ha-animal-room-cards.js, then app-look.js made from build/applook-iso.json (as
//    dist/app-look.js will be: a file of its own, with an applook/ folder beside it for the logo and font), and one card.
//    Its fake `hass` is the Leaflitter app's own stand-in (apps/isopod/src/isohass.js + isoscripts.js) over the copied
//    lists, so saves work as they would against Home Assistant's scripts. Those two files are only this page's pretend
//    Home Assistant: they are not in the dashboard resource.
// 3. Puts each pair side by side: compare-*.png (Dashboard left, App right).
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { execFileSync } = require("child_process");
const root = path.join(__dirname, "../../../..");
const out = __dirname;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "applook-iso-"));
const www = path.join(tmp, "www");
execFileSync(process.execPath, [path.join(root, "apps/isopod/scripts/build.js")], { env: { ...process.env, ISO_WWW: www }, stdio: "inherit" });
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

// the dashboard resource, as the coordinator's build will make it, and its applook/ folder
const site = path.join(tmp, "site");
fs.mkdirSync(path.join(site, "applook"), { recursive: true });
fs.copyFileSync(path.join(root, "dist/ha-animal-room-cards.js"), path.join(site, "ha-animal-room-cards.js"));
for (const f of fs.readdirSync(path.join(root, "dist"))) if (/^ha-animal-room-cards\.\w+\.js$/.test(f)) fs.copyFileSync(path.join(root, "dist", f), path.join(site, f));
fs.writeFileSync(path.join(site, "app-look.js"), JSON.parse(read("build/applook-iso.json")).map((f) => `// ${f}\n${read(f)}`).join("\n;\n"));
for (const f of ["cormorant-garamond-600.woff2", "cormorant-garamond-700.woff2", "icon-leaflitter.png"]) fs.copyFileSync(path.join(root, "apps/isopod/src", f), path.join(site, "applook", f));
fs.copyFileSync(path.join(root, "apps/isopod/src/isohass.js"), path.join(site, "fake-isohass.js"));
fs.copyFileSync(path.join(root, "apps/isopod/src/isoscripts.js"), path.join(site, "fake-isoscripts.js"));

const dashPage = (lists, desktop) => `<!DOCTYPE html><html lang="en" style="--header-height: 56px"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  html, body { margin: 0; background: #111; color: #e1e1e1; font-family: Roboto, system-ui, sans-serif; }
  .hd { position: fixed; top: 0; left: ${desktop ? 256 : 0}px; right: 0; height: 56px; z-index: 4; display: flex; align-items: center; gap: 20px; padding: 0 16px; background: #101e24; color: #e1e1e1; font-size: 20px; box-shadow: 0 2px 4px rgba(0,0,0,.4); }
  .sb { position: fixed; top: 0; left: 0; bottom: 0; width: 256px; background: #1c1c1c; border-right: 1px solid #2a2a2a; z-index: 5; padding: 16px; box-sizing: border-box; font-size: 15px; color: #aaa; }
  .sb div { padding: 10px 8px; } .sb .on { color: #fff; background: rgba(3,169,244,.2); border-radius: 8px; }
  #view { padding-top: 56px; margin-left: ${desktop ? 256 : 0}px; }
  .hatoast { position: fixed; left: ${desktop ? 272 : 12}px; bottom: 12px; max-width: 380px; z-index: 10000; background: #323232; color: #fff; padding: 14px 16px; border-radius: 4px; font-size: 14px; box-shadow: 0 3px 8px rgba(0,0,0,.5); display: none; }
</style></head><body>
${desktop ? `<div class="sb"><div style="font-size:20px;color:#fff;padding-bottom:18px">Home Assistant</div><div>Overview</div><div>Reptiles</div><div>Fish Room</div><div class="on">Isopod Grove</div><div>Map</div><div>Logbook</div></div>` : ""}
<div class="hd"><span>☰</span><span>Isopod Grove</span></div>
<div id="view"></div>
<div class="hatoast" id="hatoast"></div>
<script src="ha-animal-room-cards.js"></script>
<script src="app-look.js"></script>
<script src="fake-isoscripts.js"></script>
<script src="fake-isohass.js"></script>
<script>
  // Home Assistant's toast, roughly (the card's "hass-notification")
  let tt = 0; document.addEventListener("hass-notification", (e) => { const t = document.getElementById("hatoast"); t.textContent = (e.detail && e.detail.message) || ""; t.style.display = "block"; clearTimeout(tt); tt = setTimeout(() => { t.style.display = "none"; }, 6000); });
  // pretend Home Assistant: the lists in memory, the scripts as the app runs them
  const lists = ${JSON.stringify(lists)};
  let n = 0;
  const store = { lists, async applyOps(ops) {
    const next = {}; const get = (k) => next[k] || (next[k] = store.lists[k].slice());
    for (const op of ops) { const a = get(op.list);
      if (op.op === "add") a.push({ uid: "ha" + (++n), summary: op.summary, status: op.status === "completed" ? "completed" : "needs_action", description: op.description == null ? "" : String(op.description) });
      else { const i = a.findIndex((x) => x.uid === op.uid); if (i < 0) throw new Error("not found"); if (op.op === "remove") a.splice(i, 1); else { const it = { ...a[i] }; if (op.rename != null) it.summary = op.rename; if (op.description != null) it.description = op.description; if (op.status) it.status = op.status; a[i] = it; } } }
    Object.assign(store.lists, next); return [];
  } };
  const lh = IsoHass.createLocalHass(store, IsoScripts);
  const hass = { ...lh.hass }; delete hass.local; // (as Home Assistant's: no "local" flag)
  const card = document.createElement("isopod-room-card");
  card.setConfig({ type: "custom:isopod-room-card", layout: "app", host: "dashboard", title: "Isopod Grove" });
  document.getElementById("view").appendChild(card);
  card.hass = hass;
  window.__card = card;
</script></body></html>`;

(async () => {
  const b = await chromium.launch();
  const sr = (p, sel) => p.locator(`isopod-room-card >> ${sel}`).first().click();
  const SHOTS = [
    ["01-colonies", async () => {}],
    ["02-today", (p) => sr(p, '[data-tab="today"]')],
    ["03-colony-page", (p) => sr(p, '[data-open="Dairy Cow"]')],
    ["04-log", (p) => sr(p, '[data-tab="log"]')],
    ["05-money", (p) => sr(p, '[data-tab="money"]')],
    ["06-more", (p) => sr(p, '[data-tab="more"]')],
    ["07-log-sheet", (p) => sr(p, "#isofab")],
    ["08-misted-fed", async (p) => { await sr(p, '[data-open="Rubber Ducky"]'); await p.waitForTimeout(300); await sr(p, '#ov [data-q="Misted & Fed"]'); }],
  ];
  // ---- the app ----
  let lists = null;
  const appShot = async (name, steps, vp = { width: 412, height: 915 }) => {
    const p = await b.newPage({ viewport: vp, deviceScaleFactor: 1 });
    await p.addInitScript(() => { localStorage.clear(); window.__isoTapGuardMs = 0; });
    await p.goto("file://" + path.join(www, "index.html")); await p.waitForTimeout(500);
    await p.evaluate(async () => {
      await IsoApp.samples(); await IsoApp.keepSamples(); // (kept: ordinary colonies, as on Home Assistant)
      const run = (d) => IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: d });
      await run({ species: "Rubber Ducky", event: "Misted & Fed", date: new Date(Date.now() - 9 * 864e5).toISOString().slice(0, 10) });
      await run({ species: "Powder Orange", event: "Mold / Mites", note: "Grain mites on the food dish" });
      await run({ species: "Dairy Cow", event: "Count Update", quantity: "55" });
      IsoApp.action("hintok", document.querySelector("isopod-room-card"));
      document.getElementById("toast").classList.add("hidden");
    });
    if (!lists) lists = await p.evaluate(() => { const l = IsoApp.store.lists; return { tanks: l.tanks, log: l.log, supplies: l.supplies, deleted: l.deleted }; });
    await p.waitForTimeout(300);
    await steps(p); await p.waitForTimeout(500);
    await p.screenshot({ path: path.join(out, `app-${name}.png`) });
    await p.close();
  };
  for (const [name, steps] of SHOTS) await appShot(name, steps);
  await appShot("09-colonies-desktop", async () => {}, { width: 1280, height: 800 });
  // ---- the dashboard (the app's sample colonies as Home Assistant's lists; "sample" marks dropped: they're real here) ----
  const unsample = (it) => { try { const d = JSON.parse(it.description || "{}"); if (d && typeof d === "object") { delete d.sample; return { ...it, description: JSON.stringify(d) }; } } catch (e) { /* not JSON */ } return it; };
  const ha = { tanks: lists.tanks.map(unsample), log: lists.log.map(unsample), supplies: lists.supplies, deleted: [] };
  fs.writeFileSync(path.join(site, "phone.html"), dashPage(ha, false));
  fs.writeFileSync(path.join(site, "desktop.html"), dashPage(ha, true));
  const dashShot = async (name, steps, desktop) => {
    const p = await b.newPage({ viewport: desktop ? { width: 1280, height: 800 } : { width: 412, height: 915 }, deviceScaleFactor: 1 });
    const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
    await p.addInitScript(() => { localStorage.clear(); window.__isoTapGuardMs = 0; });
    await p.goto("file://" + path.join(site, desktop ? "desktop.html" : "phone.html")); await p.waitForTimeout(700);
    await steps(p); await p.waitForTimeout(600);
    await p.screenshot({ path: path.join(out, `dash-${name}.png`) });
    if (errs.length) console.log(`dash-${name}: page errors`, errs);
    await p.close();
  };
  for (const [name, steps] of SHOTS) await dashShot(name, steps, false);
  await dashShot("09-colonies-desktop", async () => {}, true);
  // scrolled: the top bar stays under Home Assistant's header, the tab bar at the bottom
  await dashShot("10-colonies-scrolled", async (p) => { await p.mouse.wheel(0, 600); }, false);
  // ---- side by side ----
  const names = SHOTS.map(([n]) => n).concat("09-colonies-desktop");
  for (const n of names) {
    const desk = /desktop/.test(n), w = desk ? 1280 : 412, h = desk ? 800 : 915;
    const p = await b.newPage({ viewport: { width: desk ? w : w * 2 + 24, height: desk ? h * 2 + 80 : h + 40 }, deviceScaleFactor: 1 });
    const img = (f) => `data:image/png;base64,${fs.readFileSync(path.join(out, f)).toString("base64")}`;
    const cell = (label, f) => `<figure style="margin:0"><figcaption style="height:32px;line-height:32px;font:600 15px system-ui;color:#ddd;text-align:center">${label}</figcaption><img src="${img(f)}" width="${w}" height="${h}" style="display:block"></figure>`;
    await p.setContent(`<body style="margin:0;background:#222;display:flex;flex-direction:${desk ? "column" : "row"};gap:${desk ? 8 : 24}px">${cell("Dashboard (app look)", `dash-${n}.png`)}${cell("Leaflitter App", `app-${n}.png`)}</body>`);
    await p.waitForTimeout(200);
    await p.screenshot({ path: path.join(out, `compare-${n}.png`), fullPage: true });
    await p.close();
  }
  await b.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`saved in ${out}`);
})().catch((e) => { console.error(e); process.exit(1); });
