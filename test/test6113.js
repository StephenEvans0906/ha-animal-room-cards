// Corkbark Govee sensors in the app, Govee Cloud (test6113), against a pretend Govee server through CapacitorHttp: Add
// Sensor → ☁️ Govee Cloud asks for the API key (blank and refused keys said in the sheet, nothing kept), a good key is kept
// in the phone's encrypted store only (never in the app's data, a backup or the plain storage), the sensors are listed,
// a tap saves one on the animal, and its page reads it (Refresh, Govee down: the last value and Try Again). Govee is only
// told the key and the sensor, never an animal's name. Forget API Key removes it. Also: a store build keeps all of it
// (scripts/roomapp-store.js passes and rgovee.js is whole), and the Android / iPhone permissions are declared.
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process");
const { boot, sleep } = require("./reptile-app-rig.js");
const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const until = async (fn, what, ms = 3000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error(`timed out: ${what}`); await sleep(15); } };
const NOW = new Date("2026-12-24T12:00:00").getTime();
const KEY = "a1b2c3d4-govee-key";
const API = "https://openapi.api.govee.com/router/api/v1";

(async () => {
  // ---- the pretend Govee server and the phone's encrypted store ----
  const srv = { calls: [], down: false };
  const devices = [
    { sku: "H5179", device: "D1:00", deviceName: "Gecko Tank", type: "devices.types.thermometer", capabilities: [{ instance: "sensorTemperature" }, { instance: "sensorHumidity" }] },
    { sku: "H5100", device: "D2:00", deviceName: "Frog Room", type: "devices.types.sensor", capabilities: [{ instance: "sensorTemperature" }] },
  ];
  const HttpPlug = {
    request: async (o) => {
      srv.calls.push(JSON.parse(JSON.stringify(o)));
      if (srv.down) throw new Error("The Internet connection appears to be offline.");
      if (o.headers["Govee-API-Key"] !== KEY) return { status: 401, data: { code: 401, message: "Invalid API Key" } };
      if (o.url === API + "/user/devices") return { status: 200, data: { code: 200, message: "success", data: devices } };
      if (o.url === API + "/device/state") return { status: 200, data: { code: 200, msg: "success", payload: { ...o.data.payload, capabilities: [{ instance: "online", state: { value: true } }, { instance: "sensorTemperature", state: { value: 84.2 } }, { instance: "sensorHumidity", state: { value: { currentHumidity: 41 } } }] } } };
      return { status: 404, data: {} };
    },
  };
  const secure = {};
  const SS = { get: async ({ key }) => { if (!(key in secure)) throw new Error("Item with given key does not exist"); return { value: secure[key] }; }, set: async ({ key, value }) => { secure[key] = value; return { value: true }; }, remove: async ({ key }) => { delete secure[key]; return { value: true }; } };
  const t = await boot({}, NOW, (w) => { w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { CapacitorHttp: HttpPlug, SecureStoragePlugin: SS } }; });
  const { w, $, click, fill, toast, addAnimal } = t;
  const db = () => w.__reptile.db, rec = () => JSON.parse(db().lists.animals.find((i) => i.summary === "Verde").description);
  await addAnimal("Verde");
  db().apply(w.ReptileLogic.update(db().forLogic(), { animal: "Verde", changes: { tgt: { dayStart: 7, dayEnd: 19, tDay: [78, 88], rhDay: [40, 60] } } }, NOW, { tz: -420 }));
  db().settings.pro = true; await db().save();
  const id = rec().id;
  const page = async (tab) => { await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${id}"]`); if (tab) await click(`[data-act="atab"][data-t="${tab}"]`); };
  const err = () => ($("#sherr") && !$("#sherr").classList.contains("hidden") ? $("#sherr").textContent : "");

  // ---- the key ----
  await page("details");
  await click('[data-act="gvadd"]'); await click('.sheet [data-act="gvcloud"]'); await sleep(30);
  assert.strictEqual(w.__reptile.ui.sheet.kind, "gvkey", "no key yet: asked for it");
  assert.ok(/Apply For API Key/.test($(".sheet").textContent) && /Kept on this phone only/.test($(".sheet").textContent) && $("#gv_key").type === "password");
  await click('.sheet [data-act="save"]'); await sleep(30);
  assert.strictEqual(err(), "⚠️ Paste Your Govee API Key");
  fill("gv_key", "wrong-key"); await click('.sheet [data-act="save"]'); await sleep(50);
  assert.strictEqual(err(), "⚠️ Govee Didn't Accept That API Key");
  assert.deepStrictEqual(Object.keys(secure), [], "a refused key isn't kept");
  fill("gv_key", "  " + KEY + " "); await click('.sheet [data-act="save"]'); await until(() => w.__reptile.ui.sheet && w.__reptile.ui.sheet.kind === "gvlist", "the sensor list");
  assert.strictEqual(toast(), "✅ Govee Key Saved: 2 Sensors Found");
  assert.deepStrictEqual(secure, { "corkbark.govee.key": KEY }, "kept in the encrypted store");
  const plain = () => { let s = ""; for (let i = 0; i < w.localStorage.length; i++) s += w.localStorage.key(i) + w.localStorage.getItem(i === -1 ? "" : w.localStorage.key(i)); return s; };
  assert.ok(!plain().includes(KEY), "not in the app's plain storage");
  assert.ok(!JSON.stringify(db().settings).includes(KEY), "not in the app's settings");
  assert.ok(!(await db().exportBackup(new Date(NOW))).includes(KEY), "not in a backup");
  assert.ok(srv.calls.every((c) => c.url.startsWith(API) && c.headers["Govee-API-Key"]), "only Govee's API, with its header");

  // ---- pick a sensor; the page reads it ----
  const names = [...w.document.querySelectorAll('.sheet [data-act="gvcpick"]')].map((b) => b.textContent);
  assert.deepStrictEqual(names, ["Gecko TankH5179", "Frog RoomH5100"]);
  await click('.sheet [data-act="gvcpick"][data-i="0"]'); await sleep(40);
  assert.strictEqual(toast(), "✅ Sensor Added To Verde: Gecko Tank");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(rec().govee)), { src: "cloud", sku: "H5179", device: "D1:00", model: "H5179", name: "Gecko Tank" });
  assert.ok(!JSON.stringify(rec()).includes(KEY), "the record has no key");
  await page();
  const row = () => ($(".gvrow") ? $(".gvrow").textContent.replace(/\s+/g, " ") : "");
  await until(() => /84\.2°F/.test(row()), "the cloud reading");
  assert.ok(/🌡️ 84\.2°F · 💧 41% · In Range/.test(row()) && /Day Target 78–88°F, 40–60% · Updated Just Now · 📡 Govee Cloud/.test(row()) && $(".gvrow").classList.contains("s-ok"), row());
  await click('.gvrow [data-act="gvrefresh"]'); await until(() => /Reading Updated/.test(toast()), "refresh");
  srv.down = true;
  await click('.gvrow [data-act="gvrefresh"]'); await until(() => /Couldn't Reach Govee/.test(toast()), "down");
  assert.strictEqual(toast(), "⚠️ Couldn't Reach Govee: Check The Phone Is Online");
  await until(() => /Try Again/.test(row()), "Try Again");
  assert.ok(/84\.2°F/.test(row()) && /Last Known · Updated/.test(row()), row());
  srv.down = false;
  assert.ok(!JSON.stringify(srv.calls).includes("Verde"), "Govee never hears an animal's name");
  assert.ok(srv.calls.filter((c) => c.method === "POST").every((c) => c.data.payload.sku === "H5179" && c.data.payload.device === "D1:00"));

  // ---- the key saved: straight to the list; Forget API Key ----
  await page("details");
  await click('[data-act="gvadd"]'); await click('.sheet [data-act="gvcloud"]'); await until(() => w.__reptile.ui.sheet && w.__reptile.ui.sheet.kind === "gvlist", "list again");
  await click('.sheet [data-act="gvforget"]'); await sleep(30);
  assert.strictEqual(toast(), "✅ Govee API Key Removed From This Phone");
  assert.deepStrictEqual(secure, {});
  const src = read("apps/reptile/www/rgovee.js");
  assert.ok(!/console\./.test(src), "rgovee.js writes nothing to the log");

  // ---- a store build keeps it all ----
  const R = require("../scripts/roomapp-store.js");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "govee-store-")), cork = path.join(tmp, "www");
  try {
    fs.cpSync(path.join(ROOT, "apps/reptile/www"), cork, { recursive: true });
    fs.rmSync(path.join(cork, "link.js"), { force: true });
    fs.writeFileSync(path.join(cork, "build.json"), JSON.stringify({ number: 1, store: "play", proForAll: false }));
    const cfg = JSON.parse(read("apps/reptile/app.config.json"));
    const r = cp.spawnSync(process.execPath, [path.join(ROOT, "scripts/roomapp-store.js"), cork, "--name", cfg.appName, "--id", cfg.appId], { encoding: "utf8" });
    assert.strictEqual(r.status, 0, "the store build passes: " + r.stdout + r.stderr);
    assert.strictEqual(fs.readFileSync(path.join(cork, "rgovee.js"), "utf8"), src, "rgovee.js is whole in a store build");
    assert.ok(/<script src="rgovee\.js"><\/script>/.test(fs.readFileSync(path.join(cork, "index.html"), "utf8")), "and loaded");
    const app = fs.readFileSync(path.join(cork, "rapp.js"), "utf8");
    assert.ok(app.includes("GV = W.CorkbarkGovee.attach(") && app.includes("if (GV) body += GV.html(a);") && app.includes("GV.details(a)"), "rapp.js's hooks survive the cut");
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }

  // ---- permissions and the plugin ----
  const man = read("apps/reptile/android/app/src/main/AndroidManifest.xml");
  assert.ok(/android\.permission\.BLUETOOTH_SCAN" android:usesPermissionFlags="neverForLocation"/.test(man), "scan without location");
  assert.ok(/android\.permission\.BLUETOOTH_CONNECT"/.test(man));
  for (const p of ["BLUETOOTH", "BLUETOOTH_ADMIN", "ACCESS_FINE_LOCATION"]) assert.ok(new RegExp(`android\\.permission\\.${p}" android:maxSdkVersion="30"`).test(man), p + " only up to Android 11");
  assert.ok(/<key>NSBluetoothAlwaysUsageDescription<\/key>\s*<string>[^<]*Govee[^<]*<\/string>/.test(read("apps/reptile/ios/App/App/Info.plist")), "the iPhone's Bluetooth text");
  assert.ok(/"@capacitor-community\/bluetooth-le": "\^9\./.test(read("apps/reptile/package.json")), "the plugin is a dependency");
  assert.ok(/Govee Sensors/.test(read("site/reptile-privacy.html")), "the privacy page says what leaves the phone");
  console.log("test6113 ok: Govee Cloud: key on this phone only, list, pick, read, errors, forget; store build and permissions");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
