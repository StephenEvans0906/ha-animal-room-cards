// Corkbark Share Animal + Growth, pure parts (apps/reptile/www/rshare.js): age math, what the card shows and hides,
// the layout keeps the photo whole, chart data (shed gaps and average, feedings a month), the gentle "longer than
// usual" note (never with fewer than 4 feedings), and 5 years of data stays fast.
const assert = require("assert");
const path = require("path");
const RS = require(path.join(__dirname, "../apps/reptile/www/rshare.js"));
const M = require(path.join(__dirname, "../apps/reptile/www/rmodel.js"));

// ---- age ----
const A = (f, t) => (RS.age(f, t) || {}).text;
assert.strictEqual(A("2024-09-15", "2026-12-24"), "2 Years 3 Months");
assert.strictEqual(A("2025-12-24", "2026-12-24"), "1 Year");
assert.strictEqual(A("2025-12-25", "2026-12-24"), "11 Months", "a day short of a year");
assert.strictEqual(A("2026-07-31", "2026-12-24"), "4 Months");
assert.strictEqual(A("2026-01-31", "2026-02-28"), "1 Month", "Jan 31 → Feb 28 (the month's last day) is a month");
assert.strictEqual(A("2026-01-31", "2026-02-27"), "3 Weeks");
assert.strictEqual(A("2026-12-20", "2026-12-24"), "4 Days");
assert.strictEqual(A("2026-12-23", "2026-12-24"), "1 Day");
assert.strictEqual(A("2026-12-24", "2026-12-24"), "Today");
assert.strictEqual(A("2024-02-29", "2025-02-28"), "1 Year", "leap day: Feb 28 next year counts");
assert.strictEqual(RS.age("2027-01-01", "2026-12-24"), null, "a future date has no age");
assert.strictEqual(RS.age("not a date", "2026-12-24"), null);

// ---- the card's contents ----
const T = "2026-12-24";
const logs = [];
const add = (type, date, extra = {}) => logs.push({ uid: "u" + logs.length, d: { type, date, ...extra } });
for (let i = 0; i < 120; i++) add("feed", M.addDays("2024-08-01", i * 7));
for (let i = 0; i < 14; i++) add("shed", M.addDays("2025-01-01", i * 30), { quality: i === 3 ? "stuck" : "clean" });
const a = { name: "Noodle", species: "Ball Python", morph: "Piebald", sex: "Female", enclosure: "4×2×2 ft PVC", hatched: "2024-06-10", acquired: "2024-08-01", trackWeight: true, lastW: { g: 1240, date: "2026-12-01" }, logs };
let f = RS.facts(a, { today: T, sci: "Python regius", photo: "data:image/png;base64,AAAA" });
assert.strictEqual(f.name, "Noodle"); assert.strictEqual(f.species, "Ball Python"); assert.strictEqual(f.sci, "Python regius"); assert.strictEqual(f.morph, "Piebald");
assert.deepStrictEqual(f.tiles.map((t) => [t.label, t.value]), [["Age", "2 Years 6 Months"], ["Sex", "♀ Female"], ["Weight", "1,240 g (43.7 oz)"], ["Enclosure", "4×2×2 ft PVC"]]);
assert.deepStrictEqual(f.stats, ["🍽️ Fed 120 Times", "🐍 14 Sheds", "📅 875 Days Together"]);
assert.ok(f.photo.startsWith("data:image"));
// hide weight / age / stats / photo
f = RS.facts(a, { today: T, show: { weight: false, age: false, stats: false, photo: false }, photo: "data:image/png;base64,AAAA" });
assert.deepStrictEqual(f.tiles.map((t) => t.label), ["Sex", "Enclosure"]); assert.deepStrictEqual(f.stats, []); assert.strictEqual(f.photo, "");
// no hatch date: Owned Since (month and year); no weight when weights aren't tracked; no sex when unknown
f = RS.facts({ ...a, hatched: "", sex: "Unknown", trackWeight: false }, { today: T });
assert.deepStrictEqual(f.tiles.map((t) => [t.label, t.value]), [["Owned Since", "August 2024"], ["Enclosure", "4×2×2 ft PVC"]]);
// nothing at all: still a card with a name
f = RS.facts({ name: "", logs: [] }, { today: T });
assert.strictEqual(f.name, "My Animal"); assert.deepStrictEqual(f.tiles, []); assert.deepStrictEqual(f.stats, []);
assert.strictEqual(RS.facts({ name: "X", species: "Python regius", logs: [] }, { today: T, sci: "python regius" }).sci, "", "no repeat when the species is the scientific name");
// one feeding reads "Fed Once"
assert.deepStrictEqual(RS.facts({ name: "X", logs: [{ d: { type: "feed", date: T } }] }, { today: T }).stats, ["🍽️ Fed Once"]);

// ---- the layout: both formats, branding, the photo whole, text escaped, no care verdicts ----
for (const layout of ["square", "story"]) {
  const fx = RS.facts({ ...a, name: "Noodle <b>&</b> \"Co\"" }, { today: T, sci: "Python regius", photo: "data:image/png;base64,AAAA" });
  const b = RS.build(fx, { layout });
  assert.strictEqual(b.w, 1080); assert.strictEqual(b.h, layout === "story" ? 1920 : 1080);
  const svg = RS.svg(b);
  assert.ok(svg.includes("Made With Corkbark") && svg.includes(">Corkbark<") && svg.includes(RS.ICON), layout + ": Corkbark branding");
  assert.ok(/class="whole"[^>]*preserveAspectRatio="xMidYMid meet"/.test(svg), layout + ": the photo is drawn whole (meet), never cropped");
  assert.ok(/class="fill"[^>]*preserveAspectRatio="xMidYMid slice"[^>]*filter=/.test(svg), layout + ": a blurred fill around it");
  assert.ok(svg.includes("Noodle &lt;b&gt;&amp;&lt;/b&gt; &quot;Co&quot;") && !svg.includes("<b>"), layout + ": text is escaped");
  assert.ok(svg.includes('font-style="italic"') && svg.includes("Python regius"), layout + ": scientific name in italics");
  for (const t of ["1,240 g (43.7 oz)", "2 Years 6 Months", "Piebald", "Fed 120 Times"]) assert.ok(svg.includes(t), `${layout}: shows ${t}`);
  assert.ok(!/overdue|underweight|too small|too big|losing|warning|⚠️/i.test(svg), layout + ": no verdicts on the picture");
  // every text stays inside the picture
  b.list.filter((o) => o.op === "text" && o.align === "left").forEach((o) => assert.ok(o.x >= 0 && o.y > 0 && o.y < b.h, "text inside: " + o.t));
}
// a long name shrinks, then is cut with …
const long = RS.build(RS.facts({ name: "Sir Reginald Slitherington The Third Of Coiled Hollow Manor", logs: [] }, { today: T }), { layout: "square" });
const nameOp = long.list.find((o) => o.op === "text" && o.weight === 800);
assert.ok(nameOp.size < 84 && nameOp.t.endsWith("…"), "long name fits");
// no photo: the animal's emoji in its place
assert.ok(RS.svg(RS.build(RS.facts({ name: "Kermit", logs: [] }, { today: T }), { emoji: "🐸" })).includes("🐸"));
// the light theme
assert.ok(RS.svg(RS.build(f, { theme: "sand" })).includes(RS.THEMES.sand.bg));

// ---- growth data ----
const wl = [];
const g1 = RS.growth({ logs: [
  { d: { type: "shed", date: "2026-01-10", quality: "clean" } }, { d: { type: "shed", date: "2026-02-09", quality: "stuck" } },
  { d: { type: "shed", date: "2026-03-21", quality: "clean" } }, { d: { type: "weight", date: "2026-03-01", grams: 300, lengthIn: 30 } },
  { d: { type: "weight", date: "2026-06-01", grams: 360, lengthIn: 33.5 } }, { d: { type: "feed", date: "2026-11-02" } }, { d: { type: "feed", date: "2026-11-20" } }, { d: { type: "feed", date: "2026-12-05" } },
], weights: [{ date: "2026-03-01", g: 300 }, { date: "2026-06-01", g: 360 }], feedMode: "schedule" }, T);
assert.deepStrictEqual(g1.sheds.map((s) => s.gap), [null, 30, 40], "days between sheds");
assert.strictEqual(g1.shedAvg, 35); assert.strictEqual(g1.lastShed, "2026-03-21"); assert.strictEqual(g1.shedCount, 3);
assert.deepStrictEqual(g1.weights, [{ date: "2026-03-01", v: 300 }, { date: "2026-06-01", v: 360 }]);
assert.deepStrictEqual(g1.lengths.map((l) => l.v), [30, 33.5], "length when logged");
assert.strictEqual(g1.months.length, 12); assert.strictEqual(g1.months[11].ym, "2026-12"); assert.strictEqual(g1.months[0].ym, "2026-01");
assert.deepStrictEqual(g1.months.slice(-2).map((m) => m.n), [2, 1], "feedings a month");
assert.strictEqual(g1.longGap, null, "3 feedings: never a note");
// the note: the animal's own rhythm (every 7 days), now 30 days since: shown; 13 days: not; sparse data: never
const weekly = (n, last) => Array.from({ length: n }, (_, i) => ({ d: { type: "feed", date: M.addDays(last, -(n - 1 - i) * 7) } }));
let g = RS.growth({ logs: weekly(8, "2026-11-24"), feedMode: "schedule" }, T);
assert.deepStrictEqual(g.longGap, { since: 30, usual: 7, last: "2026-11-24" });
assert.strictEqual(RS.growth({ logs: weekly(8, "2026-12-11"), feedMode: "schedule" }, T).longGap, null, "13 days on a 7-day rhythm: not well beyond");
assert.strictEqual(RS.growth({ logs: weekly(3, "2026-06-01"), feedMode: "schedule" }, T).longGap, null, "fewer than 4 feedings: no note even after months");
assert.strictEqual(RS.growth({ logs: weekly(8, "2026-11-24"), feedMode: "none" }, T).longGap, null, "feeding not tracked: no note");
assert.strictEqual(RS.growth({ logs: weekly(8, "2026-11-24"), feedMode: "schedule", archived: true }, T).longGap, null, "archived: no note");
// an adult fed every 21 days: 30 days since is not twice the usual
const slow = Array.from({ length: 6 }, (_, i) => ({ d: { type: "feed", date: M.addDays("2026-11-24", -(5 - i) * 21) } }));
assert.strictEqual(RS.growth({ logs: slow, feedMode: "schedule" }, T).longGap, null);
// two feeds the same day count once in the rhythm
assert.strictEqual(RS.growth({ logs: weekly(8, "2026-11-24").concat([{ d: { type: "feed", date: "2026-11-24" } }]), feedMode: "schedule" }, T).longGap.usual, 7);

// ---- charts: SVG, no fixed colors, a point to tap ----
const lc = RS.lineChart(g1.weights, { sel: 1, fmt: (v) => v + " g", marks: ["2026-03-21"], label: "Weight" });
assert.ok(lc.includes('class="gdot sel"') && lc.includes('class="gshed"') && /data-xs='\[0\.15,0\.975\]'/.test(lc));
assert.ok(!/#[0-9a-f]{3,6}\b/i.test(lc + RS.barChart(g1.months) + RS.shedLine(g1.sheds, ["stuck"])), "chart colors come from the theme (CSS), not the SVG");
assert.ok(RS.shedLine(g1.sheds, ["stuck"]).includes('class="gshd bad"'), "a retained shed is marked");
assert.strictEqual(RS.nearest([0.1, 0.5, 0.9], 0.62), 1); assert.strictEqual(RS.nearest([0.1, 0.5, 0.9], 1), 2);

// ---- 5 years of data, fast ----
const big = [];
for (let i = 0; i < 5 * 365; i++) { const d = M.addDays("2022-01-01", i); if (i % 5 === 0) big.push({ d: { type: "feed", date: d } }); if (i % 7 === 0) big.push({ d: { type: "weight", date: d, grams: 100 + i * 0.5 } }); if (i % 35 === 0) big.push({ d: { type: "shed", date: d, quality: "clean" } }); }
const bigA = { logs: big, weights: big.filter((l) => l.d.type === "weight").map((l) => ({ date: l.d.date, g: l.d.grams })), feedMode: "schedule" };
const t0 = Date.now();
for (let k = 0; k < 20; k++) { const gg = RS.growth(bigA, "2026-12-24"); RS.lineChart(gg.weights, { marks: gg.sheds.map((s) => s.date) }); RS.barChart(gg.months); RS.shedLine(gg.sheds); }
const ms = (Date.now() - t0) / 20;
assert.ok(ms < 50, `5 years: ${ms.toFixed(1)} ms a draw`);
const bg = RS.growth(bigA, "2026-12-24"), bsvg = RS.lineChart(bg.weights, {});
assert.ok(bg.weights.length > 250 && (bsvg.match(/<circle/g) || []).length === 0, "a long history draws the line without hundreds of dots");
console.log(`test1340 ok (5 years: ${ms.toFixed(1)} ms a chart set)`);
