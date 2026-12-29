// Photo sync against a real (local, test) Home Assistant: the phone apps run in a browser with a pretend Capacitor shell
// whose CapacitorHttp is real (Node's fetch), signed in to that Home Assistant; their Sync sends the phone's photos to
// its media folder and brings the dashboard's down. Screens go in docs/design/photosync/.
//   HA_BASE=http://127.0.0.1:8123 HA_TOKEN_FILE=<file with {"access_token": …}> node docs/design/photosync/capture.js <step>
// steps: siphon-send, siphon-get (Siphon), cork-send, cork-get (Corkbark), leaf-send, leaf-get (Leaflitter). The
// dashboard's screens are taken separately (the dashboard itself, signed in to the same Home Assistant).
// (The token is read from the file and never printed.)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "../../..");
const OUT = __dirname;
const BASE = process.env.HA_BASE || "http://127.0.0.1:8123";
const TOKEN = JSON.parse(fs.readFileSync(process.env.HA_TOKEN_FILE, "utf8")).access_token;
const SS = path.join(ROOT, "scripts/store-shots.js");

// CapacitorHttp.request, done in Node
async function nodeHttp(o) {
  const init = { method: o.method || "GET", headers: { ...(o.headers || {}) } };
  if (o.dataType === "formData") {
    delete init.headers["Content-Type"];
    const fd = new FormData();
    for (const e of o.data) if (e.type === "string") fd.append(e.key, e.value); else fd.append(e.key, new Blob([Buffer.from(e.value, "base64")], { type: e.contentType }), e.fileName);
    init.body = fd;
  } else if (o.data != null) init.body = typeof o.data === "string" ? o.data : JSON.stringify(o.data);
  const r = await fetch(o.url, init);
  const buf = Buffer.from(await r.arrayBuffer());
  let data;
  if (o.responseType === "blob") data = buf.toString("base64");
  else { const t = buf.toString("utf8"); try { data = JSON.parse(t); } catch (e) { data = t; } }
  return { status: r.status, data, headers: Object.fromEntries(r.headers.entries()) };
}
const AUTH = () => ({ base: BASE, clientId: BASE + "/", access: TOKEN, refresh: "pretend-refresh", expiresAt: Date.now() + 30 * 864e5, savedAt: Date.now() });

// a shell for the page: Filesystem in localStorage (kept between pages of one context), SecureStorage holding the sign-in,
// the real CapacitorHttp
function shellInit({ auth }) {
  const FSK = "__psfs/";
  const get = (p) => localStorage.getItem(FSK + p), set = (p, d) => localStorage.setItem(FSK + p, d);
  window.__noDownload = true;
  window.open = () => null;
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {
    Filesystem: {
      async readFile({ path: p }) { const d = get(p); if (d == null) throw new Error("File does not exist"); return { data: d }; },
      async writeFile({ path: p, data, directory }) { if (directory === "CACHE") return { uri: "file:///cache/" + p }; set(p, data); return { uri: p }; },
      async deleteFile({ path: p }) { localStorage.removeItem(FSK + p); },
      async readdir({ path: p }) { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(FSK + p + "/")) out.push({ name: k.slice((FSK + p + "/").length), type: "file" }); } return { files: out }; },
      async stat({ path: p }) { if (get(p) == null) throw new Error("File does not exist"); return { mtime: Date.now(), type: "file", size: get(p).length }; }, async mkdir() {}, async rmdir() {},
    },
    SecureStoragePlugin: { async get({ key }) { const v = localStorage.getItem("__ss/" + key); if (v == null) { if (key === "ha-auth" || /auth/.test(key)) return { value: JSON.stringify(auth) }; throw new Error("Item with given key does not exist"); } return { value: v }; }, async set({ key, value }) { localStorage.setItem("__ss/" + key, value); return { value: true }; }, async remove({ key }) { localStorage.removeItem("__ss/" + key); return { value: true }; }, async keys() { return { value: [] }; } },
    CapacitorHttp: { request: (o) => window.__nodeHttp(o) },
    Share: { async share() {} }, Browser: { async open() {}, async close() {}, addListener() { return { remove() {} }; } },
    App: { addListener() { return { remove() {} }; }, async getLaunchUrl() { return undefined; }, async exitApp() {}, async minimizeApp() {}, async getInfo() { return { version: "1.0", build: "1" }; } },
    Clipboard: { async write() {} },
    LocalNotifications: { async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; }, async schedule() {}, async cancel() {}, async getPending() { return { notifications: [] }; } },
    StatusBar: { async setBackgroundColor() {}, async setStyle() {} }, Keyboard: null,
  } };
}

async function phone(b, url, state) {
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme: "dark", locale: "en-US", storageState: state && fs.existsSync(state) ? state : undefined });
  await ctx.exposeFunction("__nodeHttp", nodeHttp);
  await ctx.addInitScript(shellInit, { auth: AUTH() });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error("pageerror:", e.message));
  page.on("console", (m) => { if (m.type() === "error") console.error("console:", m.text().slice(0, 200)); });
  await page.goto(url);
  return { ctx, page };
}
const img = (f) => "data:image/jpeg;base64," + fs.readFileSync(path.join(ROOT, "store/photos", f)).toString("base64");

(async () => {
  const step = process.argv[2];
  const b = await chromium.launch();
  const toasts = (page) => page.evaluate(() => { const t = document.querySelector("#toast, #toastmsg, .toast"); return t ? t.textContent : ""; });
  if (step.startsWith("siphon")) {
    const { serve } = require(SS);
    const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/`;
    const state = path.join(require("os").tmpdir(), "photosync-siphon-state.json"); // (holds the sign-in: never in the repo)
    const { ctx, page } = await phone(b, url, step === "siphon-get" ? state : null);
    await page.waitForFunction(() => { const c = document.querySelector("fish-room-card"); return c && c._hass && c.shadowRoot; }, null, { timeout: 60000 });
    await page.waitForTimeout(6000); // (the Sync on start)
    // a first sync on a new phone asks first: Do It
    if (await page.evaluate(() => !document.getElementById("sync_plan").classList.contains("hidden"))) { await page.evaluate(() => document.getElementById("sp_go").click()); await page.waitForTimeout(10000); }
    await page.waitForFunction(() => document.querySelector("fish-room-card")._model().tanks.length > 0, null, { timeout: 30000 });
    if (step === "siphon-send") {
      // photos taken on the phone: Planted Community and Axolotl Tank
      await page.evaluate(async (list) => {
        const P = window.ARC.photos, c = document.querySelector("fish-room-card");
        const shrink = (src) => new Promise((res) => { const im = new Image(); im.onload = () => { const k = Math.min(1, 1280 / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement("canvas"); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k); cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height); res(cv.toDataURL("image/jpeg", 0.85)); }; im.src = src; });
        for (const [tank, src] of list) { const t = c._model().tanks.find((x) => x.name === tank); await P.add(P.tankKey(t.id), await shrink(src)); }
        P.rev = (P.rev || 0) + 1; c._render();
      }, [["Planted Community", img("1-betta-planted.jpg")], ["Axolotl Tank", img("5-axolotl-ledges.jpg")]]);
    }
    // Sync (Settings → Home Assistant → Sync Now), as the app's own button does
    const msg = await page.evaluate(async () => { const t = []; const el = document.getElementById("toast"); const mo = new MutationObserver(() => t.push(el && el.textContent)); if (el) mo.observe(el, { childList: true, subtree: true, characterData: true }); const btn = document.getElementById("ha_check"); if (btn) btn.click(); await new Promise((r) => setTimeout(r, 12000)); return t.filter(Boolean); });
    console.log("toasts:", JSON.stringify(msg));
    console.log("detail:", await page.evaluate(() => (document.getElementById("ha_detail") || {}).textContent || ""));
    await ctx.storageState({ path: state });
    if (step === "siphon-get") {
      await page.evaluate(() => { const c = document.querySelector("fish-room-card"); c._render(); });
      await page.waitForTimeout(800);
      const t = await page.evaluate(() => { const c = document.querySelector("fish-room-card"); return c._model().tanks.find((x) => x.name === "Guppy Tank").uid; });
      await page.evaluate((uid) => { const c = document.querySelector("fish-room-card"); c._state.open = uid; c._render(); }, t);
      await page.waitForTimeout(1200);
      await page.screenshot({ path: path.join(OUT, "siphon-dashboard-photo-tank-page.png") });
    }
    await ctx.close(); srv.close();
  }
  if (step.startsWith("cork") || step.startsWith("leaf")) {
    const cork = step.startsWith("cork");
    const url = "file://" + path.join(ROOT, cork ? "apps/reptile/www/index.html" : "apps/isopod/www/index.html");
    const state = path.join(require("os").tmpdir(), cork ? "photosync-cork-state.json" : "photosync-leaf-state.json"); // (holds the sign-in: never in the repo)
    const { ctx, page } = await phone(b, url, step.endsWith("-get") ? state : null);
    const link = cork ? "window.__reptile && window.__reptile.link" : "window.IsoApp && window.IsoApp.link";
    await page.waitForFunction(`!!(${link})`, null, { timeout: 30000 });
    await page.waitForTimeout(6000); // (the Sync on start)
    const sync = async () => page.evaluate(async (link) => { const L = eval(link); await L.sync({ manual: true }); if (L.state.plan) await L.sync({ manual: true, approve: true }); await new Promise((r) => setTimeout(r, 1500)); return L.state.detail || ""; }, link);
    console.log("first:", await sync());
    if (step.endsWith("-send")) {
      // photos taken on the phone: Corkbark's Pip; Leaflitter's Dairy Cow
      await page.evaluate(async ({ cork, src }) => {
        const shrink = (src) => new Promise((res) => { const im = new Image(); im.onload = () => { const k = Math.min(1, 1280 / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement("canvas"); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k); cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height); res(cv.toDataURL("image/jpeg", 0.85)); }; im.src = src; });
        const d = await shrink(src);
        if (cork) await window.__reptile.addPhotoUrl("pip", d);
        else { const P = window.ARC.photos; await P.add("tank:iso-ha-b1", d); }
      }, { cork, src: img(cork ? "5-axolotl-ledges.jpg" : "6-cory-driftwood.jpg") });
      console.log("sent:", await sync());
    }
    await ctx.storageState({ path: state });
    if (step.endsWith("-get")) {
      if (cork) {
        await page.evaluate(() => { const X = window.__reptile; X.ui.tab = "animals"; X.ui.animal = "bowser"; X.render(); });
        await page.waitForTimeout(1200);
        await page.screenshot({ path: path.join(OUT, "corkbark-dashboard-photo-on-phone.png") });
      } else {
        await page.evaluate(() => { const c = document.querySelector("isopod-room-card"); if (c && c._render) c._render(); });
        await page.waitForTimeout(1200);
        await page.screenshot({ path: path.join(OUT, "leaflitter-dashboard-photo-on-phone.png") });
      }
    }
    await ctx.close();
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
