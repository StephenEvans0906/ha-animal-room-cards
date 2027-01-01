// Corkbark: the Animals spreadsheet keeps Care Targets (test6454, Duet E1 #5), the More footer's version (E1 #7), the
// Overview weight chart's years (E2 #4).
// E1 #5: Export → Animals · CSV has a Care Targets column ("Day Temp 80–88°F; Night Temp 72–78°F; …; Lights On 7"), and
// Import A Spreadsheet on a new phone gives each animal those targets, not the care guide's. A bad value is named.
// E1 #7: a store build's footer is "Version <the phone's version> · Build N", never a fixed "Version 1.0".
// E2 #4: weights from Dec 28 2025 to Dec 28 2026 read "Dec 28, 2025 → Dec 28, 2026", never "Dec 28 → Dec 28".
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, animal, entry } = require("./breed-rig.js");
const WWW = path.join(__dirname, "../apps/reptile/www");
(async () => {
  const tgt = { dayStart: 7, dayEnd: 19, tDay: [80, 88], tNight: [72, 78], rhDay: [40, 60], rhNight: [50, 70] };
  const A = await boot(seed({ animals: [animal("Kyle", { species: "Veiled Chameleon", group: "lizard", stage: "adult", tgt }), animal("Plain", { species: "Corn Snake", group: "snake" })] }));
  const csv = A.R.csvOf("animals");
  const head = csv.split("\n")[0];
  assert.ok(/,Care Targets,Hatched,Mother,Father\s*$/.test(head), head); // (then Hatched and the parents: E18 #1)
  assert.ok(csv.includes("Day Temp 80–88°F; Night Temp 72–78°F; Day Humidity 40–60%; Night Humidity 50–70%; Lights On 7; Lights Off 19"), csv);
  // a new phone with the care guide loaded (its Veiled Chameleon has other night targets)
  const B = await boot({}, undefined, (w) => { w.TextDecoder = TextDecoder; w.__guideLoader = async () => { for (const f of ["rguide-data.js", "rguide.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8")); }; });
  await B.R.addFileBytes("corkbark-animals.csv", new TextEncoder().encode(csv)); await sleep(150);
  for (let i = 0; i < 4; i++) { const go = B.$('#sheethost [data-act="save"]'); if (!go) break; go.click(); await sleep(200); }
  const got = (n) => JSON.parse(B.R.db.lists.animals.find((it) => it.summary === n).description).tgt;
  assert.strictEqual(JSON.stringify(got("Kyle")), JSON.stringify(tgt), "Kyle's own targets came back");
  // a hand-typed one with a bad value: the rest is used, the bad one named
  const IM = A.w.CorkbarkImport;
  const r = IM.tgtRead("day temp: 75-85 °F, Night Humidity 90 to 120%, Lights Off 30");
  assert.strictEqual(JSON.stringify(r.tgt), JSON.stringify({ tDay: [75, 85] }));
  assert.ok(r.bad.some((b) => /^Night Humidity .* Not Used$/.test(b)) && r.bad.some((b) => /^Lights Off 30 Not Used$/.test(b)), JSON.stringify(r.bad));
  assert.strictEqual(IM.tgtText({}), "");

  // ---- E1 #7: the footer
  const P = await boot({}, undefined, (w) => { w.Capacitor = { Plugins: { App: { getInfo: async () => ({ version: "1.0.4" }) } } }; w.fetch = async (u) => (/build\.json/.test(u) ? { ok: true, json: async () => ({ number: 41, commit: "abc1234", store: "play" }) } : { ok: false }); });
  await P.click('[data-act="tab"][data-t="more"]'); await sleep(20);
  const foot = P.$('[data-act="buildline"]').textContent;
  assert.strictEqual(foot, "Version 1.0.4 · Build 41");
  assert.ok(!/Version 1\.0 ·/.test(foot), foot);

  // ---- E2 #4: the weight chart says the years
  const W = await boot(seed({ animals: [animal("Gus", { species: "Leopard Gecko", group: "lizard", stage: "adult" })], log: [["2025-12-28", 40], ["2026-06-01", 50], ["2026-12-28", 60]].map(([d, g], i) => entry("w", { id: `w${i}`, animalId: "gus", type: "weight", date: d, grams: g })) }), Date.parse("2027-01-05T12:00:00"));
  await W.click('[data-act="tab"][data-t="animals"]'); await W.click('[data-act="animal"][data-id="gus"]');
  assert.ok(/Dec 28, 2025 → Dec 28, 2026/.test(W.$("main").textContent), W.$("main").textContent.slice(0, 600));
  console.log("test6454: all passed");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
