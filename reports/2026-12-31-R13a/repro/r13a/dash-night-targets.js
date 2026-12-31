// R13a, class of E4 #3 / E6 #1 (night readings judged against the Day targets): the Home Assistant dashboard's shared
// sensor check (cards/shared.js readSensor → targetsAt), used by the Reptile Room card and the Morning Brief card, with a
// Corkbark record whose targets were made in the app (Day and Night ranges, no Lights On / Off), at 11 pm Arizona time.
// Compared with the phone app's own rule (apps/reptile/www/rgovee.js rangesAt: 7 am to 7 pm when there are no hours).
// Run: REPO=<checkout> node dash-night-targets.js
const path = require("path"), fs = require("fs");
const REPO = path.resolve(process.env.REPO || "/root/w/r13aw");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const AT = Date.parse("2026-12-24T06:00:00Z"); // 11 pm Dec 23 in Phoenix (UTC-7), the clock the dashboard uses
const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://ha.local/" });
const w = dom.window; w.eval(`Date.now = () => ${AT};`);
w.customElements.define = () => {}; // (cards/shared.js defines a base element; not needed here)
try { w.eval(fs.readFileSync(path.join(REPO, "cards/shared.js"), "utf8")); } catch (e) { console.log("shared.js:", e.message); }
const A = w.ARC;
const tgt = { tDay: [78, 88], tNight: [68, 75], rhDay: [20, 30], rhNight: [30, 50] }; // what Corkbark's own form saves (E6 r5)
const hass = { states: { "sensor.verde_t": { state: "72", attributes: { unit_of_measurement: "°F" } }, "sensor.verde_rh": { state: "40", attributes: { unit_of_measurement: "%" } } } };
const r = A.readSensor(hass, { haTemp: "sensor.verde_t", haRh: "sensor.verde_rh", tgt, id: "verde" });
console.log("dashboard at 11 pm:", JSON.stringify({ tf: r.tf, hv: r.hv, day: r.day, tr: r.tr, hrng: r.hrng, inT: r.inT, inH: r.inH }));
const ok = r.day === false && r.inT === true && r.inH === true;
console.log(`${ok ? "✓" : "✗"} 72 °F / 40 % at 11 pm is judged against the Night target (68–75 °F, 30–50 %), as the phone app does`);
process.exit(0);
