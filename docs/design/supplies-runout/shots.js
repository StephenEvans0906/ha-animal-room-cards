// Screenshots for the supplies run-out work (docs/design/supplies-runout/*.png) from the real app (app/www, the card from
// cards/), with made-up data and the clock fixed to Sun Dec 20 2026 10:00. Run: node docs/design/supplies-runout/shots.js
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs"), http = require("http");
const ROOT = path.join(__dirname, "../../.."), WWW = path.join(ROOT, "app", "www"), OUT = __dirname;
const NOW = "2026-12-20T10:00:00";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml" };
const serve = () => new Promise((res) => {
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split("?")[0]); if (p === "/") p = "/index.html";
    if (p === "/build.json") { r.writeHead(200, { "content-type": "application/json" }); return r.end(JSON.stringify({ number: 1, commit: "0000000", date: "2026-12-20" })); }
    const file = p.startsWith("/card/") ? path.join(ROOT, "cards", path.basename(p)) : path.join(WWW, path.normalize(p));
    fs.readFile(file, (e, d) => { if (e) { r.writeHead(404); return r.end("no"); } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "text/plain" }); r.end(d); });
  });
  srv.listen(0, "127.0.0.1", () => res(srv));
});
const day = (n) => { const d = new Date(NOW); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
function steps() {
  const out = [["fish_tank_update", { add: true, tank: "Planted 40", changes: { group: "Fish", size: "40 gal", volume: 40, volumeUnit: "gal", wcDays: 7, equipmentList: [{ name: "CO2 Cylinder", kind: "co2" }, { name: "Canister Filter", kind: "canister", every: 30 }], doses: [{ what: "Easy Green", amount: 4, unit: "mL", every: 2 }] } }]];
  for (let n = 40; n >= 1; n -= 2) out.push(["fish_log", { tank: "Planted 40", type: "dose", what: "Easy Green", date: day(n), extra: { amount: n % 6 ? 4 : 6, unit: "mL" } }]);
  for (const n of [49, 21, 7]) out.push(["fish_log", { tank: "Planted 40", type: "dose", what: "Root Tabs", date: day(n), extra: { amount: 2, unit: "tablets" } }]);
  for (const n of [150, 99, 50]) out.push(["fish_log", { tank: "Planted 40", type: "filter", what: "CO2 Cylinder", date: day(n), extra: { act: "Refilled" } }]);
  return out;
}
const SUP = [
  ["Easy Green", { qty: 1, unit: "bottles", size: 500, sizeU: "mL", ml0: 80, mlDay: day(0), lowDays: 14, remind: true }],
  ["Flourish Excel", { qty: 2, unit: "bottles", size: 16.9, sizeU: "fl oz", ml0: 420, mlDay: day(0) }],
  ["Root Tabs", { qty: 22, unit: "tabs", qDay: day(0) }],
  ["CO2 Cylinder", { size: 5, sizeU: "lb" }],
  ["Prime", { qty: 2, unit: "bottles", low: 1 }],
];
(async () => {
  const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, timezoneId: "America/Phoenix", colorScheme: "dark", locale: "en-US" });
  await ctx.addInitScript(() => {
    try { window.localStorage.setItem("fishroom/pref.moneyTile", "small"); window.localStorage.setItem("fishroom/pref.tipsSeen", "1"); } catch (e) {}
    const files = {};
    window.Capacitor = { isNativePlatform: () => true, Plugins: {
      Filesystem: { async readFile({ path }) { if (!(path in files)) throw new Error("File does not exist"); return { data: files[path] }; }, async writeFile({ path, data }) { files[path] = data; return { uri: "file:///" + path }; }, async stat({ path }) { if (!(path in files)) throw new Error("File does not exist"); return {}; }, async deleteFile({ path }) { delete files[path]; }, async readdir() { return { files: [] }; }, async mkdir() {} },
      Share: { async share() {} }, Browser: { async open() {}, async close() {} }, App: { addListener() { return { remove() {} }; }, async getLaunchUrl() { return undefined; } },
      Clipboard: { async write() {} }, SecureStoragePlugin: { async get() { throw new Error("no"); }, async set() { return { value: true }; }, async remove() { return { value: true }; } },
      CapacitorHttp: { async request() { throw new Error("offline"); } }, StatusBar: { async setBackgroundColor() {}, async setStyle() {} },
      LocalNotifications: { async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; }, async schedule() {}, async cancel() {}, async getPending() { return { notifications: [] }; } },
    } };
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error("pageerror:", e.message));
  await page.clock.install({ time: new Date(NOW) });
  await page.goto(url);
  await page.waitForFunction(() => { const c = document.querySelector("fish-room-card"); return c && c._hass && c.shadowRoot; }, null, { timeout: 15000 });
  const bad = await page.evaluate(async ([list, sup]) => {
    const c = document.querySelector("fish-room-card"), bad = [];
    for (const [service, data] of list) { const r = await c._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }); if (!r || !r.response || r.response.ok === false) bad.push(service); }
    for (const [name, d] of sup) await c._hass.callService("todo", "add_item", { entity_id: "todo.fish_supplies", item: name, description: JSON.stringify({ id: "sup-" + name.replace(/\W/g, ""), ...d, ...(d.ml0 != null ? { mlAt: Date.now() } : {}), ...(d.qDay ? { qAt: Date.now() } : {}) }) });
    c._render();
    return bad;
  }, [steps(), SUP]);
  if (bad.length) throw new Error("seed: " + bad.join());
  await page.waitForTimeout(500);
  const shot = async (name, sel) => { await page.waitForTimeout(300); const h = page.locator("fish-room-card").locator(sel).first(); await h.scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(OUT, name) }); console.log("wrote", name); };
  // 1. Supplies on the Tanks tab
  await page.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot; R.querySelector(".suplist").scrollIntoView({ block: "center" }); });
  await shot("1-supplies.png", ".suplist");
  // 2. Edit Supply
  await page.evaluate(() => { const c = document.querySelector("fish-room-card"), x = c._model().supplies.find((y) => y.name === "Easy Green"); Object.assign(c._state, { modal: "supply", supEdit: x.uid }); c._edBase = JSON.parse(c._items("todo.fish_supplies").find((y) => y.uid === x.uid).description).updated; c._render(); });
  await shot("2-edit-supply.png", "#sp_size");
  // 3. Today's Running Low line
  await page.evaluate(() => { const c = document.querySelector("fish-room-card"); Object.assign(c._state, { modal: null, supEdit: null }); c.appTab("today"); c._render(); const R = c.shadowRoot; const l = R.querySelector(".todayrun"); if (l) l.scrollIntoView({ block: "center" }); });
  await shot("3-today.png", ".todayrun");
  // 4. the tank's Equipment: CO2's next refill
  await page.evaluate(() => { const c = document.querySelector("fish-room-card"); c.appTab("tanks"); c._state.open = c._model().tanks[0].uid; c._render(); });
  await page.waitForTimeout(300);
  await page.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot; const tab = [...R.querySelectorAll("[role=tab], .tptabs button, [data-tptab]")].find((b) => /Overview/i.test(b.textContent)); if (tab) tab.click(); });
  await page.waitForTimeout(300);
  await page.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot; const g = [...R.querySelectorAll(".kv.gear")].find((x) => /CO2/.test(x.textContent)); if (g) g.scrollIntoView({ block: "center" }); });
  await shot("4-co2-equipment.png", ".kv.gear");
  // 5. a dose's toast
  await page.evaluate(() => { const c = document.querySelector("fish-room-card"); c._state.open = null; c.appTab("tanks"); c._render(); });
  await page.evaluate(async () => { const c = document.querySelector("fish-room-card"); await c._logVia("fish_log", { tank: c._model().tanks[0].id, type: "dose", what: "Easy Green", extra: { amount: 4, unit: "mL" } }, "", "todo.fish_log"); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, "5-dose-toast.png") }); console.log("wrote 5-dose-toast.png");
  const toast = await page.evaluate(() => (document.getElementById("toast") || {}).textContent || "");
  console.log("toast:", toast);
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
