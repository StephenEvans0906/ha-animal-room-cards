// E17 part D: the Morning Brief card's "On Target" count for the reptiles (cards/morning-brief-card.js _getLiveReptiles,
// used when there is no animal_status sensor) against Corkbark's rows (rgovee.js status) for the same records and readings,
// at 9 pm, 11 pm and 8:30 am Phoenix: three animals with Lights On / Off on their records (8 am - 8 pm), one with Day and Night
// ranges, one with Day ranges only, one with both and a reading in its night range. (R13a #3, no Lights On / Off, is not
// counted again here.) REPO=<checkout> node repro/brief-reptiles.js → OUT/out/brief-reptiles.txt
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/e17w");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const J = JSON.stringify;
const out = []; const p = (s) => { out.push(s); console.log(s); };
const recs = [
  ["Ada", { id: "ada", haTemp: "sensor.ada_t", haRh: "sensor.ada_h", tgt: { dayStart: 8, dayEnd: 20, tDay: [78, 88], tNight: [70, 76], rhDay: [50, 60], rhNight: [60, 70] } }, 73, 65],
  ["Bo", { id: "bo", haTemp: "sensor.bo_t", haRh: "sensor.bo_h", tgt: { dayStart: 8, dayEnd: 20, tDay: [78, 88], rhDay: [50, 60] } }, 73, 65],
  ["Cy", { id: "cy", haTemp: "sensor.cy_t", haRh: "sensor.cy_h", tgt: { dayStart: 8, dayEnd: 20, tDay: [78, 88], tNight: [70, 76], rhDay: [50, 60], rhNight: [60, 70] } }, 80, 55],
];
(async () => {
  p(`# E17 D: Morning Brief "On Target" vs Corkbark's rows (${REPO})`);
  for (const at of ["2026-12-31T04:00:00Z", "2026-12-31T06:00:00Z", "2026-12-31T15:30:00Z"]) {
    const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window; const NOW = Date.parse(at); w.Date.now = () => NOW;
    for (const f of ["cards/shared.js", "apps/reptile/www/rmodel.js", "apps/reptile/www/rgovee.js", "cards/morning-brief-card.js"]) w.eval(fs.readFileSync(path.join(REPO, f), "utf8"));
    const hr = new Date(NOW - 7 * 3600000).getUTCHours();
    const states = {};
    for (const [, d, t, h] of recs) { states[d.haTemp] = { state: String(t), attributes: { unit_of_measurement: "°F" } }; states[d.haRh] = { state: String(h), attributes: {} }; }
    const c = w.document.createElement("morning-brief-card");
    c._hass = { states };
    c._config = {};
    c._reptileItems = recs.map(([n, d]) => ({ summary: n, description: J(d) }));
    const live = c._getLiveReptiles();
    p(`\n## ${String(hr).padStart(2, "0")}:${at.slice(14, 16)} Phoenix · brief: On Target ${live ? live.statValue : "(none)"}; lines ${J(live ? live.offTargetLines.map((x) => x.text) : [])}`);
    for (const [n, d, t, h] of recs) {
      const s = w.CorkbarkGovee.status({ tf: t, rh: h, tg: w.CorkbarkGovee.recordTgt(d.tgt), hr });
      const r = w.ARC.readSensor({ states }, d);
      p(`   ${n} ${t}°F ${h}%: Corkbark "${s.word || "(no words: no range now)"}" (${s.phase}) | brief's readSensor inT ${r.inT} inH ${r.inH} (${r.ramp ? "ramp" : r.day ? "day" : "night"})`);
    }
  }
  fs.mkdirSync(path.join(__dirname, "../out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "../out/brief-reptiles.txt"), out.join("\n") + "\n");
})();
