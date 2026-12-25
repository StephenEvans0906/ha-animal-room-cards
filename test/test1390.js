// test1390: guide provenance after Corkbark v4 / Leaflitter v2.2 (Dec 2026). New care sites: Reptile Centre (rc),
// Backwater Reptiles (bw), LiveAquaria (la) for Corkbark; more Bio Dude care sheets for Leaflitter. The rule for both
// guides: a care value shown without "About" has two different care sites behind it.
// Corkbark: every husbandry field outside `unc` (temps, humidity, enclosure, feeding, UVB, zone) has 2+ care sites in
// `src`; the new keys resolve to real URLs. Leaflitter: every species' care field outside `unc` (difficulty, moisture,
// temperature, ventilation, protein, breeding, temperament, springtails) has 2+ source labels other than Wikipedia;
// every source row is a labeled https URL; approximate entries still say why.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const D = require("../apps/reptile/www/rguide-data.js");
const G = require("../apps/reptile/www/rguide.js");

// ---- Corkbark ----
const CARE = ["rf", "rm", "jf", "tt", "rc", "bw", "la"];
const HUS = ["day", "night", "bask", "rh", "rhN", "water", "encl", "feed", "uvb", "zone", "inc", "tad"];
const sites = (e) => new Set(e.src.map((s) => s.split(":")[0]).filter((k) => CARE.includes(k)));
for (const e of D) {
  const firm = HUS.filter((f) => e[f] != null && !e.unc.includes(f));
  if (firm.length) assert.ok(sites(e).size >= 2, `${e.id}: ${firm} shown as confirmed with care sites [${[...sites(e)]}]`);
  assert.strictEqual(G.sources(e).length, e.src.length, e.id + " every source resolves");
  assert.strictEqual(e.checked, "2026-12", e.id + " checked");
}
assert.strictEqual(G.SRC.rc[0], "Reptile Centre");
assert.strictEqual(G.sources({ src: ["rc:pages/info-corn-snake-care-sheet"] })[0].url, "https://www.reptilecentre.com/pages/info-corn-snake-care-sheet");
assert.strictEqual(G.sources({ src: ["bw:snakes/rough-green-snake-for-sale"] })[0].url, "https://www.backwaterreptiles.com/snakes/rough-green-snake-for-sale.html");
assert.strictEqual(G.sources({ src: ["la:products/dwarf-african-frog"] })[0].url, "https://www.liveaquaria.com/products/dwarf-african-frog");
const rcN = D.filter((e) => e.src.some((s) => s.startsWith("rc:"))).length;
assert.ok(rcN >= 20, `entries with a Reptile Centre sheet: ${rcN}`);
const wtf = G.byId("whites-tree-frog");
assert.ok(/Reptile Centre/.test(G.sourceLine(wtf)), G.sourceLine(wtf));

// incubation (read by the clutch tracker, rbreed.js incOf): {days: [min, max], f: [lo, hi]} or {byTemp: [{f, days}]}
// with bands that don't overlap; tad = tadpole to froglet days, frogs and salamanders only
const pair = (r) => Array.isArray(r) && r.length === 2 && r.every((x) => typeof x === "number" && x > 0) && r[0] <= r[1];
const withInc = D.filter((e) => e.inc);
for (const e of withInc) {
  const v = e.inc;
  if (v.byTemp) {
    assert.ok(Array.isArray(v.byTemp) && v.byTemp.length >= 2 && v.byTemp.every((b) => pair(b.f) && pair(b.days) && b.f[0] >= 60 && b.f[1] <= 95), e.id + " inc bands");
    const bs = [...v.byTemp].sort((a, b) => a.f[0] - b.f[0]);
    bs.forEach((b, i) => i && assert.ok(b.f[0] > bs[i - 1].f[1], e.id + " inc bands overlap"));
  } else {
    assert.ok(pair(v.days) && v.days[1] <= 400 && (v.f === undefined || (pair(v.f) && v.f[0] >= 60 && v.f[1] <= 95)), e.id + " inc " + JSON.stringify(v));
  }
  assert.ok(!e.prey || e.g === "Snake", e.id);
}
for (const e of D.filter((x) => x.tad)) assert.ok(pair(e.tad) && ["Frog", "Salamander"].includes(e.g), e.id + " tad");
const LIVE = /^(Boa|Corallus|Epicrates|Eunectes|Eryx|Candoia|Lichanura|Charina|Thamnophis|Nerodia|Tiliqua|Corucia|Trioceros jacksonii|Salamandra)\b/;
assert.ok(!D.some((e) => e.inc && LIVE.test(e.sci)), "no incubation on live-bearers: " + D.filter((e) => e.inc && LIVE.test(e.sci)).map((e) => e.id));

// ---- Leaflitter ----
global.window = global;
eval(fs.readFileSync(path.join(__dirname, "../apps/isopod/src/isoguide-data.js"), "utf8"));
const R = window.ISOPOD_GUIDE_DATA, S = window.ISOPOD_GUIDE_SRC;
const ICARE = ["diff", "moist", "t", "vent", "pro", "breed", "temper", "spring"];
for (const [k, v] of Object.entries(S)) assert.ok(Array.isArray(v) && v[0] && /^https:\/\/\S+$/.test(v[1]), "source row " + k);
for (const e of R) {
  assert.ok((e.src || []).length && e.src.every((k) => S[k]), e.id + " sources resolve");
  assert.strictEqual(e.checked, "2026-12", e.id + " checked");
  if (e.approx !== undefined) assert.ok(typeof e.approx === "string" && e.approx.length > 10, e.id + " approx says why");
  if (e.of || e.kind === "springtail") continue;
  const labels = new Set(e.src.map((k) => S[k][0]).filter((l) => l !== "Wikipedia"));
  const firm = ICARE.filter((f) => e[f] != null && !(e.unc || []).includes(f));
  if (firm.length) assert.ok(labels.size >= 2, `${e.id}: ${firm} shown as confirmed with sources [${[...labels]}]`);
}
const bio = new Set(R.flatMap((e) => (e.src || []).filter((k) => S[k][0] === "The Bio Dude")));
assert.ok(bio.size >= 10, `Bio Dude pages in use: ${bio.size}`);
console.log(`test1390 ok (Corkbark: ${rcN} entries with Reptile Centre, ${withInc.length} with incubation; Leaflitter: ${bio.size} Bio Dude pages)`);
