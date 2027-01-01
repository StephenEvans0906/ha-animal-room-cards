// The Home Assistant dashboard's sensor check (cards/shared.js targetsAt / readSensor: Reptile Room card, Morning Brief
// card, the chart band) with a Corkbark record whose targets were made in the app (Day and Night ranges, no Lights
// On / Off): 7 am to 7 pm, as the phone app judges it, never the Day range all night (Duet R13a #3, Dec 31 2026).
// A target with no Night range (Siphon's tanks) keeps the Day range all day, as before.
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const G = require("../apps/reptile/www/rgovee.js");
const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" });
dom.window.customElements.define = () => {};
dom.window.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
const A = dom.window.ARC;
const P = (x) => JSON.parse(JSON.stringify(x));
const app = { tDay: [78, 88], tNight: [68, 75], rhDay: [20, 30], rhNight: [30, 50] };
assert.deepStrictEqual(P(A.targetsAt(app, 23)), { day: false, tr: [68, 75], hrng: [30, 50] }, "11 pm: night");
assert.deepStrictEqual(P(A.targetsAt(app, 3)), { day: false, tr: [68, 75], hrng: [30, 50] }, "3 am: night");
assert.deepStrictEqual(P(A.targetsAt(app, 12)), { day: true, tr: [78, 88], hrng: [20, 30] }, "noon: day");
// the same phase as the phone app at every hour away from its ramp hours
for (let hr = 0; hr < 24; hr++) {
  if ((hr >= 7 && hr < 9) || (hr >= 19 && hr < 21)) continue;
  const a = G.rangesAt(G.recordTgt(app), hr), d = A.targetsAt(app, hr);
  assert.strictEqual(d.day, a.phase === "day", `hour ${hr}`);
  assert.deepStrictEqual(P(d.tr), a.t, `hour ${hr} temp`);
}
// only a Night temperature: the humidity side uses the other's
assert.deepStrictEqual(P(A.targetsAt({ tDay: [78, 88], tNight: [68, 75], rhDay: [40, 60] }, 23)), { day: false, tr: [68, 75], hrng: [40, 60] });
// no Night range (a Siphon tank): the Day range all day, as before
assert.deepStrictEqual(P(A.targetsAt({ tDay: [76, 80] }, 23)), { day: true, tr: [76, 80] });
// records with their own hours: unchanged
assert.deepStrictEqual(P(A.targetsAt({ ...app, dayStart: 9, dayEnd: 21 }, 20)), { day: true, tr: [78, 88], hrng: [20, 30] });
// readSensor at 11 pm Phoenix (the dashboard's clock): 72 °F / 40 % is In Range at night
const AT = Date.parse("2026-12-24T06:00:00Z");
dom.window.eval(`Date.now = () => ${AT};`);
const hass = { states: { "sensor.t": { state: "72", attributes: { unit_of_measurement: "°F" } }, "sensor.h": { state: "40", attributes: { unit_of_measurement: "%" } } } };
const r = A.readSensor(hass, { haTemp: "sensor.t", haRh: "sensor.h", tgt: app, id: "v" });
assert.ok(r.day === false && r.inT === true && r.inH === true, JSON.stringify(r));
console.log("test6901 ok: the dashboard judges app-made targets with no hours at night against the Night range");
