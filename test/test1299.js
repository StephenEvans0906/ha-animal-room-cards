// Corkbark care guide: Compare 2 Species (ReptileGuide.compare / overlap). The 13 rows in order, values as the card
// shows them, a differs flag per row, and for ranges the overlap or "No Overlap" (Adult Size only when measured the
// same way).
const assert = require("assert");
const G = require("../apps/reptile/www/rguide.js");
const D = G.data();
const LABELS = ["Group", "Day Temp", "Night Temp", "Basking", "Humidity", "Adult Size", "Enclosure Minimum", "Diet", "Feeding (Adult)", "Temperament", "Level", "Lifespan", "UVB"];
assert.strictEqual(G.overlap([70, 80], [75, 90], " °F"), "Overlap 75–80 °F");
assert.strictEqual(G.overlap([70, 80], [80, 90], " °F"), "Overlap 80 °F");
assert.strictEqual(G.overlap([70, 74], [75, 90], " °F"), "No Overlap");
assert.strictEqual(G.overlap(null, [75, 90], " °F"), "");
const a = G.byId("ball-python"), b = G.byId("corn-snake"); assert.ok(a && b);
const rows = G.compare(a, b);
assert.deepStrictEqual(rows.map((r) => r.label), LABELS);
const row = (rs, l) => rs.find((r) => r.label === l);
// (with the species page's own "About" marks on values not confirmed in two sources, test1264)
const pageOf = (e) => Object.fromEntries(G.card(e));
assert.strictEqual(row(rows, "Day Temp").a, pageOf(a)["Day Temp"]);
assert.strictEqual(row(rows, "Day Temp").b, pageOf(b)["Day Temp"]);
assert.ok(row(rows, "Day Temp").a.endsWith(G.rng(a.day, " °F")));
assert.strictEqual(row(rows, "Day Temp").overlap, G.overlap(a.day, b.day, " °F"));
assert.strictEqual(row(rows, "Group").differs, a.hab !== b.hab, "both snakes: only the habitat can differ"); assert.ok(row(rows, "Group").a.startsWith("Snake"));
assert.strictEqual(row(rows, "Temperament").differs, a.temp !== b.temp);
// itself: nothing differs, every range overlaps fully
const self = G.compare(a, a);
assert.ok(self.every((r) => !r.differs), "same species: no differences");
assert.strictEqual(row(self, "Day Temp").overlap, `Overlap ${G.rng(a.day, " °F")}`);
// across the whole guide: rows are always 13 with strings, overlap is "", "No Overlap" or "Overlap …", and matches the math
let noOv = 0, diffs = 0;
for (let i = 0; i < D.length; i += 7) {
  const x = D[i], y = D[(i * 13 + 5) % D.length], rs = G.compare(x, y);
  assert.strictEqual(rs.length, 13);
  for (const r of rs) {
    assert.ok(typeof r.a === "string" && r.a && typeof r.b === "string" && r.b, x.id + " " + r.label);
    const bare = (v) => v.replace(/^About | \(Approximate\)$/g, ""); // (differs: the values, not their "About" marks)
    assert.strictEqual(r.differs, bare(r.a) !== bare(r.b));
    assert.ok(r.overlap === "" || r.overlap === "No Overlap" || /^Overlap \d/.test(r.overlap), r.overlap);
    if (r.overlap === "No Overlap") noOv++;
    if (r.differs) diffs++;
  }
  const dt = row(rs, "Day Temp"), lo = Math.max(x.day[0], y.day[0]), hi = Math.min(x.day[1], y.day[1]);
  assert.strictEqual(dt.overlap === "No Overlap", lo > hi, x.id + " vs " + y.id);
  const sz = row(rs, "Adult Size"); if (x.lenU !== y.lenU) assert.strictEqual(sz.overlap, "", "sizes measured differently aren't overlapped");
  if (!x.bask || !y.bask) assert.strictEqual(row(rs, "Basking").overlap, "");
}
assert.ok(noOv > 0 && diffs > 0, "some rows differ and some ranges don't overlap");
// a cold newt vs a desert lizard: day temps don't overlap
const cold = D.slice().sort((p, q) => p.day[1] - q.day[1])[0], hot = D.slice().sort((p, q) => q.day[0] - p.day[0])[0];
assert.strictEqual(row(G.compare(cold, hot), "Day Temp").overlap, "No Overlap");
assert.deepStrictEqual(G.compare(a, null), []);
console.log("test1299 ok");
