// Enclosure targets come from sensor.reptile_habitat_data (attribute `targets`), with the 2 h ramps after lights on/off.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
const { habitatTgt, readSensor, histChartHtml } = w.ARC;
const SNAKEY = [8, 22, 82, 88, 50, 65, 72, 76, 65, 90, 14];
const hassNew = (t, h) => ({ states: {
  "sensor.reptile_habitat_data": { state: "ok", attributes: { targets: { snakey: SNAKEY } } },
  "sensor.t": { state: String(t), attributes: { unit_of_measurement: "°F" } }, "sensor.h": { state: String(h), attributes: {} } } });
const same = (a, b) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b));
const realNow = w.Date.now;
const atAZ = (hr) => { w.Date.now = () => Date.UTC(2026, 11, 17, hr + 7, 30); }; // Arizona is UTC-7
try {
  const hs = hassNew(80, 60);
  const tg = habitatTgt(hs, "gtp");
  assert.strictEqual(JSON.stringify(tg.tDay), "[82,88]"); assert.strictEqual(JSON.stringify(tg.tNight), "[72,76]"); assert.strictEqual(tg.dayStart, 8);
  assert.strictEqual(habitatTgt(hs, "nope"), null);
  // old sensor still works when the new one is missing
  const old = { states: { "sensor.habitat_targets": { state: JSON.stringify({ snakey: SNAKEY.slice(0, 10) }) } } };
  same(habitatTgt(old, "snakey").tDay, [82, 88]);
  const args = { haTemp: "sensor.t", haRh: "sensor.h", sensorId: "gtp", tgt: { tDay: [1, 2], rhDay: [1, 2] } };
  atAZ(8); let r = readSensor(hs, args);
  assert.strictEqual(JSON.stringify(r.tr), "[72,88]"); assert.strictEqual(JSON.stringify(r.hrng), "[50,90]"); assert.ok(r.ramp); assert.strictEqual(r.inT, true === (80 >= 72));
  atAZ(12); r = readSensor(hs, args);
  assert.strictEqual(JSON.stringify(r.tr), "[82,88]"); assert.strictEqual(JSON.stringify(r.hrng), "[50,65]"); assert.ok(!r.ramp); assert.strictEqual(r.inT, false);
  atAZ(23); r = readSensor(hs, args); assert.ok(r.ramp); same(r.tr, [72, 88]); // 2 h after lights off is a ramp too
  atAZ(2); r = readSensor(hs, args);
  assert.strictEqual(JSON.stringify(r.tr), "[72,76]"); assert.ok(!r.day);
  // chart band: 2 h after lights on uses the combined range (y of band top = 88, bottom = 72)
  const now = Date.UTC(2026, 11, 17, 12 + 7, 30);
  const hist = { t: [[now - 3 * 3600000, 80], [now, 80]], h: [] };
  const html = histChartHtml({ haTemp: "sensor.t", tgt: tg, hrs: 12, hist, now });
  const rects = (html.match(/<rect /g) || []).length;
  assert.ok(rects === 3, "band split into night, ramp, day segments, got " + rects);
  console.log("test63 ok");
} finally { w.Date.now = realNow; }
process.exit(0);
