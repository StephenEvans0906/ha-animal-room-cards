// Corkbark live readings, one display with sources (test7100): apps/reptile/www/rclimate.js, the pure parts. A source
// with a good reading now wins; one registered { first: true } goes first (the test builds' Home Assistant); an old
// reading says Sensor Not Reporting and a failed one its error, never In Range; Off Target Now lists only animals off
// now, worst first ("Snakey: Too Cold · 71°F"); nothing when all are in range; a chart's Low, High and % of readings in
// the target band judged at each reading's own hour (ramp hours combined, as the dashboard). Its words are Title Case
// and it has no words a store build must not show.
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const fs = require("fs"), path = require("path");
const C = require("../apps/reptile/www/rclimate.js");
const S = require("../scripts/roomapp-store.js");
const NOW = new Date("2026-12-24T12:00:00").getTime(), MIN = 60000;
const TGT = { dayStart: 7, dayEnd: 19, tDay: [78, 88], tNight: [68, 75], rhDay: [50, 75], rhNight: [50, 75] };
const text = (h) => h.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

// ---- statsOf: Low, High, % in the band at each reading's hour ----
const at = (h, m = 0) => new Date(2026, 11, 23, h, m).getTime();
const pts = [[at(12), 80, 60], [at(13), 90, 80], [at(23), 70, 55], [at(2), 80, 45], [at(8), 76, null]];
// noon 80 in (78-88), 1 pm 90 out, 11 pm 70 in (68-75), 2 am 80 out, 8 am (ramp 68-88) 76 in → 3 of 5
assert.deepStrictEqual(C.statsOf(pts, TGT, "t"), { lo: 70, hi: 90, n: 5, pct: 60 });
// humidity: 60 in, 80 out, 55 in, 45 out; the 8 am point has none
assert.deepStrictEqual(C.statsOf(pts, TGT, "rh"), { lo: 45, hi: 80, n: 4, pct: 50 });
assert.strictEqual(C.statsOf([], TGT, "t"), null, "no readings: no line");
assert.strictEqual(C.statsOf(pts, null, "t").pct, null, "no targets: no %");
assert.strictEqual(C.statsText(C.statsOf(pts, TGT, "t"), "t"), "Low 70.0°F · High 90.0°F · 60% Of Readings In The Target Band");
assert.strictEqual(C.statsText(C.statsOf(pts, null, "rh"), "rh"), "Low 45% · High 80%");

// ---- sources ----
const src = (id, label, rd, extra = {}) => ({ id, label, has: (a) => !!rd[a.id], current: (a) => rd[a.id] || null, ...extra });
const gv = {}, ha = {};
const D = C.create({ now: () => NOW });
D.register(src("govee", "Govee", gv));
D.register(src("ha", "Home Assistant", ha), { first: true });
assert.deepStrictEqual(D.sources.map((s) => s.id), ["ha", "govee"], "the first: true source goes first");
D.register(src("govee", "Again", gv)); assert.strictEqual(D.sources.length, 2, "a source once");
const snakey = { id: "s1", name: "Snakey", tgt: TGT }, verde = { id: "v1", name: "Verde", tgt: TGT }, gus = { id: "g1", name: "Gus", tgt: TGT };
gv.s1 = { t: 71, rh: 60, at: NOW - 2 * MIN, error: "", stale: false, label: "Govee Bluetooth" };
// Govee only: its reading, judged at noon (day 78-88): too cold
let j = D.judged(snakey);
assert.strictEqual(j.r.src, "govee"); assert.strictEqual(j.st.word, "Too Cold"); assert.strictEqual(j.st.k, "bad");
assert.strictEqual(text(D.rowInner(snakey)), "🌡️ 71.0°F · 💧 60% · Too Cold · Govee Bluetooth");
assert.ok(/<span class="late">71\.0°F<\/span>/.test(D.rowInner(snakey)) && /<b class="late">Too Cold<\/b>/.test(D.rowInner(snakey)), "colored by status");
// both: the first source's good reading wins
ha.s1 = { t: 84, rh: 62, at: NOW - MIN, error: "", stale: false };
j = D.judged(snakey); assert.strictEqual(j.r.src, "ha"); assert.strictEqual(j.st.word, "In Range");
assert.ok(/Home Assistant/.test(D.rowInner(snakey)), "says where the reading came from");
// the first source down: the other's good reading
ha.s1 = { t: 84, rh: 62, at: NOW - MIN, error: "Couldn't Reach", stale: false };
assert.strictEqual(D.judged(snakey).r.src, "govee");
// every source old or failed: said so, never In Range, never off target
delete gv.s1; ha.s1 = { t: 84, rh: 62, at: NOW - 4 * 3600000, error: "", stale: true };
j = D.judged(snakey); assert.strictEqual(j.st, null);
assert.ok(/Sensor Not Reporting/.test(D.rowInner(snakey)) && !/In Range/.test(D.rowInner(snakey)), D.rowInner(snakey));
ha.s1 = { t: null, rh: null, at: 0, error: "Sensor Error", stale: false };
assert.strictEqual(text(D.rowInner(snakey)), "⚠️ Sensor Error · Home Assistant");
ha.s1 = { t: 80, rh: 60, at: NOW, error: "Sensor Error", stale: false };
assert.ok(/Sensor Error/.test(D.rowInner(snakey)) && !/In Range/.test(D.rowInner(snakey)), "an error with an old value: not In Range");
// no source has anything: no line, no empty span
assert.strictEqual(D.rowInner(gus), ""); assert.strictEqual(D.rowHtml(gus), "", "no sensor: nothing on the row");
assert.ok(/data-clim="s1"/.test(D.rowHtml(snakey)));
assert.strictEqual(D.rowHtml({ ...snakey, archived: true }), "", "archived: nothing");

// ---- Off Target Now ----
ha.s1 = { t: 71, rh: 60, at: NOW, error: "", stale: false };
gv.v1 = { t: 89.5, rh: 40, at: NOW, error: "", stale: false, label: "Govee Cloud" };
gv.g1 = { t: 82, rh: 60, at: NOW, error: "", stale: false };
const off = D.offTarget([verde, snakey, gus]);
assert.deepStrictEqual(off.map((x) => x.a.name), ["Verde", "Snakey"], "Gus is in range; the clearly off first");
assert.strictEqual(D.offText(off[0]), "A Bit Warm · 89.5°F (Target 78–88°F) · Too Dry · 40% (Target 50–75%)");
assert.strictEqual(D.offText(off[1]), "Too Cold · 71.0°F (Target 78–88°F)");
const kit = { icon: () => "<svg></svg>" };
for (const k of [kit, null]) {
  const h = D.todayInner([verde, snakey, gus], k);
  assert.ok(/Off Target Now/.test(h) && /data-act="animal" data-id="s1"/.test(h) && /data-act="animal" data-id="v1"/.test(h) && !/data-id="g1"/.test(h), h);
  assert.ok(/Snakey/.test(text(h)) && /Too Cold · 71\.0°F/.test(text(h)), text(h));
}
assert.ok(/🌡️ Snakey: Too Cold · 71\.0°F/.test(text(D.todayInner([snakey], null))), "without the kit: the name and what is off on one line");
// all in range (or old): nothing at all
ha.s1 = { t: 80, rh: 60, at: NOW, error: "", stale: false }; gv.v1 = { ...gv.v1, stale: true };
assert.strictEqual(D.todayInner([verde, snakey, gus], kit), "", "nothing off target: nothing shown");
assert.ok(/^<div id="tclim" data-climtoday><\/div>$/.test(D.todayHtml([verde, snakey, gus], kit)), "an empty holder to draw into");
assert.strictEqual(D.todayHtml([{ id: "x" }], kit), "", "no animal with a sensor: not even the holder");

// ---- a chart's line: the first source with readings in the chart's days ----
const E = C.create({ now: () => NOW });
E.register(src("govee", "Govee", { s1: {} }, { history: () => pts }));
E.register(src("ha", "Home Assistant", { s1: {} }, { history: () => [], targets: () => null }), { first: true });
assert.strictEqual(text(E.statsLine(snakey, at(0), NOW, "t")), "Low 70.0°F · High 90.0°F · 60% Of Readings In The Target Band · Govee", "Home Assistant had none: Govee's");
const F = C.create({ now: () => NOW });
F.register(src("ha", "Home Assistant", { s1: {} }, { history: () => [[at(12), 95, null], [at(1), 60, 50]], targets: () => ({ tDay: [90, 100] }) }));
assert.strictEqual(text(F.statsLine(snakey, at(0), NOW, "t")), "Low 60.0°F · High 95.0°F · 50% Of Readings In The Target Band · Home Assistant", "the source's own targets");
assert.strictEqual(F.statsLine(snakey, at(13), NOW, "t"), "", "outside the chart's days: nothing");
assert.strictEqual(F.statsLine(gus, at(0), NOW, "t"), "");
// a source that throws never breaks the screen
const G2 = C.create({ now: () => NOW });
G2.register({ id: "bad", label: "Bad", has: () => { throw new Error("x"); }, current: () => { throw new Error("x"); } });
assert.strictEqual(G2.rowHtml(snakey), ""); assert.strictEqual(G2.todayInner([snakey], kit), "");

// ---- its words: Title Case, nothing a store build must not show, no "tick" ----
const code = fs.readFileSync(path.join(__dirname, "../apps/reptile/www/rclimate.js"), "utf8");
for (const s of S.literals(S.strip(code))) assert.ok(!/home assistant|\bowner\b|test build|\btick/i.test(s), `rclimate.js: ${s}`);
assert.ok(!/\btick/i.test(code), "no \"tick\" anywhere in rclimate.js");
for (const w of ["Off Target Now", "Sensor Not Reporting", "Of Readings In The Target Band"]) assert.ok(code.includes(w), w);
console.log("test7100 ok: one display, several sources; old or failed readings never In Range; Off Target Now; chart stats");
