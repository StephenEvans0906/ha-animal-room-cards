// Corkbark Govee sensors (test6110): apps/reptile/www/rgovee.js decodes Govee thermo-hygrometer Bluetooth advertisements
// exactly as Home Assistant's govee-ble library does. test/fixtures/govee-ble-adverts.json holds govee-ble's own test
// advertisements (tests/test_parser.py) with what govee-ble 1.5.2 decoded from each; every thermo-hygrometer gives the same
// model, temperature, humidity and battery here ("error" = no reading), and everything else (buttons, presence, probe and
// meat thermometers) is left alone. Also: the plugin's hex strings with or without spaces, DataViews, the H5110's
// INTELLI_ROCKS tail, an H5178's remote sensor as its own entry, names, and non-Govee devices ignored.
const assert = require("assert");
const G = require("../apps/reptile/www/rgovee.js");
const F = require("./fixtures/govee-ble-adverts.json").adverts;
const near = (a, b) => (a == null && b == null) || (typeof a === "number" && typeof b === "number" && Math.abs(a - b) < 1e-9);
const THERMO = new Set(G.MODELS.concat(["H5072/H5075", "H5101/H5102/H5104/H5108/H5174/H5177/GV5179"]));

let checked = 0, skipped = 0;
for (const fx of F) {
  const e = fx.expect, ids = Object.keys(fx.mfr);
  const thermo = e.model ? THERMO.has(e.model) : e.t != null && /5178/.test(fx.name); // (H5178 with an unknown sensor id: govee-ble names no model)
  // the same advertisement the plugin hands over: { device: { deviceId, name }, localName, rssi, manufacturerData: { "1": "hex" } }
  const adv = { device: { deviceId: "A4:C1:38:00:00:01", name: fx.name }, localName: fx.name, rssi: -60, uuids: fx.uuids, manufacturerData: fx.mfr };
  const r = G.readAdvert(adv);
  if (!thermo) { assert.strictEqual(r, null, `${fx.fixture} (${e.model || "no model"}): not a thermo-hygrometer, left alone`); skipped++; continue; }
  assert.ok(r, `${fx.fixture}: read`);
  const remote = e.remote_t != null || e.remote_h != null;
  const t = remote ? e.remote_t : e.t, h = remote ? e.remote_h : e.h;
  if (e.model) assert.strictEqual(r.model, e.model, `${fx.fixture}: model`);
  assert.strictEqual(r.ch, remote ? "remote" : "", `${fx.fixture}: primary or remote`);
  if (t === "error") { assert.ok(r.err && r.t == null && r.h == null, `${fx.fixture}: an error reading shows none`); }
  else { assert.ok(near(r.t, t), `${fx.fixture}: temperature ${r.t} vs ${t}`); assert.ok(near(r.h, h), `${fx.fixture}: humidity ${r.h} vs ${h}`); }
  if (e.batt != null) assert.strictEqual(r.batt, e.batt, `${fx.fixture}: battery`);
  // the same bytes as a DataView (the plugin's JS wrapper) and as spaced hex (some native layers)
  const md = {}; for (const k of ids) { const b = G.bytesOf(fx.mfr[k]); md[k] = new DataView(b.buffer, b.byteOffset, b.byteLength); }
  const r2 = G.readAdvert({ ...adv, manufacturerData: md });
  assert.deepStrictEqual(r2, r, `${fx.fixture}: a DataView reads the same`);
  const sp = {}; for (const k of ids) sp[k] = fx.mfr[k].replace(/(..)/g, "$1 ").trim().toUpperCase();
  assert.deepStrictEqual(G.readAdvert({ ...adv, manufacturerData: sp }), r, `${fx.fixture}: spaced hex reads the same`);
  checked++;
}
assert.ok(checked >= 35, `thermo-hygrometer samples checked: ${checked}`);
assert.ok(skipped >= 30, `other Govee devices left alone: ${skipped}`);

// Stephen's sensors are H5110s ("GVH5110_xxxx"): both govee-ble samples, with and without the iBeacon tail
const h5110 = F.filter((x) => /GVH5110/.test(x.name));
assert.strictEqual(h5110.length, 2);
for (const fx of h5110) {
  const r = G.readAdvert({ device: { deviceId: "a4:c1:38:2e:c8:01" }, localName: fx.name, manufacturerData: fx.mfr });
  assert.deepStrictEqual([r.model, r.name, r.t, r.h, r.batt, r.key], ["H5110", "H5110 2EC8", 23.3, 21.4, 100, "ble:A4:C1:38:2E:C8:01"], fx.fixture);
  assert.strictEqual(G.cToF(r.t), 73.9, "23.3 °C is 73.9 °F");
}
// names: Govee's own prefixes taken off
assert.strictEqual(G.niceName("Govee_H5179_3CD5"), "H5179 3CD5");
assert.strictEqual(G.niceName("GV5179_6319"), "5179 6319");
// an H5178's remote sensor is its own entry, with its own key
const rem = G.readAdvert({ device: { deviceId: "X1" }, localName: "B51782BC8", manufacturerData: { 1: "010101002af7640003" } });
const pri = G.readAdvert({ device: { deviceId: "X1" }, localName: "B51782BC8", manufacturerData: { 1: "010100002af7640003" } });
assert.deepStrictEqual([rem.key, rem.name, pri.key, pri.name], ["ble:X1#remote", "B51782BC8 Remote", "ble:X1", "B51782BC8"]);
assert.strictEqual(G.keyOf({ src: "ble", addr: "x1", ch: "remote" }), "ble:X1#remote", "a saved sensor's key matches its readings");
// not Govee: an Apple-only or unnamed device with other data is ignored; no address, nothing
assert.strictEqual(G.readAdvert({ device: { deviceId: "Z" }, localName: "Pixel Buds", manufacturerData: { 1: "010103c730640000" } }), null, "company 1 without a Govee name or service is not taken");
assert.strictEqual(G.readAdvert({ device: { deviceId: "Z" }, localName: "GVH5075_1", manufacturerData: { 76: "0215494e54454c4c49" } }), null, "only Apple's part: nothing");
assert.strictEqual(G.readAdvert({ device: {}, localName: "GVH5075_1", manufacturerData: { 60552: "00034db26400" } }), null, "no address");
assert.strictEqual(G.readAdvert({ device: { deviceId: "Z" }, localName: "GVH5075_1" }), null, "no data");
assert.strictEqual(G.readAdvert(null), null);
// a negative temperature (the sign bit) and the 0xEC88 company id given as hex text
const neg = G.decodeMfr(0xec88, "00 83 2f 2b 64 00", "GVH5075_X");
assert.deepStrictEqual([neg.t, neg.h, neg.batt], [-20.8, 68.3, 100], "below freezing (govee-ble: -20.8, 68.3, 100)");
console.log(`test6110 ok: ${checked} Govee thermo-hygrometer advertisements decode as govee-ble does; ${skipped} other devices left alone`);
