// E6 part 1: the five asked-for advert formats (H5075, H5074, H5101, H5110, H5179), built byte by byte from the
// decoders' own formats (and govee-ble's fixtures), with every field checked: model, name, key, °C, %, battery, error.
// Edge values: 0 %, 100 %, below freezing, 140 °F, the decoder's -40 / 100 °C limits, and implausible values.
const L = require("./lib.js");
const { G, hex, h5075, h5101, h5074, h5179, advert, checker } = L;
const C = checker("r1-decode");
const near = (a, b, e = 1e-9) => typeof a === "number" && Math.abs(a - b) < e;

// sanity: the encoders give govee-ble's own fixture bytes
C.ok(hex(h5075(21.6, 49.8, 100)) === "00034db26400", "encoder H5075 = govee-ble fixture 00034db26400", hex(h5075(21.6, 49.8, 100)));
C.ok(hex(h5101(23.3, 21.4, 100)) === "0101038efe64", "encoder H5110 = govee-ble fixture 0101038efe64", hex(h5101(23.3, 21.4, 100)));
C.ok(hex(h5074(25.34, 47.96, 100)) === "00e609bc126402", "encoder H5074 = govee-ble fixture 00e609bc126402", hex(h5074(25.34, 47.96, 100)));
C.ok(hex(h5179(25.7, 17, 100)) === "ec0001010a0aa40664", "encoder H5179 = govee-ble fixture ec0001010a0aa40664", hex(h5179(25.7, 17, 100)));

const MODELS = [
  { m: "H5075", name: "GVH5075_DBF8", co: 0xec88, enc: h5075, res: 0.1, hres: 0.1, nice: "GVH5075 DBF8" },
  { m: "H5074", name: "Govee_H5074_5FF4", co: 0xec88, enc: h5074, res: 0.01, hres: 0.01, nice: "H5074 5FF4" },
  { m: "H5101", name: "GVH5101_1A2B", co: 1, enc: h5101, res: 0.1, hres: 0.1, nice: "H5101 1A2B" },
  { m: "H5110", name: "GVH5110_2EC8", co: 1, enc: h5101, res: 0.1, hres: 0.1, nice: "H5110 2EC8" },
  { m: "H5179", name: "Govee_H5179_3CD5", co: 0x8801, enc: h5179, res: 0.01, hres: 0.01, nice: "H5179 3CD5" },
];
const TEMPS = [-20, -5.5, -0.1, 0, 0.1, 4.4, 25.7, 32.2, 37.8, 48.9, 60, 65];
const HUMS = [0, 0.1, 50, 99.9, 100];
const out = [];
for (const M of MODELS) {
  const fails = [];
  let n = 0;
  for (const tC of TEMPS) for (const h of HUMS) for (const batt of [1, 15, 16, 100]) {
    n++;
    const r = G.readAdvert(advert("a4:c1:38:aa:bb:cc", M.name, M.co, M.enc(tC, h, batt), -55));
    const want = { model: M.m, t: Math.round(tC / M.res) * M.res, h, batt, key: "ble:A4:C1:38:AA:BB:CC", addr: "a4:c1:38:aa:bb:cc" };
    if (!r) { fails.push({ tC, h, batt, got: null }); continue; }
    const bad = [];
    if (r.model !== want.model) bad.push(`model ${r.model}`);
    if (!near(r.t, want.t, M.res / 2 + 1e-9)) bad.push(`t ${r.t} vs ${want.t}`);
    if (!near(r.h, h, M.hres / 2 + 1e-9)) bad.push(`h ${r.h} vs ${h}`);
    if (r.batt !== batt) bad.push(`batt ${r.batt}`);
    if (r.err) bad.push("err");
    if (r.key !== want.key) bad.push(`key ${r.key}`);
    if (r.rssi !== -55) bad.push("rssi");
    if (bad.length) fails.push({ tC, h, batt, bad });
  }
  const r0 = G.readAdvert(advert("a4:c1:38:aa:bb:cc", M.name, M.co, M.enc(25, 50, 100)));
  out.push({ model: M.m, cases: n, fails: fails.length, nameShown: r0 && r0.name, first: fails.slice(0, 4) });
  // every field but 100 % (see below) must hold
  const real = fails.filter((f) => f.h !== 100);
  C.ok(!real.length, `${M.m}: ${n} adverts, every field (model, °C, %, battery, error, key, rssi) for -20…65 °C, 0…99.9 %, battery 1…100`, real.slice(0, 3));
  const hundred = fails.filter((f) => f.h === 100);
  if (M.res === 0.1) C.ok(hundred.length === 0, `${M.m}: 100 % humidity reads 100 % (3-byte format: n % 1000 can't hold 1000)`, hundred.slice(0, 2));
  else C.ok(hundred.length === 0, `${M.m}: 100 % humidity reads 100 %`, hundred.slice(0, 2));
}
console.log(JSON.stringify(out, null, 1));

// what 100 % looks like in the 3-byte format: n = t*10*1000 + 1000 → humidity 0 %, temperature + 0.1 °C
const x = G.readAdvert(advert("A1", "GVH5075_DBF8", 0xec88, h5075(25.0, 100, 90)));
console.log("H5075 sending 25.0 °C / 100 % (if the firmware ever encodes 1000):", JSON.stringify({ t: x.t, h: x.h }), "(govee-ble decodes the same bytes the same way)");

// the decoder's limits: the 3-byte formats drop a reading outside -40…100 °C; the hHB formats (H5074, H5179, H5051) don't
const lim = [];
for (const [M, tC, h] of [[MODELS[0], 101, 50], [MODELS[0], -41, 50], [MODELS[2], 101, 50], [MODELS[1], 101, 50], [MODELS[1], -41, 50], [MODELS[4], 101, 50], [MODELS[4], 25, 150], [MODELS[1], 25, 655.35], [MODELS[4], -327.68, 0], [MODELS[4], 327.67, 655.35]]) {
  const r = G.readAdvert(advert("A1", M.name, M.co, M.enc(tC, h, 100)));
  lim.push({ model: M.m, sent: `${tC} °C / ${h} %`, read: r && { t: r.t, h: r.h, err: r.err }, shownF: r && r.t != null ? G.cToF(r.t) : null });
}
console.log(JSON.stringify(lim, null, 1));
const hhb = lim.filter((l) => l.model !== "H5075" && l.model !== "H5101");
C.ok(hhb.every((l) => l.read.err || (l.read.t >= -40 && l.read.t <= 100 && l.read.h >= 0 && l.read.h <= 100)), "H5074 / H5179: an impossible reading (over 100 °C, over 100 %) is dropped as the other formats' are", hhb.filter((l) => !l.read.err).map((l) => `${l.model} ${l.sent} → ${l.shownF}°F ${l.read.h}%`));
C.ok(lim.filter((l) => l.model === "H5075" || l.model === "H5101").every((l) => l.read.err && l.read.t == null), "H5075 / H5101: outside -40…100 °C → no reading (err)");

// the error bit and battery on the 3-byte formats
const e1 = G.readAdvert(advert("A1", "GVH5075_DBF8", 0xec88, h5075(25, 50, 40, true)));
C.ok(e1.err && e1.t == null && e1.h == null && e1.batt === 40, "H5075 error bit → no reading, battery kept", e1);
const e2 = G.readAdvert(advert("A1", "GVH5110_2EC8", 1, h5101(25, 50, 12, true)));
C.ok(e2.err && e2.t == null && e2.batt === 12, "H5110 error bit → no reading, battery kept", e2);

// °F shown: cToF rounding at the edges (0 °C 32.0, -0.1 °C 31.8, 60 °C 140.0, -20 °C -4.0, 37.8 °C 100.0)
const fs = [[0, 32], [-0.1, 31.8], [60, 140], [-20, -4], [37.8, 100], [25.7, 78.3], [-5.5, 22.1]];
C.ok(fs.every(([c, f]) => G.cToF(c) === f), "°C → °F to a tenth at the edges", fs.map(([c]) => G.cToF(c)));
// H5074 / H5179 give hundredths: 25.34 °C → 77.6 °F (77.612)
C.ok(G.cToF(25.34) === 77.6, "hundredths of a °C to a tenth of a °F", G.cToF(25.34));

// names and keys: two sensors with the same advertised name are still two keys (by address)
const s1 = G.readAdvert(advert("A4:C1:38:00:00:01", "GVH5075_DBF8", 0xec88, h5075(25, 50))), s2 = G.readAdvert(advert("A4:C1:38:00:00:02", "GVH5075_DBF8", 0xec88, h5075(25, 50)));
C.ok(s1.key !== s2.key && s1.name === s2.name, "two sensors with the same name: two keys, the same name", [s1.key, s2.key, s1.name]);
console.log("names shown:", MODELS.map((M) => `${M.name} → "${G.readAdvert(advert("A1", M.name, M.co, M.enc(25, 50))).name}"`).join(", "));
const nm = G.readAdvert(advert("A1", "GVH5075_DBF8", 0xec88, h5075(25, 50))).name;
C.ok(nm === "H5075 DBF8", "H5075's name has Govee's GV prefix taken off like the H5110's (GVH5110_2EC8 → H5110 2EC8)", nm);
// the same company-1 bytes from a phone that doesn't pass the name (iOS often has no localName for an advert that only
// carries manufacturer data until the scan response comes)
const noName = G.readAdvert({ device: { deviceId: "A1" }, rssi: -50, manufacturerData: { 1: hex(h5101(25, 50)) } });
const noName5075 = G.readAdvert({ device: { deviceId: "A1" }, rssi: -50, manufacturerData: { 60552: hex(h5075(25, 50)) } });
const noName5179 = G.readAdvert({ device: { deviceId: "A1" }, rssi: -50, manufacturerData: { 34817: hex(h5179(25, 50)) } });
console.log("no name in the advert:", JSON.stringify({ h5101: noName && noName.model, h5075: noName5075 && [noName5075.model, noName5075.name], h5179: noName5179 && [noName5179.model, noName5179.name] }));
C.ok(noName5075 && noName5179, "an advert without a name still reads for the 0xEC88 / 0x8801 company ids");
process.exitCode = C.done() ? 1 : 0;
