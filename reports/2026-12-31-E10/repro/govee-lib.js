// E6 shared helpers: boot Corkbark (test/reptile-app-rig.js) with a pretend @capacitor-community/bluetooth-le plugin,
// a pretend Govee Cloud (CapacitorHttp) and a pretend SecureStoragePlugin. Nothing here talks to a network.
// REPO=<checkout> (default /root/w/e10w).
process.env.TZ = process.env.TZ || "America/Phoenix";
const path = require("path");
const REPO = process.env.REPO || "/root/w/e10w";
const rig = require(path.join(REPO, "test/reptile-app-rig.js"));
const G = require(path.join(REPO, "apps/reptile/www/rgovee.js"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, what, ms = 3000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error(`timed out: ${what}`); await sleep(10); } };

// ---------- advert encoders (the inverse of rgovee.js / govee-ble's formats) ----------
const hex = (a) => Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
// 3 bytes: n = round(t*10)*1000 + round(h*10), top bit = negative temperature
function enc3(tC, h) { const neg = tC < 0; let n = Math.round(Math.abs(tC) * 10) * 1000 + Math.round(h * 10); if (neg) n |= 0x800000; return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff]; }
const le16 = (v) => { const x = v & 0xffff; return [x & 0xff, (x >> 8) & 0xff]; };
// H5075 / H5072: 6 bytes, [0x00, t3, t3, t3, batt|err, 0x00], company 0xEC88
const h5075 = (tC, h, batt = 100, err = false) => [0x00, ...enc3(tC, h), (batt & 0x7f) | (err ? 0x80 : 0), 0x00];
// H5101 / H5110 / H5100 ...: 6 bytes, [0x01, 0x01, t3, t3, t3, batt|err], company 1
const h5101 = (tC, h, batt = 100, err = false) => [0x01, 0x01, ...enc3(tC, h), (batt & 0x7f) | (err ? 0x80 : 0)];
// H5074: 7 bytes, [0x00, <h temp*100, <H hum*100, B batt, 0x02], company 0xEC88
const h5074 = (tC, h, batt = 100) => [0x00, ...le16(Math.round(tC * 100)), ...le16(Math.round(h * 100)), batt, 0x02];
// H5179: 9 bytes, [0xec,0x00,0x01,0x01, <h temp*100, <H hum*100, B batt], company 0x8801 (govee-ble fixture ec0001010a0aa40664)
const h5179 = (tC, h, batt = 100) => [0xec, 0x00, 0x01, 0x01, ...le16(Math.round(tC * 100)), ...le16(Math.round(h * 100)), batt];
const advert = (addr, name, company, bytes, rssi = -60) => ({ device: { deviceId: addr, name }, localName: name, rssi, manufacturerData: { [company]: hex(bytes) } });

// ---------- the pretend Bluetooth plugin ----------
// opts.platform "android" | "ios". Errors are the plugin's own words (Android BluetoothLe.kt "Permission denied." /
// "Bluetooth not enabled."; iOS DeviceManager "BLE permission denied" / "BLE powered off" / "BLE unsupported").
function blePlugin(B) {
  B.calls = B.calls || []; B.adverts = B.adverts || [];
  return {
    initialize: async (o) => { B.calls.push(["initialize", JSON.parse(JSON.stringify(o || {}))]); if (B.initErr) throw new Error(B.initErr); },
    isEnabled: async () => { B.calls.push(["isEnabled"]); return { value: B.enabled !== false }; },
    addListener: async (ev, cb) => { B.calls.push(["addListener", ev]); B.cb = cb; return { remove: async () => {} }; },
    requestLEScan: async (o) => { B.calls.push(["requestLEScan"]); if (B.scanErr) throw new Error(B.scanErr); B.scanning = true; setTimeout(() => { (B.adverts || []).forEach((a) => B.cb && B.cb(JSON.parse(JSON.stringify(a)))); }, 3); },
    stopLEScan: async () => { B.calls.push(["stopLEScan"]); B.scanning = false; },
    connect: async () => { throw new Error("must never connect"); },
  };
}
// ---------- the pretend Govee Cloud ----------
function cloudPlugin(S) {
  S.calls = S.calls || [];
  return {
    request: async (o) => {
      S.calls.push(JSON.parse(JSON.stringify(o)));
      if (S.down) throw new Error("offline");
      if (o.headers["Govee-API-Key"] !== S.key) return { status: 401, data: { code: 401, message: "Invalid API Key" } };
      if (/\/user\/devices$/.test(o.url)) return { status: 200, data: { code: 200, data: S.devices || [] } };
      if (/\/device\/state$/.test(o.url)) { const st = (S.state || {})[o.data.payload.device] || {}; return { status: 200, data: { code: 200, payload: { ...o.data.payload, capabilities: [{ instance: "online", state: { value: st.online !== false } }, { instance: "sensorTemperature", state: { value: st.t } }, { instance: "sensorHumidity", state: { value: st.h } }] } } }; }
      return { status: 404, data: {} };
    },
  };
}
function secureStore(SS) {
  SS.data = SS.data || {};
  return {
    get: async ({ key }) => { if (SS.getErr) throw new Error(SS.getErr); if (!(key in SS.data)) throw new Error("Item with given key does not exist"); return { value: SS.data[key] }; },
    set: async ({ key, value }) => { if (SS.setErr) throw new Error(SS.setErr); SS.data[key] = value; return { value: true }; },
    remove: async ({ key }) => { delete SS.data[key]; return { value: true }; },
  };
}

// boot({ now, store, native, platform, B, S, SS, scanMs, loopMs, saveMs, appListeners })
async function boot(o = {}) {
  const B = o.B || {}, S = o.S || {}, SS = o.SS || {};
  const appL = {};
  const t = await rig.boot(o.store || {}, o.now || Date.parse("2026-12-24T12:00:00"), (w) => {
    w.__goveeScanMs = o.scanMs || 40; w.__goveeLoopMs = o.loopMs || 150; if (o.saveMs) w.__goveeSaveMs = o.saveMs;
    const Plugins = { BluetoothLe: blePlugin(B) };
    if (o.cloud !== false) Plugins.CapacitorHttp = cloudPlugin(S);
    if (o.native) Plugins.SecureStoragePlugin = secureStore(SS);
    if (o.appPlugin) Plugins.App = { addListener: (ev, cb) => { appL[ev] = cb; return { remove() {} }; }, exitApp() {}, getLaunchUrl: async () => ({}) };
    w.Capacitor = { isNativePlatform: () => !!o.native, getPlatform: () => o.platform || (o.native ? "android" : "web"), Plugins };
    if (o.setup) o.setup(w);
  });
  const { w, $ } = t;
  const db = () => w.__reptile.db;
  const recOf = (name) => JSON.parse(db().lists.animals.find((i) => i.summary === name).description);
  const update = async (name, changes, at) => { db().apply(w.ReptileLogic.update(db().forLogic(), { animal: name, changes }, at || w.__now(), { tz: -420 })); await db().save(); w.__reptile.refresh(); };
  const page = async (id, tab) => { await t.click('[data-act="tab"][data-t="animals"]'); await t.click(`[data-act="animal"][data-id="${id}"]`); if (tab) await t.click(`[data-act="atab"][data-t="${tab}"]`); };
  const row = () => ($(".gvrow") ? $(".gvrow").textContent.replace(/\s+/g, " ").trim() : "");
  const readings = () => db().lists.log.map((i) => JSON.parse(i.description)).filter((d) => d.type === "reading");
  return { ...t, B, S, SS, appL, db, recOf, update, page, row, readings };
}

// a tiny report collector: ok(cond, label, detail) prints ✓ / ✗ and remembers
function checker(name) {
  const res = [];
  const ok = (c, label, detail) => { res.push({ ok: !!c, label, detail }); console.log(`${c ? "✓" : "✗"} ${label}${detail !== undefined ? ` :: ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`); return !!c; };
  const done = () => { const bad = res.filter((r) => !r.ok).length; console.log(`\n${name}: ${res.length - bad} ✓, ${bad} ✗ (✗ = a finding or a failed expectation; see report)`); return bad; };
  return { ok, done, res };
}

module.exports = { REPO, G, rig, sleep, until, hex, enc3, h5075, h5101, h5074, h5179, advert, blePlugin, cloudPlugin, secureStore, boot, checker };
