// E17 part A2: day / night targets, Corkbark (rgovee.js status, the phone's row) vs the dashboard (cards/shared.js readSensor,
// used by the Reptiles card and the Morning Brief card) for records that DO have Lights On / Off (dayStart / dayEnd:
// older records, the HA chat, the habitat sensor's shape). R13a #3 (no Lights On / Off) is not re-counted here.
// Every hour 0-23, the same reading, the same record. Run: REPO=<checkout> node repro/targets-hours.js
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/e17w");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" });
const w = dom.window;
let NOW = 0; w.Date.now = () => NOW;
for (const f of ["cards/shared.js", "apps/reptile/www/rmodel.js", "apps/reptile/www/rgovee.js"]) w.eval(fs.readFileSync(path.join(REPO, f), "utf8"));
const G = w.CorkbarkGovee, ARC = w.ARC;
const out = []; const p = (s) => { out.push(s); console.log(s); };
const cases = [
  ["lights 8-20, day+night ranges", { dayStart: 8, dayEnd: 20, tDay: [78, 88], tNight: [70, 76], rhDay: [50, 60], rhNight: [60, 70] }, 73, 65],
  ["lights 8-20, Day ranges only", { dayStart: 8, dayEnd: 20, tDay: [78, 88], rhDay: [50, 60] }, 73, 65],
  ["lights 8-20, Night ranges only", { dayStart: 8, dayEnd: 20, tNight: [70, 76], rhNight: [60, 70] }, 82, 55],
];
let diffs = 0;
p(`# E17 A2: Corkbark row vs the dashboard's readSensor, every hour (Phoenix), ${REPO}`);
for (const [label, tgt, tf, rh] of cases) {
  p(`\n## ${label}: reading ${tf}°F / ${rh}% · tgt ${JSON.stringify(tgt)}`);
  for (let hr = 0; hr < 24; hr++) {
    NOW = Date.parse(`2026-12-31T${String((hr + 7) % 24).padStart(2, "0")}:30:00Z`) + (hr + 7 >= 24 ? 86400000 : 0);
    const app = G.status({ tf, rh, tg: G.recordTgt(tgt), hr });
    const hass = { states: { "sensor.t": { state: String(tf), attributes: { unit_of_measurement: "°F" } }, "sensor.h": { state: String(rh), attributes: {} } } };
    const c = ARC.readSensor(hass, { haTemp: "sensor.t", haRh: "sensor.h", tgt });
    const cw = (ok, r) => (ok == null ? "no check" : ok ? "in" : "out") + (r ? ` ${r.join("-")}` : "");
    const aw = (j, r) => (j == null ? "no check" : j.k === "ok" ? "in" : "out") + (r ? ` ${r.join("-")}` : "");
    const A = `${app.phase} T ${aw(app.t, app.tr)} RH ${aw(app.h, app.hr)}`;
    const B = `${c.ramp ? "ramp" : c.day ? "day" : "night"} T ${cw(c.inT, c.tr)} RH ${cw(c.inH, c.hrng)}`;
    const norm = (s) => s.replace(/^(day|night|ramp) /, "");
    const same = norm(A) === norm(B); if (!same) diffs++;
    p(`${same ? "SAME" : "DIFF"} ${String(hr).padStart(2, "0")}:30 app [${A}] | dashboard [${B}]`);
  }
}
p(`\n${diffs} DIFF hours`);
fs.mkdirSync(path.join(__dirname, "../out"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "../out/targets-hours.txt"), out.join("\n") + "\n");
