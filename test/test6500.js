// Corkbark Govee, the pure parts Duet's campaign 4 found wrong (Dec 31 2026; test6500):
//  - E6 #1 / E4 #3: an animal with no Lights On / Off (the app's own form has none) is judged by 7 am to 7 pm, as Log It
//    and the charts: at 11 pm against the NIGHT targets (rgovee.js and the test builds' rlive.js the same).
//  - E6 #2 / E1 #6: a point stamped in the future (a phone clock set wrong once) doesn't stop the history.
//  - E6 #16: the H5074 / H5179 / H5051 formats are range-checked like the others (a garbled advert is no reading).
//  - E6 #10: a Govee Cloud sensor whose unit Govee doesn't name, reading under 50, is °C; one named Fahrenheit is not.
//  - E6 #17: a chart's night average is one night (the early morning goes with the evening before).
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const G = require("../apps/reptile/www/rgovee.js");
const L = require("../apps/reptile/link/rlive.js");
const MIN = 60000;

(async () => {
  // ---- day / night with no hours on the record ----
  const app = { tDay: [78, 88], tNight: [68, 75], rhDay: [20, 30], rhNight: [30, 50] }; // (what the app's form saves)
  const tg = G.recordTgt(app);
  const r23 = G.rangesAt(tg, 23);
  assert.deepStrictEqual(r23, { phase: "night", t: [68, 75], rh: [30, 50] }, "11 pm: the night targets");
  assert.deepStrictEqual(G.rangesAt(tg, 12), { phase: "day", t: [78, 88], rh: [20, 30] }, "noon: the day targets");
  assert.strictEqual(G.rangesAt(tg, 3).phase, "night");
  assert.strictEqual(G.rangesAt(tg, 7).phase, "ramp", "the 2 hours after 7 am are ramp hours, as with the record's own hours");
  const st = G.status({ tf: 72, rh: 40, tg, hr: 23 });
  assert.strictEqual(st.word, "In Range", JSON.stringify(st));
  for (let hr = 0; hr < 24; hr++) assert.strictEqual(G.rangesAt(tg, hr).phase === "night", G.isNight(app, new Date(2026, 11, 24, hr, 30).getTime()) && G.rangesAt(tg, hr).phase !== "ramp", `hour ${hr}: the row and Log It agree`);
  // (the test builds' live row: the same rule)
  for (let hr = 0; hr < 24; hr++) assert.deepStrictEqual(L.rangesAt(L.recordTgt(app), hr), G.rangesAt(tg, hr), `rlive.js at ${hr}`);
  // a record with only day ranges: judged by them all day and night (no night range to use)
  const dayOnly = G.recordTgt({ tDay: [80, 85] });
  assert.deepStrictEqual(G.rangesAt(dayOnly, 23).t, [80, 85]);
  // the record's own hours still win
  assert.strictEqual(G.rangesAt(G.recordTgt({ ...app, dayStart: 9, dayEnd: 21 }), 20).phase, "day");

  // ---- a stray future point ----
  const now = new Date("2026-12-24T12:00:00").getTime(), m0 = Math.floor(now / MIN);
  let h = [[m0 + 1440, 80, 50]]; // (a day ahead)
  let added = 0;
  for (let i = 0; i < 48; i++) { const n = G.addHist(h, now + i * 30 * MIN, 82, 45); if (n) { h = n; added++; } }
  assert.strictEqual(added, 48, `every half hour kept: ${added}`);
  assert.ok(!h.some((p) => p[0] === m0 + 1440 && p[1] === 80), "the stray point is dropped");
  // a point within the hour ahead (a clock a few minutes off) is still just "this half hour"
  assert.strictEqual(G.addHist([[m0 + 10, 80, 50]], now, 81, 50), null);

  // ---- the <hHB formats are range-checked ----
  const le16 = (v) => { const x = v & 0xffff; return [x & 0xff, (x >> 8) & 0xff]; };
  const hex = (a) => a.map((b) => b.toString(16).padStart(2, "0")).join("");
  const h5179 = (t100, h100) => hex([0xec, 0x00, 0x01, 0x01, ...le16(t100), ...le16(h100), 90]);
  const ok = G.decodeMfr(0x8801, h5179(2500, 5000), "Govee_H5179_3CD5");
  assert.ok(ok.t === 25 && ok.h === 50 && !ok.err, JSON.stringify(ok));
  const bad = G.decodeMfr(0x8801, h5179(32700, 65500), "Govee_H5179_3CD5");
  assert.ok(bad.t == null && bad.h == null && bad.err, `a garbled H5179 is no reading: ${JSON.stringify(bad)}`);
  const h5074 = G.decodeMfr(0xec88, hex([0x00, ...le16(15000), ...le16(4000), 80, 0x02]), "Govee_H5074_1234");
  assert.ok(h5074.t == null && h5074.err, `150 °C on an H5074: ${JSON.stringify(h5074)}`);

  // ---- Govee Cloud units ----
  const API = G.API;
  const devs = [
    { sku: "H5179", device: "D1", deviceName: "A", type: "devices.types.thermometer", capabilities: [{ instance: "sensorTemperature", parameters: { unit: "unit.temperature.celsius" } }] },
    { sku: "H5179", device: "D2", deviceName: "B", type: "devices.types.thermometer", capabilities: [{ instance: "sensorTemperature", parameters: { unit: "unit.temperature.fahrenheit" } }] },
    { sku: "H5179", device: "D3", deviceName: "C", type: "devices.types.thermometer", capabilities: [{ instance: "sensorTemperature" }] },
  ];
  let sent = 26.5;
  const http = async (o) => (o.url === API + "/user/devices" ? { status: 200, data: { code: 200, data: devs } } : { status: 200, data: { code: 200, payload: { capabilities: [{ instance: "sensorTemperature", state: { value: sent } }, { instance: "sensorHumidity", state: { value: 50 } }] } } });
  const list = await G.cloudDevices(http, "k");
  assert.deepStrictEqual(list.map((d) => [d.celsius, !!d.fahrenheit]), [[true, false], [false, true], [false, false]]);
  assert.strictEqual((await G.cloudState(http, "k", list[0])).t, 79.7, "named Celsius");
  assert.strictEqual((await G.cloudState(http, "k", list[2])).t, 26.5, "no unit named, 26.5: °F as Govee sends it, never guessed (Duet R13a #1)");
  sent = 79.7;
  assert.strictEqual((await G.cloudState(http, "k", list[2])).t, 79.7, "no unit named, 79.7: °F");
  sent = 45;
  assert.strictEqual((await G.cloudState(http, "k", list[1])).t, 45, "named Fahrenheit: 45 stays °F");
  sent = 160;
  assert.strictEqual((await G.cloudState(http, "k", list[1])).t, null, "over 150 °F: no reading (Log It can't take it either)");
  assert.strictEqual((await G.cloudState(http, "k", list[1])).bad, true, "over 150 °F: marked bad (Sensor Error, R13a #2)");

  // ---- the night average is one night ----
  const T = { dayStart: 7, dayEnd: 19, tDay: [78, 88], tNight: [68, 75] };
  const pts = [];
  for (const d of ["2026-12-20", "2026-12-21", "2026-12-22"]) {
    pts.push([Math.floor(new Date(`${d}T03:00:00`).getTime() / MIN), 70, 40]); // (the early morning: the night before)
    pts.push([Math.floor(new Date(`${d}T12:00:00`).getTime() / MIN), 84, 30]);
    pts.push([Math.floor(new Date(`${d}T22:00:00`).getTime() / MIN), 72, 40]);
  }
  const s = G.histSeries(pts, T, "2026-09-25", "2026-12-24");
  assert.deepStrictEqual(s.t.night, [{ date: "2026-12-19", v: 70 }, { date: "2026-12-20", v: 71 }, { date: "2026-12-21", v: 71 }, { date: "2026-12-22", v: 72 }], JSON.stringify(s.t.night));
  assert.deepStrictEqual(s.t.day.map((p) => p.v), [84, 84, 84]);

  console.log("test6500 ok: Govee: night targets with no hours, a future point, range checks, Cloud units, one night per point");
})().catch((e) => { console.error(e); process.exit(1); });
