// Morning Brief On Target (test6973, Duet E17 #4): the brief's own count (no animal_status sensor) leaves out an animal
// that has no range at this hour (only Day targets, at night), so "On Target N/M" adds up with its lines, and a side with
// no range (humidity with only a temperature target) doesn't stop an animal being on target. The ramp hours after lights
// on / off use both ranges (test6972), as Corkbark.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const recs = [
  ["Ada", { id: "ada", haTemp: "sensor.ada_t", haRh: "sensor.ada_h", tgt: { dayStart: 8, dayEnd: 20, tDay: [78, 88], tNight: [70, 76], rhDay: [50, 60], rhNight: [60, 70] } }, 73, 65],
  ["Bo", { id: "bo", haTemp: "sensor.bo_t", haRh: "sensor.bo_h", tgt: { dayStart: 8, dayEnd: 20, tDay: [78, 88], rhDay: [50, 60] } }, 73, 65],
  ["Cy", { id: "cy", haTemp: "sensor.cy_t", haRh: "sensor.cy_h", tgt: { dayStart: 8, dayEnd: 20, tDay: [78, 88], tNight: [70, 76], rhDay: [50, 60], rhNight: [60, 70] } }, 80, 55],
  ["Dee", { id: "dee", haTemp: "sensor.dee_t", haRh: "sensor.dee_h", tgt: { dayStart: 8, dayEnd: 20, tNight: [70, 76], tDay: [78, 88] } }, 74, 40],
];
const brief = (at, list = recs) => {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window, NOW = Date.parse(at); w.Date.now = () => NOW;
  for (const f of ["cards/shared.js", "cards/morning-brief-card.js"]) w.eval(fs.readFileSync(path.join(__dirname, "..", f), "utf8"));
  const states = {};
  for (const [, d, t, h] of list) { states[d.haTemp] = { state: String(t), attributes: { unit_of_measurement: "°F" } }; states[d.haRh] = { state: String(h), attributes: {} }; }
  const c = w.document.createElement("morning-brief-card");
  c._hass = { states }; c._config = {};
  c._reptileItems = list.map(([n, d]) => ({ summary: n, description: J(d) }));
  return c._getLiveReptiles();
};
// 11 pm: Bo has no night range (left out); Dee has a night temperature range and no humidity one (on target); Cy too hot
let r = brief("2026-12-31T06:00:00Z");
assert.strictEqual(r.total, 3, "Bo, with no range tonight, isn't counted");
assert.strictEqual(r.onTarget, 2, "Ada and Dee on target (Dee has no humidity range: only its temperature is judged)");
assert.strictEqual(J(r.offTargetLines.map((x) => x.text.split(":")[0])), J(["Cy"]), "one line: Cy");
assert.strictEqual(r.total - r.onTarget, r.offTargetLines.length, "N/M adds up with the lines");
// 9 pm, a ramp hour: both ranges together (Ada and Cy in, Bo against its day range: out)
r = brief("2026-12-31T04:00:00Z");
assert.strictEqual(r.total, 4); assert.strictEqual(r.onTarget, 3, "Ada, Cy, Dee in the ramp range");
assert.strictEqual(J(r.offTargetLines.map((x) => x.text.split(":")[0])), J(["Bo"]), "Bo out, with its line");
// noon: everyone has a day range
r = brief("2026-12-31T19:00:00Z");
assert.strictEqual(r.total, 4);
assert.strictEqual(r.total - r.onTarget, r.offTargetLines.length, "noon: N/M adds up with the lines");
// only animals with no range now: no tile at all
assert.strictEqual(brief("2026-12-31T06:00:00Z", [recs[1]]), null, "nothing to judge: no On Target tile");
console.log("test6973 ok");
