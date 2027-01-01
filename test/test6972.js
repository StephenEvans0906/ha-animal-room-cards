// Day / night targets on a record with Lights On / Off (test6972, Duet E17 #3): the dashboard (cards/shared.js targetsAt /
// readSensor: the Reptiles card, its chart band and the Morning Brief) judges the 2 hours after lights on and after lights
// off against the day and night ranges together, as Corkbark does (rgovee.js / rlive.js rangesAt), not only for the Home
// Assistant habitat sensor's ranges. Every hour, the same record, the same reading on both sides.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" });
const w = dom.window;
let NOW = 0; w.Date.now = () => NOW;
for (const f of ["cards/shared.js", "apps/reptile/www/rmodel.js", "apps/reptile/www/rgovee.js"]) w.eval(fs.readFileSync(path.join(__dirname, "..", f), "utf8"));
const G = w.CorkbarkGovee, ARC = w.ARC, L = require("../apps/reptile/link/rlive.js");
const J = JSON.stringify;
const cases = [
  [{ dayStart: 8, dayEnd: 20, tDay: [78, 88], tNight: [70, 76], rhDay: [50, 60], rhNight: [60, 70] }, 73, 65],
  [{ dayStart: 8, dayEnd: 20, tDay: [78, 88], rhDay: [50, 60] }, 73, 65],
  [{ dayStart: 8, dayEnd: 20, tNight: [70, 76], rhNight: [60, 70] }, 82, 55],
  [{ dayStart: 6, dayEnd: 22, tDay: ["80°F", "85"], tNight: [72, 75], rhDay: [40, 60], rhNight: [50, 70] }, 79, 62],
];
const at = (hr) => Date.parse("2026-12-31T00:30:00Z") + ((hr + 7) % 24) * 3600000; // (Phoenix is UTC-7)
const hass = (tf, rh) => ({ states: { "sensor.t": { state: String(tf), attributes: { unit_of_measurement: "°F" } }, "sensor.h": { state: String(rh), attributes: {} } } });
for (const [tgt, tf, rh] of cases) {
  for (let hr = 0; hr < 24; hr++) {
    NOW = at(hr);
    const app = G.status({ tf, rh, tg: G.recordTgt(tgt), hr }), c = ARC.readSensor(hass(tf, rh), { haTemp: "sensor.t", haRh: "sensor.h", tgt });
    const lr = L.rangesAt(L.targetsFor({ id: "x", tgt }, null), hr), dr = ARC.targetsAt(G.recordTgt(tgt), hr);
    const tag = `${J(tgt)} at ${hr}:30`;
    assert.strictEqual(c.ramp, app.phase === "ramp", `${tag}: ramp hours as Corkbark (${app.phase})`);
    assert.strictEqual(J(c.tr || null), J(app.tr || null), `${tag}: the same temperature range`);
    assert.strictEqual(J(c.hrng || null), J(app.hr || null), `${tag}: the same humidity range`);
    assert.strictEqual(c.inT, app.t ? app.t.k === "ok" : null, `${tag}: temperature judged the same`);
    assert.strictEqual(c.inH, app.h ? app.h.k === "ok" : null, `${tag}: humidity judged the same`);
    assert.strictEqual(J([dr.tr || null, dr.hrng || null]), J([lr.t, lr.rh]), `${tag}: the Home Assistant link (rlive.js) agrees`);
  }
}
// the example from the report: 73 °F / 65 % at 8:30 am and 9:30 am is in (the ramp range 70-88 / 50-70), at 10:30 am out
NOW = at(8); let r = ARC.readSensor(hass(73, 65), { haTemp: "sensor.t", haRh: "sensor.h", tgt: cases[0][0] });
assert.ok(r.ramp && r.inT && r.inH && J(r.tr) === "[70,88]" && J(r.hrng) === "[50,70]", "8:30 am: ramp, in");
NOW = at(10); r = ARC.readSensor(hass(73, 65), { haTemp: "sensor.t", haRh: "sensor.h", tgt: cases[0][0] });
assert.ok(!r.ramp && r.inT === false && r.inH === false, "10:30 am: day targets, out");
// the chart band splits into night, ramp and day for a record's own hours too
const now = Date.UTC(2026, 11, 17, 12 + 7, 30), tg = cases[0][0];
const html = ARC.histChartHtml({ haTemp: "sensor.t", tgt: tg, hrs: 12, hist: { t: [[now - 5 * 3600000, 80], [now, 80]], h: [] }, now });
assert.ok((html.match(/<rect /g) || []).length >= 3, "band: night, ramp, day");
console.log("test6972 ok");
