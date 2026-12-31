// Corkbark Govee sensors (test6111): rgovee.js judges a reading exactly as the test builds' live row (apps/reptile/link/
// rlive.js: the record's targets, day / night / ramp hours, "A Bit" / "Too" words) on thousands of readings, targets and
// hours; and its Govee Cloud client (Govee OpenAPI: user/devices, device/state with the Govee-API-Key header) against a
// pretend Govee server: only thermometers and hygrometers listed, numbers or {currentHumidity} values, Celsius converted
// when the device says so, a refused key, rate limits, an unreadable answer and no connection each said plainly.
const assert = require("assert");
const G = require("../apps/reptile/www/rgovee.js");
const L = require("../apps/reptile/link/rlive.js");

// ---- the same rules as rlive.js ----
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const rng = (lo, w) => { const a = Math.round(lo + rnd() * 20); return [a, a + Math.round(rnd() * w)]; };
let n = 0;
for (let i = 0; i < 4000; i++) {
  const tgt = { dayStart: pick([6, 7, 8, undefined, "9"]), dayEnd: pick([18, 19, 21, undefined]), tDay: pick([rng(75, 12), undefined, ["80", "85"]]), tNight: pick([rng(65, 10), undefined]), rhDay: pick([rng(40, 30), undefined]), rhNight: pick([rng(50, 30), undefined, [70, 60]]) };
  const a = G.recordTgt(tgt), b = L.recordTgt(tgt);
  assert.deepStrictEqual(a, b, "the record's targets read the same");
  const tf = pick([NaN, 60 + rnd() * 40]), rh = pick([NaN, rnd() * 100]), hr = Math.floor(rnd() * 24);
  assert.deepStrictEqual(G.rangesAt(a, hr), L.rangesAt(b, hr));
  assert.deepStrictEqual(G.status({ tf, rh, tg: a, hr }), L.status({ tf, rh, tg: b, hr }), JSON.stringify({ tgt, tf, rh, hr }));
  n++;
}
for (const ms of [0, 30000, 5 * 60000, 3600000, 30 * 3600000, 72 * 3600000]) assert.strictEqual(G.agoText(0, ms), L.agoText(0, ms));

// ---- a pretend Govee server ----
const KEY = "gv-key-123";
function server(o = {}) {
  const calls = [];
  const devices = [
    { sku: "H5179", device: "AA:BB:CC:DD:EE:FF:00:01", deviceName: "Gecko Tank", type: "devices.types.thermometer", capabilities: [{ type: "devices.capabilities.property", instance: "sensorTemperature" }, { type: "devices.capabilities.property", instance: "sensorHumidity" }] },
    { sku: "H5100", device: "AA:BB:CC:DD:EE:FF:00:02", deviceName: "Frog Room", type: "devices.types.sensor", capabilities: [{ type: "devices.capabilities.property", instance: "sensorTemperature", parameters: { unit: "Celsius" } }, { type: "devices.capabilities.property", instance: "sensorHumidity" }] },
    { sku: "H6008", device: "11:22", deviceName: "Lamp", type: "devices.types.light", capabilities: [{ type: "devices.capabilities.on_off", instance: "powerSwitch" }] },
  ];
  const state = { "AA:BB:CC:DD:EE:FF:00:01": [{ instance: "online", state: { value: true } }, { instance: "sensorTemperature", state: { value: 84.2 } }, { instance: "sensorHumidity", state: { value: { currentHumidity: 41 } } }], "AA:BB:CC:DD:EE:FF:00:02": [{ instance: "online", state: { value: false } }, { instance: "sensorTemperature", state: { value: "24.5" } }, { instance: "sensorHumidity", state: { value: 88 } }] };
  const http = async (req) => {
    calls.push(req);
    if (o.down) throw new Error("offline");
    if (req.headers["Govee-API-Key"] !== KEY) return { status: 401, data: { code: 401, message: "Invalid API Key" } };
    if (o.rate) return { status: 429, data: "Too Many Requests" };
    if (o.junk) return { status: 200, data: "<html>gateway</html>" };
    if (req.method === "GET" && req.url === G.API + "/user/devices") return { status: 200, data: JSON.stringify({ code: 200, message: "success", data: devices }) };
    if (req.method === "POST" && req.url === G.API + "/device/state") {
      const p = req.data.payload; assert.ok(req.data.requestId && p.sku && p.device, "a state request names the device");
      return { status: 200, data: { requestId: req.data.requestId, code: 200, msg: "success", payload: { sku: p.sku, device: p.device, capabilities: state[p.device] || [] } } };
    }
    return { status: 404, data: {} };
  };
  return { http, calls };
}
(async () => {
  let s = server();
  const list = await G.cloudDevices(s.http, KEY);
  assert.deepStrictEqual(list, [{ sku: "H5179", device: "AA:BB:CC:DD:EE:FF:00:01", name: "Gecko Tank", celsius: false }, { sku: "H5100", device: "AA:BB:CC:DD:EE:FF:00:02", name: "Frog Room", celsius: true }], "thermometers and hygrometers only");
  assert.strictEqual(s.calls[0].headers["Govee-API-Key"], KEY, "the key goes in Govee's header");
  assert.ok(s.calls.every((c) => c.url.startsWith("https://openapi.api.govee.com/router/api/v1/")), "only Govee's API is asked");
  assert.deepStrictEqual(await G.cloudState(s.http, KEY, list[0]), { t: 84.2, h: 41, online: true }, "°F as Govee sends it; {currentHumidity}");
  assert.deepStrictEqual(await G.cloudState(s.http, KEY, list[1]), { t: 76.1, h: 88, online: false }, "Celsius converted; offline said");
  const why = async (o, key = KEY) => { try { await G.cloudDevices(server(o).http, key); return "no error"; } catch (e) { return [e.kind, e.message]; } };
  assert.deepStrictEqual(await why({}, "wrong"), ["key", "Govee Didn't Accept That API Key"]);
  assert.deepStrictEqual(await why({ rate: true }), ["rate", "Govee Says Too Many Requests: Try Again Later"]);
  assert.deepStrictEqual(await why({ junk: true }), ["bad", "Govee Sent An Answer Corkbark Couldn't Read"]);
  assert.deepStrictEqual(await why({ down: true }), ["net", "Couldn't Reach Govee: Check The Phone Is Online"]);
  await assert.rejects(G.cloudDevices(null, KEY), /No Connection/);
  console.log(`test6111 ok: ${n} readings judged as rlive.js does; Govee Cloud listing, reading and errors`);
})().catch((e) => { console.error(e); process.exit(1); });
