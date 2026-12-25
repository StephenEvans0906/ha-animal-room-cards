// New Arrival Checklists in Siphon (test1360): ARC.ARRIVAL.steps() is pure and builds 5-8 concrete steps from the row's
// species guide entry: Match Temp from the entry's t, Check pH (or Salinity for saltwater) from ph / sg, Keep N+ Together
// from school, the food from diet; a value in the entry's unc list says "About"; shrimp and snails are drip acclimated;
// Quarantine 2–4 Weeks only when a quarantine tank exists; Feed and First Water Test carry due days from the arrival date.
// No guide link: the basic steps, with no numbers. Labels Title Case, notes sentence case, never "tick".
const assert = require("assert");
const path = require("path");
global.window = global;
require(path.join(__dirname, "../app/www/species-data.js"));
require(path.join(__dirname, "../app/www/species.js"));
require(path.join(__dirname, "../app/www/arrival.js"));
const A = window.ARC.ARRIVAL, S = window.SpeciesData;
const labels = (st) => st.map((x) => x.label);
const SMALL = /\s(The|To|Is|And|Or|Of|A|An|In|On|For|With|Are|Before|They|Them)\s/;
const words = (st) => {
  assert.ok(st.length >= 5 && st.length <= 8, `5-8 steps: ${st.length}`);
  assert.strictEqual(new Set(st.map((x) => x.id)).size, st.length, "ids are unique");
  for (const x of st) {
    assert.ok(/^[A-Z0-9]/.test(x.label) && !/\s[a-z]{3,}/.test(x.label.replace(/\bpH\b/g, "PH")), `Title Case label: ${x.label}`);
    assert.ok(/^[A-Z]/.test(x.note) && !SMALL.test(x.note) && /[.]$/.test(x.note), `sentence-case note: ${x.note}`);
    assert.ok(!/tick/i.test(x.label + x.note), "never tick");
    assert.ok(!/°C|liter|litre|\bcm\b/i.test(x.label + x.note), "US units");
  }
};

// a linked neon tetra (unc: kh only) arriving Dec 25, with a quarantine tank elsewhere
const neon = S.byId("neon-tetra");
const st = A.steps({ sp: neon, group: "Fish", name: "Neon Tetras", count: 4, date: "2026-12-25", quar: { has: true, here: false, name: "QT 10" } });
words(st);
assert.deepStrictEqual(labels(st), ["Float Bag Or Drip Acclimate", `Match Temp ${neon.t[0]}–${neon.t[1]} °F`, `Check pH ${neon.ph[0]}–${neon.ph[1]}`, `Keep ${neon.school}+ Together`, "Quarantine 2–4 Weeks", "Lights Off First Day", "Feed Lightly From Day 2", "First Water Test In 3 Days"]);
assert.strictEqual(labels(st)[1], "Match Temp 70–79 °F", "numbers straight from the guide entry");
assert.ok(/You added 4; they feel safer/.test(st[3].note), "a group smaller than the guide's school is said: " + st[3].note);
assert.ok(/QT 10/.test(st[4].note), "the quarantine tank named");
assert.ok(/flakes or pellets/.test(st[6].note), "Omnivore food: " + st[6].note);
const due = Object.fromEntries(st.map((x) => [x.id, x.due]));
assert.strictEqual(due.test, "Day 3 · Dec 28", "First Water Test: Day 3 from the arrival date");
assert.strictEqual(due.feed, "Day 2 · Dec 27");
assert.strictEqual(due.accl, "", "arrival-day steps have no due line");
assert.strictEqual(st.find((x) => x.id === "feed").log, "feed", "Feed logs a Feed entry");
assert.strictEqual(st.find((x) => x.id === "test").log, "test", "the water test opens the test form");
// a due day across the month end
assert.strictEqual(A.steps({ sp: neon, date: "2026-12-30" }).find((x) => x.id === "test").due, "Day 3 · Jan 2");

// no quarantine tank: no Quarantine step; in the quarantine tank itself: said so
assert.ok(!labels(A.steps({ sp: neon, date: "2026-12-25", quar: { has: false } })).some((l) => /Quarantine/.test(l)), "no QT, no quarantine step");
assert.ok(/This is a quarantine tank/.test(A.steps({ sp: neon, date: "2026-12-25", quar: { has: true, here: true, name: "QT" } }).find((x) => x.id === "quar").note));

// approximate values (the entry's unc): "About"
const ner = S.byId("nerite-snail");
assert.ok(ner.unc.includes("t") && !ner.unc.includes("ph"), "fixture: nerite temp is uncertain, pH is not");
const ns = A.steps({ sp: ner, group: "Invert", name: "Nerite Snails", date: "2026-12-25" });
words(ns);
assert.strictEqual(ns[0].label, "Drip Acclimate", "snails: drip");
assert.strictEqual(ns[1].label, `Match Temp About ${ner.t[0]}–${ner.t[1]} °F`);
assert.strictEqual(ns[2].label, `Check pH ${ner.ph[0]}–${ner.ph[1]}`, "a certain value has no About");
assert.ok(/GH about 6–15 helps them molt/.test(ns[2].note), "GH for invertebrates, About from unc: " + ns[2].note);
assert.ok(!ns.some((x) => x.id === "group"), "fine alone: no group step");
assert.ok(/algae wafer/.test(ns.find((x) => x.id === "feed").note));

// shrimp: drip, GH
const sh = A.steps({ sp: S.byId("neocaridina-shrimp"), date: "2026-12-25", count: 20 });
words(sh);
assert.strictEqual(sh[0].label, "Drip Acclimate");
assert.ok(/shrimp don't like sudden changes/.test(sh[0].note));
assert.ok(/^GH 6–12 helps them molt\.$/.test(sh[2].note), sh[2].note);
assert.strictEqual(sh.find((x) => x.id === "group").note, "They feel safer in a group.", "20 is a full group");

// saltwater: salinity (About from unc), 3 decimals
const cl = S.byId("ocellaris-clownfish");
const cs = A.steps({ sp: cl, date: "2026-12-25" });
words(cs);
assert.strictEqual(cs[2].label, `Check Salinity About ${cl.sg[0].toFixed(3)}–${cl.sg[1].toFixed(3)}`);
assert.strictEqual(cs[1].label, `Match Temp About ${cl.t[0]}–${cl.t[1]} °F`);

// no guide link: the basic steps, no numbers
const g = A.steps({ sp: null, group: "Fish", name: "Mystery Fish", date: "2026-12-25" });
words(g);
assert.deepStrictEqual(labels(g), ["Float Bag Or Drip Acclimate", "Match The Tank's Temp", "Lights Off First Day", "Feed Lightly From Day 2", "First Water Test In 3 Days"]);
assert.ok(g.every((x) => !/\d+[-–]\d+|°F|\d+\+/.test(x.label + x.note)), "no numbers without a guide entry");
const gs = A.steps({ sp: null, group: "Fish", name: "Blue Velvet Shrimp", date: "2026-12-25", quar: { has: true, name: "QT" } });
words(gs);
assert.strictEqual(gs[0].label, "Drip Acclimate", "a shrimp row by its name");
assert.strictEqual(gs.length, 6);
assert.strictEqual(A.steps({ sp: null, group: "Invert", date: "2026-12-25" })[0].label, "Drip Acclimate", "an invertebrate tank's row");

// every guide entry: 5-8 steps, sound words, numbers only from that entry, pure (same input, same output)
for (const s of window.SPECIES_DATA) {
  const x = A.steps({ sp: s, date: "2026-12-25", count: 1, quar: { has: true, name: "QT" } });
  words(x);
  assert.deepStrictEqual(x, A.steps({ sp: s, date: "2026-12-25", count: 1, quar: { has: true, name: "QT" } }));
  const temp = x.find((y) => y.id === "temp");
  if (Array.isArray(s.t)) assert.ok(temp.label.endsWith(`${s.t[0]}–${s.t[1]} °F`) && /About/.test(temp.label) === (s.unc || []).includes("t"), `${s.id}: ${temp.label}`);
}
// ranges as in the other two apps: an en dash, a space before °F, never a hyphen between numbers
for (const s of window.SPECIES_DATA.slice(0, 40)) for (const x of A.steps({ sp: s, date: "2026-12-25", quar: { has: true } })) assert.ok(!/\d-\d/.test(x.label + x.note) && !/\d°F/.test(x.label), `en dash ranges: ${x.label} / ${x.note}`);
console.log("test1360 ok");
