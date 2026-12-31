// Corkbark Pro: Govee thermo-hygrometers on an enclosure (tests 6110-6113). Store builds too (no test-only markers here).
// Two ways to read one:
//   - Bluetooth (the default, no Govee hub): Govee's thermo-hygrometers put their reading in every Bluetooth advertisement
//     (manufacturer data). The phone listens (Capacitor.Plugins.BluetoothLe from @capacitor-community/bluetooth-le, a scan
//     with duplicates allowed, never a connection) while Corkbark is open and in view: a 15 s listen each minute. The byte
//     formats are ported from Home Assistant's govee-ble library (github.com/Bluetooth-Devices/govee-ble, parser.py, MIT),
//     checked against its own test advertisements (test/fixtures/govee-ble-adverts.json, test6110).
//   - Govee Cloud (optional, needs a Govee Wi-Fi hub or gateway): the keeper's own Govee API key (from the Govee Home app)
//     lists their sensors and reads them (Govee OpenAPI, header Govee-API-Key), every 5 minutes while the page is open.
//     The key stays on this phone only: the phone's encrypted store (SecureStoragePlugin) where it has one, never in the
//     app's data, a backup, a sync or a log line.
// The sensor picked is saved on the animal's record as `govee`: { src: "ble", addr, ch?, model, name } or
// { src: "cloud", sku, device, model, name } (synced and backed up like any field: an address, no secret). The reading
// now is kept in memory; "📥 Log It" makes an ordinary Temp / RH entry from the reading shown (the same reading again
// within 10 minutes: "Already Logged", no second entry). For the Growth tab's Temperature and Humidity charts (test6114)
// the readings heard while the app is open are also kept on the animal's record as `goveeHist`: [[epochMinutes, °F, %]],
// one point per 30 minutes, newest last, 90 days at most, hourly past 7 days (numbers only, never History entries), saved
// at most every 5 minutes and when the app goes to the background. It outlives a sensor change or removal.
// The animal page's row looks and judges exactly as the test builds' live row (apps/reptile/link/rlive.js, which store
// builds don't have): the same ranges (record `tgt`: dayStart / dayEnd, tDay / tNight, rhDay / rhNight, ramp hours), the
// same words and colors. test6111 runs both on the same readings, so change them together.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root && typeof root === "object") root.CorkbarkGovee = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";

  // ================= decoding (pure) =================
  const MIN_TEMP = -40, MAX_TEMP = 100, NOT_GOVEE = 76; // (76: Apple's iBeacon part, which some models add)
  const ROCKS = [73, 78, 84, 69, 76, 76, 73, 95, 82, 79, 67, 75, 83]; // "INTELLI_ROCKS", glued onto some packets
  const MODELS = ["H5051", "H5052", "H5071", "H5072", "H5074", "H5075", "H5100", "H5101", "H5102", "H5103", "H5104", "H5105", "H5106", "H5108", "H5110", "H5129", "H5140", "H5174", "H5177", "H5178", "H5179", "GV5179"];
  // bytes from what the plugin hands over: a hex string (the raw plugin, with or without spaces), a DataView, an
  // ArrayBuffer, a typed array or a plain array
  function bytesOf(v) {
    if (v == null) return null;
    if (typeof v === "string") { const h = v.replace(/[^0-9a-f]/gi, ""); if (h.length % 2) return null; const out = new Uint8Array(h.length / 2); for (let i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16); return out; }
    if (typeof DataView !== "undefined" && v instanceof DataView) return new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
    if (typeof ArrayBuffer !== "undefined" && v instanceof ArrayBuffer) return new Uint8Array(v);
    if (ArrayBuffer.isView && ArrayBuffer.isView(v)) return new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
    if (Array.isArray(v)) return Uint8Array.from(v);
    if (typeof v === "object" && v.buffer instanceof ArrayBuffer) return new Uint8Array(v.buffer);
    return null;
  }
  const hasRocks = (d) => { outer: for (let i = 0; i + ROCKS.length <= d.length; i++) { for (let j = 0; j < ROCKS.length; j++) if (d[i + j] !== ROCKS[j]) continue outer; return true; } return false; };
  // govee-ble decode_temp_humid: 3 bytes, the top bit is the sign; temp = (n / 1000 truncated) / 10, humidity = n % 1000 / 10
  function tempHumid(b) {
    const base = (b[0] << 16) + (b[1] << 8) + b[2], neg = base & 0x800000, n = base & 0x7fffff;
    let t = Math.trunc(n / 1000) / 10; if (neg) t = -t;
    return { t, h: (n % 1000) / 10 };
  }
  // 4 bytes: the above, then battery % (low 7 bits) and the error bit
  const thbe = (b) => ({ ...tempHumid(b.subarray(0, 3)), batt: b[3] & 0x7f, err: !!(b[3] & 0x80) });
  const le16s = (b, i) => { const v = b[i] | (b[i + 1] << 8); return v & 0x8000 ? v - 0x10000 : v; };
  const le16 = (b, i) => b[i] | (b[i + 1] << 8);
  // <hHB: temp / 100, humidity / 100, battery
  const hHB = (b, i) => ({ t: le16s(b, i) / 100, h: le16(b, i + 2) / 100, batt: b[i + 4], err: false });
  const valid = (r) => (r.err || r.t < MIN_TEMP || r.t > MAX_TEMP ? { ...r, t: null, h: null, err: true } : r);
  // govee-ble decode_temps_from_4_bytes / decode_humi_from_4_bytes (H5106)
  function fourBytes(b) {
    let v = ((b[0] << 24) >>> 0) + (b[1] << 16) + (b[2] << 8) + b[3];
    const neg = v >= 0x80000000; v = v % 0x80000000;
    let t = Math.trunc(v / 1000000) / 10; if (neg) t = -t;
    return { t, h: Math.trunc((v % 1000000) / 1000) / 10 };
  }
  // one manufacturer data block → { model, t (°C), h (%), batt, err, ch } or null (not a thermo-hygrometer we read).
  // The same tests in the same order as govee-ble's _process_mfr_data, for the thermo-hygrometers only (no buttons,
  // presence, probe or meat thermometers).
  function decodeMfr(id, data, name) {
    let d = bytesOf(data); if (!d) return null;
    const nm = String(name || ""), has = (s) => nm.includes(s);
    if (d.length > 25 && hasRocks(d)) d = d.subarray(0, d.length - 25);
    const n = d.length;
    if (n === 24) return null; // (the encrypted buttons and motion sensors)
    if (n === 6 && d[0] === 0xec && d[1] === 0 && (d[2] === 1 || d[2] === 2) && d[3] === 1 && (has("H5127") || id === 0x8803 || id === 0x8843)) return null; // presence
    if (n === 6 && (has("H5072") || has("H5075") || has("H5129") || id === 0xec88)) {
      const model = has("H5072") ? "H5072" : has("H5075") ? "H5075" : has("H5129") ? "H5129" : "H5072/H5075";
      return { model, ...valid(thbe(d.subarray(1, 5))) };
    }
    if (n === 8 && (has("GV5112") || has("H5112"))) return null; // (a probe thermometer)
    if (n === 8 && has("5140")) { const r = { ...tempHumid(d.subarray(2, 5)), err: !!d[7] }; return { model: "H5140", ...valid(r) }; }
    if (n === 6 || n === 8) {
      const list = ["H5108", "H5100", "H5101", "H5102", "H5103", "H5104", "H5105", "H5174", "H5177", "H5110", "GV5179"].filter(has);
      if (list.length || (id === 1 && n === 8)) {
        const model = has("H5108") || n === 8 ? "H5108" : list[0] || "H5101/H5102/H5104/H5108/H5174/H5177/GV5179";
        return { model, ...valid(thbe(d.subarray(2, 6))) };
      }
    }
    if (n === 7 && (has("H5074") || id === 0xec88)) return { model: "H5074", ...hHB(d, 1) };
    if (n === 9 && (id === 0xec88 || has("H5051") || has("H5052") || has("H5071"))) return { model: has("H5071") ? "H5071" : has("H5052") ? "H5052" : "H5051", ...hHB(d, 1) };
    if (n === 9 && (has("H5178") || has("B5178") || id === 1)) return { model: "H5178", ch: d[2] === 1 ? "remote" : "", ...valid(thbe(d.subarray(3, 7))) };
    if (n === 9 && (has("H5179") || id === 0x8801)) return { model: "H5179", ...hHB(d, 4) };
    if (n === 6 && has("H5106")) return { model: "H5106", batt: null, err: false, ...fourBytes(d.subarray(2, 6)) };
    return null;
  }
  // Govee's own names: "GVH5110_2EC8" → "H5110 2EC8", "Govee_H5179_3CD5" → "H5179 3CD5"
  const niceName = (nm) => { const s = String(nm || ""); return s.startsWith("Govee_") ? s.slice(6).replace(/_/g, " ") : s.startsWith("GV") ? s.slice(2).replace(/_/g, " ") : s.replace(/_/g, " "); };
  const looksGovee = (nm, ids, uuids) => /^(Govee|GV|GVH|B5178|H5\d)/.test(String(nm || "")) || ids.some((i) => i === 0xec88 || i === 0x8801) || (uuids || []).some((u) => /^0000ec88/i.test(String(u)));
  const companyId = (k) => { const s = String(k).trim(); const v = /^0x/i.test(s) ? parseInt(s, 16) : parseInt(s, 10); return isFinite(v) ? v : NaN; };
  // one scan result ({ device: { deviceId, name }, localName, rssi, manufacturerData: { "1": "0101…" }, uuids }) →
  // { key, addr, ch, model, name, t, h, batt, err, rssi } or null
  function readAdvert(r) {
    if (!r || typeof r !== "object") return null;
    const dev = r.device || {}, addr = String(dev.deviceId || r.deviceId || r.address || ""), nm = r.localName || dev.name || r.name || "";
    const md = r.manufacturerData || {}, ids = Object.keys(md).map(companyId);
    if (!addr || !looksGovee(nm, ids, r.uuids)) return null;
    for (const k of Object.keys(md)) {
      const id = companyId(k); if (id === NOT_GOVEE || !isFinite(id)) continue;
      const x = decodeMfr(id, md[k], nm);
      if (!x) continue;
      const ch = x.ch || "";
      const base = niceName(nm) || x.model.split("/")[0];
      return { key: bleKey(addr, ch), addr, ch, model: x.model, name: ch === "remote" ? `${base} Remote` : base, t: x.t, h: x.h, batt: x.batt, err: x.err, rssi: typeof r.rssi === "number" ? r.rssi : null };
    }
    return null;
  }
  const bleKey = (addr, ch) => `ble:${String(addr).toUpperCase()}${ch ? "#" + ch : ""}`;
  const cloudKey = (device) => `cloud:${device}`;
  const keyOf = (g) => (!g || typeof g !== "object" ? "" : g.src === "cloud" ? (g.device ? cloudKey(g.device) : "") : g.addr ? bleKey(g.addr, g.ch) : "");
  const sensorOf = (a) => { const g = a && a.govee; return g && typeof g === "object" && (g.src === "cloud" ? g.device && g.sku : g.addr) ? g : null; };

  // ================= the ranges and words: rlive.js's rules, unchanged (test6111) =================
  const BIG = { t: 3, rh: 10 };
  const isNum = (x) => typeof x === "number" && isFinite(x);
  // (numbers through the model's one reader, as every Corkbark module: test3204)
  const RMOD = () => (typeof window !== "undefined" && window.ReptileModel) || require("./rmodel.js");
  const num = (v) => RMOD().num(v);
  const pair = (r) => { const a = Array.isArray(r) && r.length === 2 ? r.map(num) : null; return a && a[0] != null && a[1] != null && a[0] <= a[1] ? a : null; };
  const span = (a, b) => (a && b ? [Math.min(a[0], b[0]), Math.max(a[1], b[1])] : a || b || null);
  function recordTgt(t) {
    if (!t || typeof t !== "object") return null;
    const g = { dayStart: num(t.dayStart), dayEnd: num(t.dayEnd), tDay: pair(t.tDay), tNight: pair(t.tNight), rhDay: pair(t.rhDay), rhNight: pair(t.rhNight), src: "record" };
    return g.tDay || g.tNight || g.rhDay || g.rhNight ? g : null;
  }
  function rangesAt(tg, hr) {
    if (!tg) return { phase: "day", t: null, rh: null };
    if (!isNum(tg.dayStart) || !isNum(tg.dayEnd)) return { phase: "day", t: tg.tDay || tg.tNight || null, rh: tg.rhDay || tg.rhNight || null };
    const day = hr >= tg.dayStart && hr < tg.dayEnd;
    const ramp = (hr >= tg.dayStart && hr < tg.dayStart + 2) || (hr >= tg.dayEnd && hr < tg.dayEnd + 2);
    if (ramp) return { phase: "ramp", t: span(tg.tDay, tg.tNight), rh: span(tg.rhDay, tg.rhNight) };
    return day ? { phase: "day", t: tg.tDay || null, rh: tg.rhDay || null } : { phase: "night", t: tg.tNight || null, rh: tg.rhNight || null };
  }
  function judge(v, r, kind) {
    if (!isNum(v) || !r) return null;
    const off = Math.max(r[0] - v, v - r[1], 0);
    if (!off) return { k: "ok", word: "In Range", off: 0 };
    const hi = v > r[1], big = off >= BIG[kind];
    const word = kind === "t" ? (hi ? (big ? "Too Hot" : "A Bit Warm") : (big ? "Too Cold" : "A Bit Cool")) : (hi ? (big ? "Too Humid" : "A Bit Humid") : (big ? "Too Dry" : "A Bit Dry"));
    return { k: big ? "bad" : "warn", word, off };
  }
  function status({ tf, rh, tg, hr }) {
    const r = rangesAt(tg, hr), t = judge(tf, r.t, "t"), h = judge(rh, r.rh, "rh");
    const both = [t, h].filter(Boolean), rank = { ok: 0, warn: 1, bad: 2 };
    const k = both.length ? both.reduce((m, x) => (rank[x.k] > rank[m] ? x.k : m), "ok") : null;
    const off = both.filter((x) => x.k !== "ok").map((x) => x.word);
    return { phase: r.phase, tr: r.t, hr: r.rh, t, h, k, word: k == null ? "" : off.length ? off.join(" · ") : "In Range" };
  }
  const agoText = (ms, now) => { const m = Math.max(0, Math.floor((now - ms) / 60000)); if (m < 1) return "Just Now"; if (m < 60) return `${m} Min Ago`; const h = Math.floor(m / 60); if (h < 48) return `${h} ${h === 1 ? "Hour" : "Hours"} Ago`; return `${Math.round(h / 24)} Days Ago`; };
  const cToF = (c) => Math.round((c * 9 / 5 + 32) * 10) / 10;
  const fmtT = (v) => `${(Math.round(v * 10) / 10).toFixed(1)}°F`, fmtH = (v) => `${Math.round(v)}%`;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ================= Govee Cloud (pure: http is handed in) =================
  const API = "https://openapi.api.govee.com/router/api/v1";
  // http({ url, method, headers, data }) → { status, data } (CapacitorHttp's shape; data parsed JSON or text)
  class CloudError extends Error { constructor(kind, msg) { super(msg); this.kind = kind; } }
  const parse = (d) => { if (typeof d !== "string") return d; try { return JSON.parse(d); } catch (e) { return null; } };
  async function cloudCall(http, key, path, body) {
    if (!http) throw new CloudError("net", "No Connection");
    let r;
    try { r = await http({ url: API + path, method: body ? "POST" : "GET", headers: { "Govee-API-Key": key, "Content-Type": "application/json", Accept: "application/json" }, data: body || undefined }); }
    catch (e) { throw new CloudError("net", "Couldn't Reach Govee: Check The Phone Is Online"); }
    const d = parse(r && r.data), code = (d && Number(d.code)) || (r && Number(r.status)) || 0;
    if (r && (r.status === 401 || r.status === 403) || code === 401 || code === 403) throw new CloudError("key", "Govee Didn't Accept That API Key");
    if (r && r.status === 429 || code === 429) throw new CloudError("rate", "Govee Says Too Many Requests: Try Again Later");
    if (!r || r.status >= 400 || !d || (code && code !== 200)) throw new CloudError("bad", "Govee Sent An Answer Corkbark Couldn't Read");
    return d;
  }
  const capsOf = (d) => (Array.isArray(d && d.capabilities) ? d.capabilities : []);
  const isSensor = (d) => /thermometer|sensor/i.test(String(d && d.type || "")) || capsOf(d).some((c) => /sensorTemperature|sensorHumidity/.test(String(c && c.instance)));
  // the keeper's thermometers and hygrometers: [{ sku, device, name, celsius }]
  async function cloudDevices(http, key) {
    const d = await cloudCall(http, key, "/user/devices");
    const list = Array.isArray(d.data) ? d.data : Array.isArray(d.payload) ? d.payload : [];
    return list.filter((x) => x && x.sku && x.device && isSensor(x)).map((x) => {
      const tc = capsOf(x).find((c) => c && c.instance === "sensorTemperature"), unit = JSON.stringify((tc && tc.parameters) || {});
      return { sku: String(x.sku), device: String(x.device), name: String(x.deviceName || x.sku), celsius: /celsius/i.test(unit) };
    });
  }
  // a value Govee sends as a number or as { currentHumidity } / { currentTemperature } / { value }
  const valOf = (v) => (isNum(num(v)) && typeof v !== "object" ? num(v) : v && typeof v === "object" ? num(v.currentHumidity != null ? v.currentHumidity : v.currentTemperature != null ? v.currentTemperature : v.value) : null);
  let reqN = 0;
  // one sensor's reading now: { t (°F), h, online }
  async function cloudState(http, key, dev) {
    const d = await cloudCall(http, key, "/device/state", { requestId: `corkbark-${Date.now()}-${++reqN}`, payload: { sku: dev.sku, device: dev.device } });
    const caps = capsOf(d.payload || d.data || {}), get = (i) => { const c = caps.find((x) => x && x.instance === i); return c && c.state ? c.state.value : undefined; };
    let t = valOf(get("sensorTemperature")); const h = valOf(get("sensorHumidity")), on = get("online");
    if (t != null && dev.celsius) t = cToF(t);
    if (t != null && (t < -40 || t > 212)) t = null;
    return { t, h: h != null && h >= 0 && h <= 100 ? h : null, online: on !== false };
  }

  // ================= sensor history (pure; test6114) =================
  const H_STEP = 30, H_DAYS = 90, H_FINE = 7, H_MAX = 4300;
  // day or night at a time: the animal's own day hours (record tgt dayStart / dayEnd), else 7 am to 7 pm (as Log It)
  function isNight(t, ms) {
    const hr = new Date(ms).getHours(), tg = recordTgt(t);
    return tg && isNum(tg.dayStart) && isNum(tg.dayEnd) ? !(hr >= tg.dayStart && hr < tg.dayEnd) : hr >= 19 || hr < 7;
  }
  const histOf = (v) => (Array.isArray(v) ? v.filter((p) => Array.isArray(p) && isNum(p[0]) && (isNum(p[1]) || isNum(p[2]))) : []);
  // older than 90 days gone; past 7 days one point an hour; never more than H_MAX
  function thinHist(h, nowMin) {
    const out = [], old = nowMin - H_DAYS * 1440, fine = nowMin - H_FINE * 1440;
    let lastHr = null;
    for (const p of histOf(h).slice().sort((x, y) => x[0] - y[0])) {
      if (p[0] < old || p[0] > nowMin + 60) continue;
      if (p[0] < fine) { const hr = Math.floor(p[0] / 60); if (hr === lastHr) continue; lastHr = hr; }
      out.push(p);
    }
    return out.length > H_MAX ? out.slice(out.length - H_MAX) : out;
  }
  // a reading at ms → the history with it added (one point per 30 minutes: the first one in a half hour stays), or null
  // when it adds nothing
  function addHist(h, ms, tf, rh) {
    const min = Math.floor(ms / 60000), list = histOf(h), last = list[list.length - 1];
    const t = isNum(tf) ? Math.round(tf * 10) / 10 : null, r = isNum(rh) ? Math.round(rh) : null;
    if (t == null && r == null) return null;
    if (last && Math.floor(last[0] / H_STEP) >= Math.floor(min / H_STEP)) return null;
    return thinHist(list.concat([[min, t, r]]), min);
  }
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  // the history as chart points between from and to (dates): { t: { day, night }, rh: { day, night }, n, fine }.
  // Two dates or fewer: each point as it was read ({ date, v, x }, x the phone's clock time as a chart position), so a
  // graph shows after a couple of readings; more: a day and a night average for each date ({ date, v }).
  function histSeries(h, t, from, to) {
    const pts = histOf(h).map((p) => { const ms = p[0] * 60000, d = new Date(ms); return { ms, date: ymd(d), x: Date.parse(ymd(d) + "T00:00:00Z") + (d.getHours() * 60 + d.getMinutes()) * 60000, tf: p[1], rh: p[2], night: isNight(t, ms) }; }).filter((p) => (!from || p.date >= from) && (!to || p.date <= to));
    const fine = new Set(pts.map((p) => p.date)).size <= 2;
    const side = (f, night) => {
      const mine = pts.filter((p) => p.night === night && isNum(p[f]));
      if (fine) return mine.map((p) => ({ date: p.date, v: p[f], x: p.x }));
      const by = {}; for (const p of mine) (by[p.date] = by[p.date] || []).push(p[f]);
      return Object.keys(by).sort().map((d) => ({ date: d, v: Math.round((by[d].reduce((s, x) => s + x, 0) / by[d].length) * 10) / 10 }));
    };
    return { t: { day: side("tf", false), night: side("tf", true) }, rh: { day: side("rh", false), night: side("rh", true) }, n: pts.length, fine };
  }

  // ================= the screens (attach(R) from rapp.js) =================
  // R: { M, ui, Gate, CFG, model, db, run, updateAnimal, logEntry, now, today, sh, acts, openSheet, closeSheet, render,
  //      toast, val, sheetErr, pressed, iosApp() }
  const SCAN_MS = 15000, LOOP_MS = 60000, CLOUD_MS = 5 * 60000, BLE_STALE = 10 * 60000, CLOUD_STALE = 3 * 3600000;
  const KEY_NAME = "corkbark.govee.key", KEY_LS = "reptileroom/govee.key";
  function attach(R) {
    const W = root, D = W.document;
    const P = () => (W.Capacitor && W.Capacitor.Plugins) || {};
    const native = () => !!(W.Capacitor && W.Capacitor.isNativePlatform && W.Capacitor.isNativePlatform());
    const ble = () => P().BluetoothLe || null;
    const now = () => R.now();
    const scanMs = () => W.__goveeScanMs || SCAN_MS, loopMs = () => W.__goveeLoopMs || LOOP_MS; // (tests: shorter)
    const live = Object.create(null); // key → { t (°F), h, batt, at, err, rssi, name, model }
    const cloudBusy = Object.create(null);
    let found = null; // the pairing scan: key → reading
    let scanning = false, listener = null, ready = false, loopT = null, stopT = null, stopRes = null, hidden = false;
    const toast = (m) => R.toast(m);
    const pro = () => R.Gate.isPro();
    const animals = () => (R.model ? R.model.active : []);

    // ---- sensor history: kept here until saved (at most every 5 minutes, and on pause), then on the record ----
    const SAVE_MS = 5 * 60000, saveMs = () => W.__goveeSaveMs || SAVE_MS; // (tests: shorter)
    const pend = Object.create(null); // animal id → its history with the points not saved yet
    let saveT = null;
    const histNow = (a) => (a ? pend[a.id] || histOf(a.goveeHist) : []);
    function keep(k, L) {
      if (!pro() || !L || (L.t == null && L.h == null) || L.offline) return;
      for (const a of animals()) {
        const g = sensorOf(a); if (!g || keyOf(g) !== k) continue;
        const h = addHist(histNow(a), L.at, L.t, L.h); if (!h) continue;
        pend[a.id] = h;
        if (!saveT) saveT = setTimeout(flush, saveMs());
      }
    }
    function flush() {
      clearTimeout(saveT); saveT = null;
      const ids = Object.keys(pend); if (!ids.length || !R.quiet) return Promise.resolve(true);
      return R.quiet(() => {
        for (const id of ids) { const a = R.model && R.model.byId[id]; if (!a) { delete pend[id]; continue; } const r = R.updateAnimal(a, { goveeHist: pend[id] }); if (!r.ok) return r; }
        return { ok: true };
      }).then((ok) => { if (ok) ids.forEach((id) => delete pend[id]); else if (!saveT && Object.keys(pend).length) saveT = setTimeout(flush, saveMs()); return ok; });
    }

    // ---- the API key: this phone only ----
    const SS = () => (native() ? P().SecureStoragePlugin : null);
    async function getKey() {
      const ss = SS();
      if (ss) { try { const v = (await ss.get({ key: KEY_NAME })).value; if (v) return String(v); } catch (e) { /* none saved */ } }
      try { return (W.localStorage && W.localStorage.getItem(KEY_LS)) || ""; } catch (e) { return ""; }
    }
    async function setKey(v) {
      const ss = SS();
      if (ss) {
        try { if (v) await ss.set({ key: KEY_NAME, value: v }); else await ss.remove({ key: KEY_NAME }).catch(() => {}); try { W.localStorage.removeItem(KEY_LS); } catch (e) { /* none */ } return; }
        catch (e) { /* the encrypted store failed: the app's private storage below */ }
      }
      if (v) W.localStorage.setItem(KEY_LS, v); else W.localStorage.removeItem(KEY_LS);
    }
    const http = () => {
      const H = P().CapacitorHttp;
      if (native() && H && H.request) return (o) => H.request({ ...o, connectTimeout: 10000, readTimeout: 10000 });
      if (W.__goveeHttp) return W.__goveeHttp; // (tests: a pretend Govee server)
      return null;
    };

    // ---- Bluetooth ----
    function onResult(r) {
      const x = readAdvert(r); if (!x) return;
      const was = live[x.key];
      live[x.key] = { t: x.t == null ? null : cToF(x.t), h: x.h, batt: x.batt, err: x.err, rssi: x.rssi, at: now(), name: x.name, model: x.model, n: ++heard };
      keep(x.key, live[x.key]);
      if (found) { const isNew = !found[x.key]; found[x.key] = x; if (isNew || true) drawFound(); }
      const shown = R.ui.animal && R.model && R.model.byId[R.ui.animal];
      const g = shown && sensorOf(shown);
      if (g && g.src !== "cloud" && keyOf(g) === x.key && (!was || was.t !== live[x.key].t || was.h !== live[x.key].h || now() - was.at > 60000)) redrawPage();
    }
    function redrawPage() { if (!R.ui.sheet && (R.ui.atab === "overview" || !R.ui.atab)) R.render(); }
    async function bleReady() {
      const B = ble(); if (!B) throw new Error("none");
      if (!ready) { await B.initialize({ androidNeverForLocation: true }); ready = true; }
      if (B.isEnabled) { const e = await B.isEnabled(); if (e && e.value === false) throw new Error("off"); }
      if (!listener) listener = await B.addListener("onScanResult", onResult);
    }
    let scanP = null, heard = 0, scanFrom = 0; // (the scan running now: a second ask waits for it; heard counts advertisements, scanFrom where that scan began)
    function scan(ms) {
      if (scanP) return scanP;
      scanFrom = heard;
      scanP = scan1(ms).finally(() => { scanP = null; });
      return scanP;
    }
    async function scan1(ms) {
      const B = ble();
      await bleReady();
      scanning = true;
      try { await B.requestLEScan({ allowDuplicates: true, scanMode: 2 }); }
      catch (e) { scanning = false; throw e; }
      await new Promise((res) => { stopRes = res; stopT = setTimeout(res, ms); });
      clearTimeout(stopT); stopT = null; stopRes = null;
      try { await B.stopLEScan(); } catch (e) { /* stopped already */ }
      scanning = false;
      return true;
    }
    const bleWhy = (e) => { const m = String((e && e.message) || e || ""); return m === "none" ? "Bluetooth Isn't Available In This Build" : m === "off" || /disabled|not enabled|turned off/i.test(m) ? "Turn On Bluetooth, Then Try Again" : /permission|denied|not authorized|unauthorized/i.test(m) ? `Allow Nearby Devices For ${R.CFG.appName}, Then Try Again` : "Bluetooth Didn't Start: Try Again"; };
    // the foreground loop: a 15 s listen each minute while a Pro keeper has a Bluetooth sensor, the app in view
    const wantLoop = () => pro() && !hidden && animals().some((a) => { const g = sensorOf(a); return g && g.src !== "cloud"; });
    function loop() {
      clearTimeout(loopT); loopT = null;
      if (!wantLoop() || !ble()) return;
      scan(scanMs()).catch(() => {}).then(() => { if (wantLoop()) loopT = setTimeout(loop, Math.max(0, loopMs() - scanMs())); });
    }
    function pause() { hidden = true; clearTimeout(loopT); loopT = null; if (stopRes && !found) stopRes(); flush(); } // (the listen stops now; a pairing scan runs on)
    function resume() { hidden = false; if (!loopT && !scanning) loop(); }
    if (D && D.addEventListener) D.addEventListener("visibilitychange", () => { if (D.hidden) pause(); else resume(); });

    // ---- Govee Cloud readings ----
    function fetchCloud(g, manual) {
      const k = keyOf(g);
      if (cloudBusy[k]) return cloudBusy[k];
      cloudBusy[k] = (async () => {
        const key = await getKey(); if (!key) throw new CloudError("key", "Add Your Govee API Key Again");
        const r = await cloudState(http(), key, g);
        live[k] = { t: r.t, h: r.h, at: now(), err: false, offline: !r.online, name: g.name, model: g.sku };
        keep(k, live[k]);
        if (manual) toast(r.t != null || r.h != null ? "✅ Reading Updated" : "⚠️ Govee Has No Reading For This Sensor");
        return true;
      })().catch((e) => {
        live[k] = { ...(live[k] || {}), got: now(), at: (live[k] && live[k].at) || 0, err: e && e.kind ? e.message : "Couldn't Reach Govee" };
        if (manual) toast(`⚠️ ${(e && e.kind && e.message) || "Couldn't Reach Govee"}`);
        return false;
      }).finally(() => { delete cloudBusy[k]; redrawPage(); });
      return cloudBusy[k];
    }

    // ---- the animal page's row (Overview; "" when the animal has no Govee sensor) ----
    function html(a) {
      const g = sensorOf(a);
      if (!a || a.archived || !g) return "";
      const id = esc(a.id), k = keyOf(g), L = live[k];
      if (!pro()) return `<div class="trow s-soon livers gvrow" id="gv_${id}"><div class="tt"><div class="tn">📡 ${esc(g.name || "Govee Sensor")}</div><div class="tx">Live readings come with ${esc(R.CFG.proName)}.</div></div><div class="tdo"><button type="button" class="qb" data-act="gvpro" data-id="${id}">Upgrade</button></div></div>`;
      if (g.src === "cloud") { if ((!L || now() - (L.got || L.at || 0) > CLOUD_MS) && !cloudBusy[k]) fetchCloud(g, false); }
      else if (!loopT && !scanning && !hidden) Promise.resolve().then(loop);
      const btns = `<div class="tdo"><button type="button" class="qb" data-act="gvrefresh" data-id="${id}">${L && L.err ? "Try Again" : "Refresh"}</button>${L && (L.t != null || L.h != null) ? `<button type="button" class="qb" data-act="gvlog" data-id="${id}">📥 Log It</button>` : ""}</div>`;
      const where = g.src === "cloud" ? "Govee Cloud" : "Bluetooth";
      if (!L || (!L.at && !L.err)) return `<div class="trow s-soon livers gvrow" id="gv_${id}"><div class="tt"><div class="tn">📡 ${g.src === "cloud" ? "Reading Govee Cloud…" : "Listening For The Sensor…"}</div><div class="tx">${esc(g.name || "")}${g.src === "cloud" ? "" : " · Keep The Phone Near The Sensor"}</div></div>${btns}</div>`;
      if (L.t == null && L.h == null) return `<div class="trow s-soon livers gvrow" id="gv_${id}"><div class="tt"><div class="tn warn">⚠️ ${esc(L.err ? (L.err === true ? "Couldn't Reach Govee" : L.err) : "The Sensor Sent No Reading")}</div><div class="tx">${esc(g.name || "")} · No Reading Yet</div></div>${btns}</div>`;
      const stale = L.offline || now() - L.at > (g.src === "cloud" ? CLOUD_STALE : BLE_STALE);
      const st = stale ? null : status({ tf: L.t == null ? NaN : L.t, rh: L.h == null ? NaN : L.h, tg: recordTgt(a.tgt), hr: new Date(now()).getHours() });
      const cls = { ok: "ok", warn: "warn", bad: "late" }, row = { ok: "s-ok", warn: "s-due", bad: "s-late" }, kk = st && st.k;
      const val = (v, f, j) => `<span class="${j ? cls[j.k] : ""}">${f(v)}</span>`;
      const vals = [L.t != null ? `🌡️ ${val(L.t, fmtT, st && st.t)}` : "", L.h != null ? `💧 ${val(L.h, fmtH, st && st.h)}` : ""].filter(Boolean).join(" · ");
      const word = L.err ? `<span class="warn">⚠️ ${esc(L.err === true ? "Couldn't Reach Govee" : L.err)}</span>` : stale ? `<span class="warn">${g.src === "cloud" ? "Sensor Not Reporting" : "Sensor Not Heard Lately: Is The Phone Near It?"}</span>` : kk ? `<b class="${cls[kk]}">${esc(st.word)}</b>` : "";
      const phase = st ? { day: "Day", night: "Night", ramp: "Ramp" }[st.phase] : "";
      const tgt = st && (st.tr || st.hr) ? `${phase} Target ${[st.tr ? `${st.tr[0]}–${st.tr[1]}°F` : "", st.hr ? `${st.hr[0]}–${st.hr[1]}%` : ""].filter(Boolean).join(", ")}` : "";
      const when = `${L.err ? "Last Known · " : ""}Updated ${agoText(L.at, now())}`;
      const batt = L.batt != null && L.batt <= 15 ? `🔋 Battery ${L.batt}%` : "";
      return `<div class="trow ${L.err || stale ? "s-soon" : kk ? row[kk] : "s-soon"} livers gvrow" id="gv_${id}"><div class="tt"><div class="tn">${vals}${word ? ` · ${word}` : ""}</div><div class="tx">${esc([tgt, when, `📡 ${where}`, batt].filter(Boolean).join(" · "))}</div></div>${btns}</div>`;
    }
    // the Details tab's card: what is attached, Add / Change / Remove
    function details(a) {
      if (!a || a.archived) return "";
      const g = sensorOf(a), id = esc(a.id);
      const head = `<div class="sect" role="heading" aria-level="2">Govee Sensor</div>`;
      if (!g) return head + `<div class="card gvcard"><p class="small">📡 See this enclosure's temperature and humidity live from a Govee thermo-hygrometer, judged against its targets.${pro() ? "" : ` Comes with ${esc(R.CFG.proName)}.`}</p><button type="button" class="k-btn sec btn wide" data-act="gvadd" data-id="${id}">📡 Add Sensor</button></div>`;
      const armed = R.ui.open === "gvdel:" + a.id;
      return head + `<div class="card gvcard"><div class="kv"><span>Sensor</span><span>${esc(g.name || g.model || "Govee")}</span><span>Model</span><span>${esc(g.model || g.sku || "")}</span><span>Reads By</span><span>${g.src === "cloud" ? "Govee Cloud" : "Bluetooth, While The App Is Open"}</span></div><div class="chips"><button type="button" class="qb" data-act="gvadd" data-id="${id}">🔄 Change Sensor</button><button type="button" class="qb ${armed ? "arm" : "danger"}" data-act="gvdel" data-id="${id}">${armed ? "Tap Again To Remove" : "Remove Sensor"}</button></div></div>`;
    }

    // ---- sheets ----
    const owns = (k) => /^gv/.test(k);
    const animalOf = (s) => (R.model && R.model.byId[s.id]) || null;
    const readingLine = (x) => [x.t != null ? `🌡️ ${fmtT(cToF(x.t))}` : "", x.h != null ? `💧 ${fmtH(x.h)}` : "", x.err ? "⚠️ Sensor Error" : ""].filter(Boolean).join(" · ");
    function foundRows() {
      const list = Object.values(found || {}).sort((p, q) => (q.rssi || -999) - (p.rssi || -999));
      if (!list.length) return `<p class="muted small" id="gvnone">${scanning ? "Looking For Govee Sensors…" : "No Govee sensors found. Check the sensor has a battery in, bring the phone closer, and scan again."}</p>`;
      return `<div class="k-group">${list.map((x) => `<button type="button" class="k-row" data-act="gvpick" data-k="${esc(x.key)}"><span class="k-row-main"><span class="k-row-t">${esc(x.name)}</span><span class="k-row-sub">${esc([readingLine(x), x.rssi != null ? (x.rssi > -70 ? "Close By" : x.rssi > -85 ? "Nearby" : "Far Away") : ""].filter(Boolean).join(" · "))}</span></span></button>`).join("")}</div>`;
    }
    function drawFound() { const el = D.getElementById("gvlist"); if (el) el.innerHTML = foundRows(); const sb = D.getElementById("gvscanst"); if (sb) sb.textContent = scanning ? "Scanning…" : "Scan Done"; }
    function sheetHtml(s) {
      const a = animalOf(s), nm = a ? a.name : "";
      if (s.kind === "gvadd") {
        if (!pro()) return R.sh("Govee Sensors") + `<p>📡 <b>Live temperature and humidity</b> on ${esc(nm || "an animal")}'s page from a Govee thermo-hygrometer (H5075, H5110, H5179 and others), colored against its day and night targets.</p><p class="muted small">Bluetooth needs no Govee hub: the phone reads the sensor while ${esc(R.CFG.appName)} is open and near it.</p><p class="warn" id="prowhy">Govee Sensors come with ${esc(R.CFG.proName)}.</p><div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Not Now</button><button type="button" class="k-btn pri btn acc" data-act="gvpro">⭐ Upgrade</button></div>`;
        return R.sh(`Add A Sensor To ${nm}`) + `<p class="small">Pick how ${esc(R.CFG.appName)} reads your Govee thermo-hygrometer.</p><div class="k-group"><button type="button" class="k-row" data-act="gvble" data-id="${esc(s.id)}"><span class="k-row-main"><span class="k-row-t">📶 Bluetooth</span><span class="k-row-sub">No hub needed. The phone must be near the sensor (about 10 m / 30 ft); readings update while the app is open.</span></span></button><button type="button" class="k-row" data-act="gvcloud" data-id="${esc(s.id)}"><span class="k-row-main"><span class="k-row-t">☁️ Govee Cloud</span><span class="k-row-sub">Needs a Govee Wi-Fi hub or gateway and your Govee API key. Works anywhere the phone is online.</span></span></button></div><div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Cancel</button></div>`;
      }
      if (s.kind === "gvscan") return R.sh("Find Your Sensor") + `<p class="small">Keep the phone near the sensor. Govee sensors found nearby show here with their reading now; tap yours.</p><p class="muted small" id="gvscanst" role="status">${scanning ? "Scanning…" : "Scan Done"}</p><div id="gvlist">${foundRows()}</div><div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Cancel</button><button type="button" class="k-btn sec btn" data-act="gvrescan" data-id="${esc(s.id)}">🔄 Scan Again</button></div>`;
      if (s.kind === "gvkey") return R.sh("Govee Cloud") + `<p class="small">In the Govee Home app: Profile → ⚙️ Settings → Apply For API Key. Govee emails the key; paste it here.</p><label>Govee API Key<input id="gv_key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false"></label><p class="muted small">Kept on this phone only (not in backups or syncs). It's only sent to Govee.</p>${R.acts("Find My Sensors")}`;
      if (s.kind === "gvlist") {
        const list = s.list || [];
        const rows = list.length ? `<div class="k-group">${list.map((d, i) => `<button type="button" class="k-row" data-act="gvcpick" data-i="${i}"><span class="k-row-main"><span class="k-row-t">${esc(d.name)}</span><span class="k-row-sub">${esc(d.sku)}</span></span></button>`).join("")}</div>` : `<p class="muted">Govee lists no thermometers or hygrometers on this account. A Bluetooth-only sensor needs a Govee hub to show here; or use 📶 Bluetooth instead.</p>`;
        return R.sh("Pick Your Sensor") + rows + `<div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Cancel</button><button type="button" class="k-btn sec btn" data-act="gvforget" data-id="${esc(s.id)}">Forget API Key</button></div>`;
      }
      return "";
    }
    async function startPairScan(id) {
      found = Object.create(null);
      R.openSheet("gvscan", { id });
      clearTimeout(loopT); loopT = null;
      if (scanP) await scanP.catch(() => {}); // (a loop's listen finishes first; then the pairing scan, all of it)
      try { await scan(scanMs()); }
      catch (e) { if (R.ui.sheet && R.ui.sheet.kind === "gvscan") { R.closeSheet(); } toast(`⚠️ ${bleWhy(e)}`); found = null; return; }
      drawFound();
      const n = Object.keys(found || {}).length;
      if (R.ui.sheet && R.ui.sheet.kind === "gvscan") toast(n ? `📡 Found ${n} Govee ${n === 1 ? "Sensor" : "Sensors"}` : "⚠️ No Govee Sensors Found Nearby");
    }
    function attachSensor(a, g, msg) {
      found = null;
      return R.run(() => { const r = R.updateAnimal(a, { govee: g }); return r.ok ? { msg } : { error: r.error }; }).then((ok) => { if (ok) Promise.resolve().then(loop); return ok; });
    }
    async function save(s) {
      if (s.kind !== "gvkey") return;
      const key = R.val("gv_key");
      if (!key) return R.sheetErr("Paste Your Govee API Key", "gv_key");
      if (key.length > 200 || /\s/.test(key)) return R.sheetErr("That Doesn't Look Like A Govee API Key", "gv_key");
      let list;
      try { list = await cloudDevices(http(), key); }
      catch (e) { return R.sheetErr((e && e.kind && e.message) || "Couldn't Reach Govee", "gv_key"); }
      try { await setKey(key); } catch (e) { toast("⚠️ Couldn't Keep The Key On This Phone"); return; }
      toast(`✅ Govee Key Saved: ${list.length} ${list.length === 1 ? "Sensor" : "Sensors"} Found`);
      R.openSheet("gvlist", { id: s.id, list });
    }
    async function openCloud(id) {
      const key = await getKey();
      if (!key) { R.openSheet("gvkey", { id }); return; }
      let list;
      try { list = await cloudDevices(http(), key); }
      catch (e) { if (e && e.kind === "key") { R.openSheet("gvkey", { id }); toast("⚠️ Govee Didn't Accept The Saved Key: Paste It Again"); return; } toast(`⚠️ ${(e && e.kind && e.message) || "Couldn't Reach Govee"}`); return; }
      R.openSheet("gvlist", { id, list });
    }
    function click(act, el) {
      const id = el.dataset.id || (R.ui.sheet && R.ui.sheet.id);
      const a = (R.model && R.model.byId[id]) || null;
      if (act === "gvpro") { R.closeSheet(); R.openSheet("pro", { why: "govee" }); return true; }
      if (act === "gvadd") { if (!a) { toast("⚠️ Couldn't Find That Animal"); return true; } R.openSheet("gvadd", { id }); return true; }
      if (!pro() && act !== "gvdel" && act !== "gvforget") { R.closeSheet(); R.openSheet("pro", { why: "govee" }); return true; }
      if (act === "gvble" || act === "gvrescan") { startPairScan(id); return true; }
      if (act === "gvcloud") { openCloud(id); return true; }
      if (act === "gvpick") {
        const x = found && found[el.dataset.k];
        if (!a || !x) { toast("⚠️ That Sensor Is Gone: Scan Again"); return true; }
        live[x.key] = { t: x.t == null ? null : cToF(x.t), h: x.h, batt: x.batt, err: x.err, rssi: x.rssi, at: now(), name: x.name, model: x.model };
        const g = { src: "ble", addr: x.addr, model: x.model, name: x.name }; if (x.ch) g.ch = x.ch;
        attachSensor(a, g, `Sensor Added To ${a.name}: ${x.name}`); return true;
      }
      if (act === "gvcpick") {
        const d = R.ui.sheet && R.ui.sheet.list && R.ui.sheet.list[+el.dataset.i];
        if (!a || !d) { toast("⚠️ Couldn't Find That Sensor"); return true; }
        const g = { src: "cloud", sku: d.sku, device: d.device, model: d.sku, name: d.name }; if (d.celsius) g.celsius = true;
        attachSensor(a, g, `Sensor Added To ${a.name}: ${d.name}`).then((ok) => { if (ok) fetchCloud(g, false); }); return true;
      }
      if (act === "gvforget") { setKey("").then(() => { R.closeSheet(); toast("✅ Govee API Key Removed From This Phone"); }, () => toast("⚠️ Couldn't Remove The Key: Try Again")); return true; }
      if (act === "gvdel") {
        if (!a) { toast("⚠️ Couldn't Find That Animal"); return true; }
        if (R.ui.open !== "gvdel:" + a.id) { R.ui.open = "gvdel:" + a.id; R.render(); toast("Tap Again To Remove The Sensor"); return true; }
        R.ui.open = null;
        R.run(() => { const r = R.updateAnimal(a, { govee: null }); return r.ok ? { msg: `Sensor Removed From ${a.name}` } : { error: r.error }; });
        return true;
      }
      if (act === "gvrefresh") {
        const g = sensorOf(a); if (!g) { toast("⚠️ No Sensor On This Animal"); return true; }
        if (g.src === "cloud") { fetchCloud(g, true); return true; }
        const k = keyOf(g), before = scanP ? scanFrom : heard;
        clearTimeout(loopT); loopT = null;
        toast("📡 Listening For The Sensor…");
        scan(scanMs()).then(() => { const L = live[k]; toast(L && (L.n || 0) > before ? "✅ Reading Updated" : "⚠️ No Reading From The Sensor: Is The Phone Near It?"); redrawPage(); }, (e) => toast(`⚠️ ${bleWhy(e)}`)).finally(() => { if (wantLoop()) loopT = setTimeout(loop, Math.max(0, loopMs() - scanMs())); });
        return true;
      }
      if (act === "gvlog") {
        const g = sensorOf(a), L = g && live[keyOf(g)];
        if (!a || !L || (L.t == null && L.h == null)) { toast("⚠️ No Reading To Log Yet"); return true; }
        const night = isNight(a.tgt, now());
        const extra = { night, sensor: "govee" }; if (L.t != null) extra.tempF = Math.round(L.t * 10) / 10; if (L.h != null) extra.rh = Math.round(L.h);
        // the same reading logged again within 10 minutes (a second tap): nothing new
        const same = (v, w) => (v == null || v === "" ? null : num(v)) === (w == null ? null : w);
        if ((a.logs || []).some((l) => l.d && l.d.type === "reading" && same(l.d.tempF, extra.tempF) && same(l.d.rh, extra.rh) && isNum(+l.d.ts) && Math.abs(now() - +l.d.ts) < 10 * 60000)) { toast("✅ Already Logged"); return true; }
        R.run(() => { const r = R.logEntry({ type: "reading", animal: a.name, date: R.today(), extra }); return r.ok ? { msg: `Logged: ${a.name} ${[extra.tempF != null ? fmtT(extra.tempF) : "", extra.rh != null ? fmtH(extra.rh) : ""].filter(Boolean).join(" · ")}` } : { error: r.error }; });
        return true;
      }
      return false;
    }
    return { html, details, owns, sheetHtml, save, click, pause, resume, hist: histNow, flush, cache: live, get scanning() { return scanning; }, getKey };
  }

  return { MODELS, bytesOf, decodeMfr, readAdvert, niceName, bleKey, keyOf, sensorOf, recordTgt, rangesAt, judge, status, agoText, cToF, cloudDevices, cloudState, API, isNight, thinHist, addHist, histSeries, attach };
});
