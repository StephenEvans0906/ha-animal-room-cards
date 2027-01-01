// Corkbark Pro: Govee thermo-hygrometers on an enclosure (tests 6110-6113). Store builds too (no test-only markers here).
// Two ways to read one:
//   - Bluetooth (the default, no Govee hub): Govee's thermo-hygrometers put their reading in every Bluetooth advertisement
//     (manufacturer data). The phone listens (Capacitor.Plugins.BluetoothLe from @capacitor-community/bluetooth-le, a scan
//     with duplicates allowed, never a connection) while Corkbark is open and in view: a 15 s listen each minute. The byte
//     formats are ported from Home Assistant's govee-ble library (github.com/Bluetooth-Devices/govee-ble, parser.py, MIT),
//     checked against its own test advertisements (test/fixtures/govee-ble-adverts.json, test6110).
//   - Govee Cloud (optional, needs a Govee Wi-Fi hub or gateway): the keeper's own Govee API key (from the Govee Home app)
//     lists their sensors and reads them (Govee OpenAPI, header Govee-API-Key), every 5 minutes while the app is open.
//     The key stays on this phone only: the phone's encrypted store (SecureStoragePlugin), never the page's plain storage
//     (if the encrypted store fails, the key isn't kept), the app's data, a backup, a sync or a log line.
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
  const MIN_TEMP = -40, MAX_TEMP = 100, MAX_F = 150, NOT_GOVEE = 76; // (76: Apple's iBeacon part, which some models add)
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
  const valid = (r) => (r.err || r.t < MIN_TEMP || r.t > MAX_TEMP || r.h < 0 || r.h > 100 ? { ...r, t: null, h: null, err: true } : r);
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
    if (n === 7 && (has("H5074") || id === 0xec88)) return { model: "H5074", ...valid(hHB(d, 1)) };
    if (n === 9 && (id === 0xec88 || has("H5051") || has("H5052") || has("H5071"))) return { model: has("H5071") ? "H5071" : has("H5052") ? "H5052" : "H5051", ...valid(hHB(d, 1)) };
    if (n === 9 && (has("H5178") || has("B5178") || id === 1)) return { model: "H5178", ch: d[2] === 1 ? "remote" : "", ...valid(thbe(d.subarray(3, 7))) };
    if (n === 9 && (has("H5179") || id === 0x8801)) return { model: "H5179", ...valid(hHB(d, 4)) };
    if (n === 6 && has("H5106")) return { model: "H5106", batt: null, err: false, ...fourBytes(d.subarray(2, 6)) };
    return null;
  }
  // Govee's own names: "GVH5110_2EC8" → "H5110 2EC8", "Govee_H5179_3CD5" → "H5179 3CD5"
  // a device's name as kept on the animal: no control or invisible characters, spaces tidied, at most 40 characters (whole
  // emoji), "" when nothing is left (the model is used then). A Govee Cloud name or a Bluetooth advert anyone nearby can set
  // is never saved whole into every backup and sync (Duet E10 #11).
  const NAME_MAX = 40;
  const cleanName = (nm) => Array.from(String(nm == null ? "" : nm).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g, "").replace(/\s+/g, " ").trim()).slice(0, NAME_MAX).join("").trim();
  const niceName = (nm) => { const s = String(nm || ""); return cleanName(s.startsWith("Govee_") ? s.slice(6).replace(/_/g, " ") : s.startsWith("GV") ? s.slice(2).replace(/_/g, " ") : s.replace(/_/g, " ")); };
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
  const DAY_ON = 7, DAY_OFF = 19;
  function rangesAt(tg, hr) {
    if (!tg) return { phase: "day", t: null, rh: null };
    // no Lights On / Off on the record (Edit Animal sets them, Jan 1 2027): 7 am to 7 pm, as Log It, the reading form and
    // the charts; a side with no range of its own uses the other's (Duet E6 #1, Dec 31 2026)
    if (!isNum(tg.dayStart) || !isNum(tg.dayEnd)) tg = { ...tg, dayStart: DAY_ON, dayEnd: DAY_OFF, tDay: tg.tDay || tg.tNight, tNight: tg.tNight || tg.tDay, rhDay: tg.rhDay || tg.rhNight, rhNight: tg.rhNight || tg.rhDay };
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
      return { sku: String(x.sku), device: String(x.device), name: cleanName(x.deviceName) || cleanName(x.sku) || "Govee Sensor", celsius: /celsius/i.test(unit), ...(/fahrenheit/i.test(unit) ? { fahrenheit: true } : {}) };
    });
  }
  // a value Govee sends as a number or as { currentHumidity } / { currentTemperature } / { value }
  const valOf = (v) => (isNum(num(v)) && typeof v !== "object" ? num(v) : v && typeof v === "object" ? num(v.currentHumidity != null ? v.currentHumidity : v.currentTemperature != null ? v.currentTemperature : v.value) : null);
  let reqN = 0;
  // one sensor's reading now: { t (°F), h, online }
  async function cloudState(http, key, dev) {
    const d = await cloudCall(http, key, "/device/state", { requestId: `corkbark-${Date.now()}-${++reqN}`, payload: { sku: dev.sku, device: dev.device } });
    const caps = capsOf(d.payload || d.data || {}), cap = (i) => caps.find((x) => x && x.instance === i), get = (i) => { const c = cap(i); return c && c.state ? c.state.value : undefined; };
    let t = valOf(get("sensorTemperature")); const h = valOf(get("sensorHumidity")), on = get("online");
    // the unit: the one Govee names on this reading, else the one its device list named at pairing, else °F (Govee
    // Cloud's own unit). Never guessed from the value: a 45 °F brumation fridge or a heater that died is a real °F
    // reading (Duet R13a #1; the sensor-file import's whole-column guess is a different case)
    const tc = cap("sensorTemperature"), su = JSON.stringify([tc && tc.unit, tc && tc.state && (tc.state.unit || (typeof tc.state.value === "object" ? tc.state.value : null)), tc && tc.parameters].filter(Boolean));
    const cel = /celsius/i.test(su) ? true : /fahrenheit/i.test(su) ? false : !!dev.celsius;
    if (t != null && cel) t = cToF(t);
    // (a temperature past -40 to 150 °F is no enclosure reading: kept out of the row, Log It and the chart, and said as
    // a Sensor Error, as Bluetooth does, never left out with the row judging humidity alone: Duet R13a #2, E6 #16)
    const bad = t != null && (t < -40 || t > MAX_F);
    if (bad) t = null;
    return { t, h: h != null && h >= 0 && h <= 100 ? h : null, online: on !== false, ...(bad ? { bad: true } : {}) };
  }

  // ================= sensor history (pure; test6114) =================
  const H_STEP = 30, H_DAYS = 90, H_FINE = 7, H_MAX = 4300;
  // day or night at a time: the animal's own day hours (record tgt dayStart / dayEnd), else 7 am to 7 pm (as Log It)
  // (the model's one reader, rmodel.js lightsOf: Edit Animal's Lights On / Lights Off, else 7 to 7; test7004)
  function isNight(t, ms) { return RMOD().isNightAt(t, ms); }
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
    // (points more than an hour ahead of this reading go first: a phone clock set wrong once must not stop the history
    // until real time passes it: Duet E1 #6, E6 #2)
    const min = Math.floor(ms / 60000), all = histOf(h), list = all.some((p) => p[0] > min + 60) ? thinHist(all, min) : all, last = list[list.length - 1];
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
      // (a night's early morning goes with the evening it began, so one point is one night: Duet E6 #17)
      const by = {}; for (const p of mine) { const c = new Date(p.ms), d = night && c.getHours() < 12 ? ymd(new Date(c.getFullYear(), c.getMonth(), c.getDate() - 1)) : p.date; (by[d] = by[d] || []).push(p[f]); }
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
    let scanning = false, listener = null, ready = false, loopT = null, stopT = null, stopRes = null, hidden = false, bleErr = null, blocked = false, tickT = null;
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
    // On a phone the key goes only into the encrypted store: if that fails, the key isn't kept at all (the page's own
    // storage is in Android's backups: Duet E6 #7, Dec 31 2026). A key an older version left in the page's storage is
    // moved into the encrypted store, or dropped. (Plain storage only in a browser preview, which has no backups.)
    const SS = () => (native() ? P().SecureStoragePlugin : null);
    const lsGet = () => { try { return (W.localStorage && W.localStorage.getItem(KEY_LS)) || ""; } catch (e) { return ""; } };
    const lsDrop = () => { try { if (W.localStorage) W.localStorage.removeItem(KEY_LS); } catch (e) { /* none */ } };
    async function getKey() {
      if (!native()) return lsGet();
      const ss = SS(), old = lsGet();
      if (old) { lsDrop(); if (ss) { try { await ss.set({ key: KEY_NAME, value: old }); } catch (e) { /* asked for again */ } } }
      if (ss) { try { const v = (await ss.get({ key: KEY_NAME })).value; if (v) return String(v); } catch (e) { /* none saved */ } }
      return "";
    }
    async function setKey(v) {
      if (!native()) { if (v) W.localStorage.setItem(KEY_LS, v); else lsDrop(); return; }
      lsDrop();
      const ss = SS();
      if (!ss) { if (v) throw new Error("no secure store"); return; }
      if (v) await ss.set({ key: KEY_NAME, value: v }); else await ss.remove({ key: KEY_NAME }).catch(() => {});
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
      // (over 150 °F is no enclosure reading, and Log It can't take it: dropped, as a garbled advert: Duet E6 #16)
      const tf = x.t == null ? null : cToF(x.t), bad = x.err || (tf != null && tf > MAX_F);
      // the error bit (or a garbled advert) keeps the last good reading, aging as it was, and says Sensor Error (Duet E6 #11)
      if (bad) live[x.key] = was && (was.t != null || was.h != null) ? { ...was, batt: x.batt != null ? x.batt : was.batt, rssi: x.rssi, sErr: true, n: ++heard } : { t: null, h: null, batt: x.batt, sErr: true, rssi: x.rssi, at: now(), name: x.name, model: x.model, addr: x.addr, ch: x.ch, n: ++heard };
      else live[x.key] = { t: tf, h: x.h, batt: x.batt, err: false, rssi: x.rssi, at: now(), name: x.name, model: x.model, addr: x.addr, ch: x.ch, n: ++heard };
      bleErr = null;
      if (!bad) keep(x.key, live[x.key]);
      if (!was || was.t !== live[x.key].t || was.h !== live[x.key].h || !was.sErr !== !live[x.key].sErr) paint();
      if (found) { const isNew = !found[x.key]; found[x.key] = x; if (isNew || true) drawFound(); }
      const shown = R.ui.animal && R.model && R.model.byId[R.ui.animal];
      const g = shown && sensorOf(shown);
      if (g && g.src !== "cloud" && keyOf(g) === x.key && (!was || was.t !== live[x.key].t || was.h !== live[x.key].h || !was.sErr !== !live[x.key].sErr || now() - was.at > 60000)) redrawPage();
      else if (g && g.src !== "cloud" && !live[keyOf(g)] && movedTo(g, shown)) redrawPage(); // (the sensor heard under a new id: the row offers it)
    }
    function redrawPage() { if (!R.ui.sheet && (R.ui.atab === "overview" || !R.ui.atab)) R.render(); }
    // (the Animals list's and Today's reading lines, drawn again in place: rclimate.js)
    const paint = () => { try { if (R.climatePaint) R.climatePaint(); } catch (e) { /* drawn again next time */ } };
    async function bleReady() {
      const B = ble(); if (!B) throw new Error("none");
      if (!ready) { await B.initialize({ androidNeverForLocation: true }); ready = true; }
      if (B.isEnabled) { const e = await B.isEnabled(); if (e && e.value === false) throw new Error("off"); }
      // (Android 11 and older find no Bluetooth sensor with the phone's Location off: Duet E6 #9)
      if (oldAndroid() && B.isLocationEnabled) { const e = await B.isLocationEnabled().catch(() => null); if (e && e.value === false) throw new Error("location off"); }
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
    // what stopped Bluetooth, in the phone's own words: iPhone calls the setting Bluetooth, Android 12+ Nearby Devices,
    // Android 11 and older Location (Duet E6 #9)
    const ios = () => !!(W.Capacitor && W.Capacitor.getPlatform && W.Capacitor.getPlatform() === "ios");
    const androidVer = () => { const m = /Android (\d+)/.exec((W.navigator && W.navigator.userAgent) || ""); return m ? +m[1] : null; };
    const oldAndroid = () => !ios() && androidVer() != null && androidVer() < 12;
    const whyKind = (e) => { const m = String((e && e.message) || e || ""); return m === "none" ? "none" : m === "location off" ? "loc" : m === "off" || /disabled|not enabled|turned off|powered off|poweredoff/i.test(m) ? "off" : /permission|denied|not authorized|unauthorized/i.test(m) ? "perm" : "other"; };
    const bleWhy = (e) => ({ none: "Bluetooth Isn't Available In This Build", loc: "Turn On The Phone's Location (Android Needs It To Find Sensors), Then Try Again", off: "Turn On Bluetooth, Then Try Again", perm: `Allow ${ios() ? "Bluetooth" : oldAndroid() ? "Location" : "Nearby Devices"} For ${R.CFG.appName}${ios() ? " In Settings" : ""}, Then Try Again`, other: "Bluetooth Didn't Start: Try Again" }[whyKind(e)]);
    // the foreground loop: a 15 s listen each minute while a Pro keeper has a Bluetooth sensor, the app in view
    // A failed listen is said on the row (bleErr), not blamed on distance; after a refusal of the permission the loop stops
    // asking (Android's initialize asks again each time) until the keeper taps Try Again or a scan (Duet E6 #8).
    const wantLoop = () => pro() && !hidden && !blocked && animals().some((a) => { const g = sensorOf(a); return g && g.src !== "cloud"; });
    function bleFailed(e) { const k = whyKind(e); bleErr = bleWhy(e); if (k === "perm" || k === "none") blocked = true; if (k === "perm") ready = false; redrawPage(); }
    function loop() {
      clearTimeout(loopT); loopT = null;
      if (!wantLoop() || !ble()) return;
      scan(scanMs()).then(() => { if (bleErr) { bleErr = null; redrawPage(); } }, bleFailed).then(() => { if (wantLoop()) loopT = setTimeout(loop, Math.max(0, loopMs() - scanMs())); });
    }
    function pause() { hidden = true; clearTimeout(loopT); loopT = null; clearTimeout(tickT); tickT = null; if (stopRes && !found) stopRes(); flush(); } // (the listen stops now; a pairing scan runs on)
    function resume() { hidden = false; if (!loopT && !scanning) loop(); tick(); }
    if (D && D.addEventListener) D.addEventListener("visibilitychange", () => { if (D.hidden) pause(); else resume(); });

    // ---- Govee Cloud readings ----
    function fetchCloud(g, manual) {
      const k = keyOf(g);
      if (cloudBusy[k]) return cloudBusy[k];
      cloudBusy[k] = (async () => {
        const key = await getKey(); if (!key) throw new CloudError("key", "Add Your Govee API Key Again");
        const r = await cloudState(http(), key, g), was = live[k];
        // (a reading out of range keeps the last good one, aging as it was, and says Sensor Error, as Bluetooth does)
        if (r.bad) { live[k] = was && (was.t != null || was.h != null) ? { ...was, got: now(), err: false, sErr: true } : { t: null, h: null, at: now(), got: now(), err: false, sErr: true, offline: !r.online, name: g.name, model: g.sku }; if (manual) toast("⚠️ The Sensor Reports An Error: Check The Sensor"); return true; }
        live[k] = { t: r.t, h: r.h, at: now(), err: false, offline: !r.online, name: g.name, model: g.sku };
        keep(k, live[k]);
        if (manual) toast(r.t != null || r.h != null ? "✅ Reading Updated" : "⚠️ Govee Has No Reading For This Sensor");
        return true;
      })().catch((e) => {
        live[k] = { ...(live[k] || {}), got: now(), at: (live[k] && live[k].at) || 0, err: e && e.kind ? e.message : "Couldn't Reach Govee" };
        if (manual) toast(`⚠️ ${(e && e.kind && e.message) || "Couldn't Reach Govee"}`);
        return false;
      }).finally(() => { delete cloudBusy[k]; paint(); const sh = R.ui.animal && R.model && R.model.byId[R.ui.animal]; if (sh && keyOf(sensorOf(sh)) === k) { if (D.getElementById("gv_" + sh.id)) redrawRow(sh); else redrawPage(); } });
      return cloudBusy[k];
    }

    // ---- while the app is open: each minute, Govee Cloud sensors read again when 5 minutes old (every Pro animal's, so
    // the charts fill in as their note says: Duet E6 #5), and the row shown drawn again so its age and color move on
    // with no tap (E6 #12) ----
    const tickMs = () => W.__goveeTickMs || loopMs(); // (tests: shorter)
    function tick() {
      clearTimeout(tickT); tickT = null;
      if (hidden || !pro()) return;
      const seen = new Set();
      for (const a of animals()) {
        const g = sensorOf(a); if (!g || g.src !== "cloud") continue;
        const k = keyOf(g), L = live[k]; if (seen.has(k)) continue; seen.add(k);
        if ((!L || now() - (L.got || L.at || 0) >= CLOUD_MS) && !cloudBusy[k]) fetchCloud(g, false);
      }
      const shown = R.ui.animal && R.model && R.model.byId[R.ui.animal];
      if (shown && sensorOf(shown)) redrawRow(shown);
      paint(); // (ages move on: a reading gone old says so on the list too)
      if (animals().some((a) => sensorOf(a))) tickT = setTimeout(tick, tickMs());
    }
    // (only the row is drawn again: the page under it keeps its scroll and anything open)
    function redrawRow(a) { const el = D && D.getElementById("gv_" + a.id); if (!el || R.ui.sheet) return; const h = html(a); if (h && el.outerHTML !== h) el.outerHTML = h; }
    // from a cold start: listening and reading start with the app, not when a sensor animal's page opens (Duet E6 #4)
    function start() { if (!hidden) { if (!loopT && !scanning) loop(); tick(); } }

    // a Bluetooth sensor heard now under another id with its own Govee name (which carries the end of its address, e.g.
    // "H5110 2EC8"), on no other animal: the same sensor after a restore onto a new iPhone, which gives each phone its
    // own ids (Duet E6 #15) → its key, else ""
    function movedTo(g, a) {
      if (!g || g.src === "cloud" || !g.name || !/\s[0-9A-F]{4}$/i.test(g.name)) return "";
      const used = new Set(animals().map((x) => keyOf(sensorOf(x))));
      let best = "";
      for (const k of Object.keys(live)) { const L = live[k]; if (/^ble:/.test(k) && !used.has(k) && L.name === g.name && now() - L.at <= BLE_STALE && (!best || L.at > live[best].at)) best = k; }
      return best;
    }
    // ---- the animal page's row (Overview; "" when the animal has no Govee sensor) ----
    function html(a) {
      const g = sensorOf(a);
      if (!a || a.archived || !g) return "";
      const id = esc(a.id), k = keyOf(g), L = live[k];
      if (!pro()) return `<div class="trow s-soon livers gvrow" id="gv_${id}"><div class="tt"><div class="tn">📡 ${esc(g.name || "Govee Sensor")}</div><div class="tx">Live readings come with ${esc(R.CFG.proName)}.</div></div><div class="tdo"><button type="button" class="qb" data-act="gvpro" data-id="${id}">Upgrade</button></div></div>`;
      const cloud = g.src === "cloud";
      if (cloud) { if ((!L || now() - (L.got || L.at || 0) > CLOUD_MS) && !cloudBusy[k]) fetchCloud(g, false); }
      else if (!loopT && !scanning && !hidden && !blocked) Promise.resolve().then(loop);
      if (!tickT && !hidden) Promise.resolve().then(() => { if (!tickT) tick(); });
      // (a reading the sensor isn't sending now, or an old one, has no Log It: it would be saved as a reading taken now:
      // Duet E6 #3, E4 #7)
      const stale = !!L && (L.t != null || L.h != null) && (L.offline || now() - L.at > (cloud ? CLOUD_STALE : BLE_STALE));
      const bErr = !cloud && bleErr; // (Bluetooth off or not allowed: said, not blamed on distance)
      const btns = `<div class="tdo"><button type="button" class="qb" data-act="gvrefresh" data-id="${id}">${(L && L.err) || bErr ? "Try Again" : "Refresh"}</button>${L && (L.t != null || L.h != null) && !stale && !L.sErr ? `<button type="button" class="qb" data-act="gvlog" data-id="${id}">📥 Log It</button>` : ""}</div>`;
      const where = cloud ? "Govee Cloud" : "Bluetooth";
      if (!L || (!L.at && !L.err)) {
        const mv = !cloud && movedTo(g, a);
        if (mv) return `<div class="trow s-soon livers gvrow" id="gv_${id}"><div class="tt"><div class="tn">📡 ${esc(g.name || "The Sensor")} Is Heard Under A New Bluetooth ID</div><div class="tx">A new phone gives each sensor a new ID. Use it on ${esc(a.name)}?</div></div><div class="tdo"><button type="button" class="qb" data-act="gvadopt" data-id="${id}" data-k="${esc(mv)}">Use This Sensor</button></div></div>`;
        if (bErr) return `<div class="trow s-soon livers gvrow" id="gv_${id}"><div class="tt"><div class="tn warn">⚠️ ${esc(bErr)}</div><div class="tx">${esc(g.name || "")} · No Reading Yet</div></div>${btns}</div>`;
        return `<div class="trow s-soon livers gvrow" id="gv_${id}"><div class="tt"><div class="tn">📡 ${cloud ? "Reading Govee Cloud…" : "Listening For The Sensor…"}</div><div class="tx">${esc(g.name || "")}${cloud ? "" : " · Keep The Phone Near The Sensor"}</div></div>${btns}</div>`;
      }
      if (L.t == null && L.h == null) return `<div class="trow s-soon livers gvrow" id="gv_${id}"><div class="tt"><div class="tn warn">⚠️ ${esc(L.sErr ? "Sensor Error" : bErr || (L.err ? (L.err === true ? "Couldn't Reach Govee" : L.err) : "The Sensor Sent No Reading"))}</div><div class="tx">${esc(g.name || "")} · No Reading Yet</div></div>${btns}</div>`;
      const st = stale ? null : status({ tf: L.t == null ? NaN : L.t, rh: L.h == null ? NaN : L.h, tg: recordTgt(a.tgt), hr: new Date(now()).getHours() });
      const cls = { ok: "ok", warn: "warn", bad: "late" }, row = { ok: "s-ok", warn: "s-due", bad: "s-late" }, kk = st && st.k;
      const val = (v, f, j) => `<span class="${j ? cls[j.k] : ""}">${f(v)}</span>`;
      const vals = [L.t != null ? `🌡️ ${val(L.t, fmtT, st && st.t)}` : "", L.h != null ? `💧 ${val(L.h, fmtH, st && st.h)}` : ""].filter(Boolean).join(" · ");
      const word = L.err ? `<span class="warn">⚠️ ${esc(L.err === true ? "Couldn't Reach Govee" : L.err)}</span>` : stale && bErr ? `<span class="warn">⚠️ ${esc(bErr)}</span>` : stale ? `<span class="warn">${cloud ? "Sensor Not Reporting" : "Sensor Not Heard Lately: Is The Phone Near It?"}</span>` : L.sErr ? `<span class="warn">⚠️ Sensor Error</span>` : kk ? `<b class="${cls[kk]}">${esc(st.word)}</b>` : "";
      const phase = st ? { day: "Day", night: "Night", ramp: "Ramp" }[st.phase] : "";
      const tgt = st && (st.tr || st.hr) ? `${phase} Target ${[st.tr ? `${st.tr[0]}–${st.tr[1]}°F` : "", st.hr ? `${st.hr[0]}–${st.hr[1]}%` : ""].filter(Boolean).join(", ")}` : "";
      const when = `${L.err || L.sErr ? "Last Known · " : ""}Updated ${agoText(L.at, now())}`;
      const batt = L.batt != null && L.batt <= 15 ? `🔋 Battery ${L.batt}%` : "";
      return `<div class="trow ${L.err || L.sErr || stale ? "s-soon" : kk ? row[kk] : "s-soon"} livers gvrow" id="gv_${id}"><div class="tt"><div class="tn">${vals}${word ? ` · ${word}` : ""}</div><div class="tx">${esc([tgt, when, `📡 ${where}`, batt].filter(Boolean).join(" · "))}</div></div>${btns}</div>`;
    }
    const HIDE_LS = "corkbark/pref.goveeHide";
    const proHidden = () => { try { return !!W.localStorage && W.localStorage.getItem(HIDE_LS) === "1"; } catch (e) { return false; } };
    // the Details tab's card: what is attached, Add / Change / Remove
    function details(a) {
      if (!a || a.archived) return "";
      const g = sensorOf(a), id = esc(a.id);
      const head = `<div class="sect" role="heading" aria-level="2">Govee Sensor</div>`;
      // (Free: the "Comes With Pro" card shows until ✕ Hide This is tapped once, then never again on this phone; Stephen,
      // Jan 1 2027, test7005)
      if (!g && !pro() && proHidden()) return "";
      if (!g) return head + `<div class="card gvcard"><p class="small">📡 See this enclosure's temperature and humidity live from a Govee thermo-hygrometer, judged against its targets.${pro() ? "" : ` Comes with ${esc(R.CFG.proName)}.`}</p><button type="button" class="k-btn sec btn wide" data-act="gvadd" data-id="${id}">📡 Add Sensor</button>${pro() ? "" : `<button type="button" class="k-btn sec btn wide" data-act="gvhide" data-id="${id}">✕ Hide This</button>`}</div>`;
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
      if (s.kind === "gvmove") {
        const on = (s.others || []).map((id) => R.model && R.model.byId[id]).filter(Boolean).map((o) => o.name);
        return R.sh("This Sensor Is In Use") + `<p>${esc(s.g.name || "This sensor")} is on <b>${esc(on.join(", "))}</b>.</p><p class="muted small">Move it if the sensor went to ${esc(nm)}'s enclosure. Use it on both if they share an enclosure.</p><div class="k-group"><button type="button" class="k-row" data-act="gvmove" data-id="${esc(s.id)}"><span class="k-row-main"><span class="k-row-t">➡️ Move It To ${esc(nm)}</span><span class="k-row-sub">Taken off ${esc(on.join(", "))}; readings saved there stay.</span></span></button><button type="button" class="k-row" data-act="gvboth" data-id="${esc(s.id)}"><span class="k-row-main"><span class="k-row-t">🔗 Use It On Both</span><span class="k-row-sub">They share an enclosure.</span></span></button></div><div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Cancel</button></div>`;
      }
      if (s.kind === "gvlist") {
        const list = s.list || [];
        const rows = list.length ? `<div class="k-group">${list.map((d, i) => `<button type="button" class="k-row" data-act="gvcpick" data-i="${i}"><span class="k-row-main"><span class="k-row-t">${esc(d.name)}</span><span class="k-row-sub">${esc(list.filter((o) => o.name === d.name).length > 1 ? `${d.sku} · ID Ending ${String(d.device).replace(/[^0-9a-z]/gi, "").slice(-4).toUpperCase()}` : d.sku)}</span></span></button>`).join("")}</div>` : `<p class="muted">Govee lists no thermometers or hygrometers on this account. A Bluetooth-only sensor needs a Govee hub to show here; or use 📶 Bluetooth instead.</p>`;
        return R.sh("Pick Your Sensor") + rows + `<div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Cancel</button><button type="button" class="k-btn sec btn" data-act="gvforget" data-id="${esc(s.id)}">Forget API Key</button></div>`;
      }
      return "";
    }
    async function startPairScan(id) {
      blocked = false; bleErr = null;
      found = Object.create(null);
      R.openSheet("gvscan", { id });
      clearTimeout(loopT); loopT = null;
      if (scanP) await scanP.catch(() => {}); // (a loop's listen finishes first; then the pairing scan, all of it)
      try { await scan(scanMs()); }
      catch (e) { if (R.ui.sheet && R.ui.sheet.kind === "gvscan") { R.closeSheet(); } toast(`⚠️ ${bleWhy(e)}`); found = null; bleFailed(e); return; }
      drawFound();
      const n = Object.keys(found || {}).length;
      if (R.ui.sheet && R.ui.sheet.kind === "gvscan") toast(n ? `📡 Found ${n} Govee ${n === 1 ? "Sensor" : "Sensors"}` : "⚠️ No Govee Sensors Found Nearby");
    }
    // One sensor already on another animal: asked first, move it or use it on both (two animals in one enclosure)
    // (Duet E4 #10). then: what to do once saved (Govee Cloud reads it).
    function attachSensor(a, g, msg, then) {
      const others = animals().filter((o) => o.id !== a.id && keyOf(sensorOf(o)) === keyOf(g));
      if (others.length) { R.openSheet("gvmove", { id: a.id, g, msg, others: others.map((o) => o.id) }); return Promise.resolve(false); }
      return attachNow(a, g, msg, [], then);
    }
    function attachNow(a, g, msg, moveFrom, then) {
      found = null;
      const from = (moveFrom || []).map((id) => R.model && R.model.byId[id]).filter(Boolean);
      return R.run(() => {
        for (const o of from) { const r = R.updateAnimal(o, { govee: null }); if (!r.ok) return { error: r.error }; }
        const r = R.updateAnimal(a, { govee: g }); return r.ok ? { msg } : { error: r.error };
      }).then((ok) => { if (ok) { Promise.resolve().then(() => { blocked = false; loop(); tick(); }); if (then) then(); } return ok; });
    }
    async function save(s) {
      if (s.kind !== "gvkey") return;
      const key = R.val("gv_key");
      if (!key) return R.sheetErr("Paste Your Govee API Key", "gv_key");
      if (key.length > 200 || /\s/.test(key)) return R.sheetErr("That Doesn't Look Like A Govee API Key", "gv_key");
      let list;
      try { list = await cloudDevices(http(), key); }
      catch (e) { return R.sheetErr((e && e.kind && e.message) || "Couldn't Reach Govee", "gv_key"); }
      try { await setKey(key); } catch (e) { return R.sheetErr("This Phone's Secure Storage Didn't Work, So The Key Wasn't Saved: Try Again, Or Use 📶 Bluetooth", "gv_key"); }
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
      if (act === "gvhide") {
        try { W.localStorage.setItem(HIDE_LS, "1"); } catch (e) { toast("⚠️ Couldn't Hide It: This Phone Won't Save Settings"); return true; }
        toast(`✅ Hidden: Govee Sensors Come With ${R.CFG.proName}`); R.render(); return true;
      }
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
        const g = { src: "cloud", sku: d.sku, device: d.device, model: d.sku, name: d.name }; if (d.celsius) g.celsius = true; else if (d.fahrenheit) g.fahrenheit = true;
        attachSensor(a, g, `Sensor Added To ${a.name}: ${d.name}`, () => fetchCloud(g, false)); return true;
      }
      if (act === "gvmove" || act === "gvboth") {
        const s = R.ui.sheet; if (!a || !s || s.kind !== "gvmove") { toast("⚠️ Couldn't Find That Animal"); return true; }
        attachNow(a, s.g, act === "gvmove" ? `Sensor Moved To ${a.name}: ${s.g.name}` : s.msg, act === "gvmove" ? s.others : [], s.g.src === "cloud" ? () => fetchCloud(s.g, false) : null); return true;
      }
      if (act === "gvadopt") {
        const g0 = sensorOf(a), L = live[el.dataset.k];
        if (!a || !g0 || !L || !L.addr) { toast("⚠️ That Sensor Is Gone: Try Change Sensor"); return true; }
        const g = { ...g0, addr: L.addr }; if (L.ch) g.ch = L.ch; else delete g.ch;
        attachSensor(a, g, `Sensor Updated On ${a.name}: ${g.name}`); return true;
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
        clearTimeout(loopT); loopT = null; blocked = false;
        toast("📡 Listening For The Sensor…");
        scan(scanMs()).then(() => { const L = live[k]; toast(L && (L.n || 0) > before ? (L.sErr ? "⚠️ The Sensor Reports An Error: Check Its Battery" : "✅ Reading Updated") : "⚠️ No Reading From The Sensor: Is The Phone Near It?"); redrawPage(); }, (e) => { toast(`⚠️ ${bleWhy(e)}`); bleFailed(e); }).finally(() => { if (wantLoop()) loopT = setTimeout(loop, Math.max(0, loopMs() - scanMs())); });
        return true;
      }
      if (act === "gvlog") {
        const g = sensorOf(a), L = g && live[keyOf(g)];
        if (!a || !L || (L.t == null && L.h == null)) { toast("⚠️ No Reading To Log Yet"); return true; }
        if (L.offline || now() - L.at > (g.src === "cloud" ? CLOUD_STALE : BLE_STALE)) { toast("⚠️ That Reading Is Old: Tap Refresh For One From Now"); return true; }
        if (L.sErr) { toast("⚠️ The Sensor Reports An Error: Tap Refresh For A New Reading"); return true; }
        if (L.t != null && L.t > MAX_F) { toast(`⚠️ Temp Must Be -40 To ${MAX_F}`); return true; }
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
    // ---- the readings display's source (rclimate.js: the Animals list, Today's Off Target Now, the charts' Low / High) ----
    // Pro only, as the row; no reading heard yet: nothing (the list shows no empty line)
    const source = {
      id: "govee", label: "Govee",
      has: (a) => !!a && !a.archived && pro() && !!sensorOf(a),
      current(a) {
        const g = source.has(a) ? sensorOf(a) : null; if (!g) return null;
        const k = keyOf(g), cloud = g.src === "cloud", L = live[k], label = cloud ? "Govee Cloud" : "Govee Bluetooth";
        // (listening and reading kept going while the list is shown, as the animal page's row does)
        if (cloud) { if ((!L || now() - (L.got || L.at || 0) > CLOUD_MS) && !cloudBusy[k]) fetchCloud(g, false); }
        else if (!loopT && !scanning && !hidden && !blocked) Promise.resolve().then(loop);
        if (!tickT && !hidden) Promise.resolve().then(() => { if (!tickT) tick(); });
        if (!L) return null;
        const err = L.sErr ? "Sensor Error" : L.err ? (L.err === true ? "Couldn't Reach Govee" : String(L.err)) : "";
        if (L.t == null && L.h == null) return err ? { t: null, rh: null, at: L.at || 0, error: err, stale: false, label } : null;
        return { t: L.t, rh: L.h, at: L.at, error: err, stale: !!L.offline || now() - L.at > (cloud ? CLOUD_STALE : BLE_STALE), label };
      },
      history(a, fromMs, toMs) {
        if (!source.has(a)) return null;
        return histNow(a).map((p) => [p[0] * 60000, p[1], p[2]]).filter((p) => p[0] >= fromMs && p[0] <= toMs);
      },
    };
    return { html, details, owns, sheetHtml, save, click, pause, resume, start, hist: histNow, flush, cache: live, source, get scanning() { return scanning; }, getKey };
  }

  return { MODELS, bytesOf, decodeMfr, readAdvert, niceName, cleanName, bleKey, keyOf, sensorOf, recordTgt, rangesAt, judge, status, agoText, cToF, cloudDevices, cloudState, API, isNight, thinHist, addHist, histSeries, attach };
});
