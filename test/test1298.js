// Corkbark care guide: "Can Share An Enclosure?" (ReptileGuide.share). Every species gets a kind and a non-empty Title Case
// title and reason; every snake is Best Kept Alone; entries whose own words say "house alone" / "solitary" are alone;
// group and pair answers appear only where the entry's own text (note, temperament, enclosure) says group / colony /
// pair, and always say to keep species separate; no reason names another species in the guide.
const assert = require("assert");
const G = require("../apps/reptile/www/rguide.js");
const D = G.data();
assert.ok(D.length > 100, "guide data loaded");
const KINDS = ["alone", "group", "pairs", "unknown"];
const names = D.map((e) => e.n.toLowerCase());
const counts = {};
for (const e of D) {
  const r = G.share(e), w = e.id;
  assert.ok(KINDS.includes(r.kind), w + " kind " + r.kind);
  assert.ok(typeof r.title === "string" && r.title.split(" ").every((x) => /^[A-Z]/.test(x)), w + " Title Case title " + r.title);
  assert.ok(typeof r.reason === "string" && r.reason.length > 10 && /^[A-Z]/.test(r.reason), w + " reason");
  assert.ok(!/\btick/i.test(r.title + r.reason), w + " no tick wording");
  counts[r.kind] = (counts[r.kind] || 0) + 1;
  const own = `${e.note} ${e.temp} ${e.encl}`;
  if (e.g === "Snake") assert.strictEqual(r.kind, "alone", w + " snakes are kept alone");
  if (/house[sd]? (it )?alone|solitary/i.test(`${e.note} ${e.temp}`)) assert.strictEqual(r.kind, "alone", w + " the data says alone");
  if (r.kind === "group") assert.ok(/group|colony|social|per extra/i.test(own), w + " group only from the data");
  if (r.kind === "pairs") assert.ok(/\bpair\b/i.test(own), w + " pair only from the data");
  if (r.kind === "group" || r.kind === "pairs") assert.ok(/Keep species separate\./.test(r.reason), w + " species kept separate");
  // never claims two named species can share: no other species' name in the reason
  for (const n of names) if (n !== e.n.toLowerCase() && n.length > 8) assert.ok(!r.reason.toLowerCase().includes(n), w + " names " + n);
}
assert.ok(counts.alone > 200 && counts.group >= 5 && counts.pairs >= 3 && counts.unknown >= 1, JSON.stringify(counts));
const by = (id) => { const e = G.byId(id); assert.ok(e, "missing " + id); return G.share(e); };
// spot checks, each straight from the entry's own words
const mg = D.find((e) => /colony/i.test(e.note)); if (mg) assert.strictEqual(G.share(mg).kind, "group", mg.id);
const pf = D.find((e) => /suits a pair\.?$/i.test(e.note) && !/group/i.test(e.note + e.temp + e.encl)); if (pf) { const r = G.share(pf); assert.strictEqual(r.kind, "pairs", pf.id); assert.ok(r.reason.includes("suits a pair"), "quotes the data"); }
const ha = D.find((e) => e.g === "Frog" && /House alone/.test(e.note)); if (ha) { const r = G.share(ha); assert.strictEqual(r.title, "Best Kept Alone"); assert.ok(r.reason.includes("House alone"), "quotes the data"); }
const bp = by("ball-python"); assert.strictEqual(bp.kind, "alone"); assert.ok(/one per enclosure/.test(bp.reason), bp.reason);
// a frog with no grouping words gets the careful line, not a claim
const plain = D.find((e) => e.g === "Frog" && !/group|colony|social|pair|alone|solitary|territori|cannibal|bully|fight|squabble|per extra|one male/i.test(`${e.note} ${e.temp} ${e.encl}`));
if (plain) { const r = G.share(plain); assert.strictEqual(r.kind, "unknown", plain.id); assert.ok(/no note on keeping more than one/.test(r.reason)); }
assert.strictEqual(G.share(null).kind, "unknown");
console.log("test1298 ok", JSON.stringify(counts));
