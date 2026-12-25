// Vet Sheet, a full animal (test1444; apps/reptile/www/rvet.js on Siphon's cards/journal.js writer): every part is
// there (name, species / morph, sex, hatch date and age, owned since, current weight and the weight table of the period,
// feeding counts, refusals and prey sizes, sheds and problem sheds, the last poop / urate, enclosure targets, the last
// reading, UVB with its age and Replace By, brumation, medications and doses, vet visits, notes, the photo whole and a
// blank Questions For The Vet box, small Corkbark branding on every page); 6 vs 12 months; no verdict words; a valid PDF
// (startxref points at the table, every object offset is right, Creator Corkbark); user text escaped.
const assert = require("assert");
const fs = require("fs"), path = require("path");
global.window = {};
new Function("window", fs.readFileSync(path.join(__dirname, "../cards/journal.js"), "utf8"))(global.window);
const V = require("../apps/reptile/www/rvet.js");
const M = require("../apps/reptile/www/rmodel.js");
const J = global.window.ARC.journal;
const photo = "data:image/jpeg;base64," + fs.readFileSync(path.join(__dirname, "../store/photos/5-axolotl-ledges.jpg")).toString("base64");
let n = 0;
const it = (o, s) => ({ uid: "u" + ++n, summary: s || "x", description: JSON.stringify(o) });
const L = (o, h = 12) => it({ animalId: "noodle", sortKey: Date.parse(`${o.date}T${String(h).padStart(2, "0")}:00:00Z`), ...o });
const today = "2026-12-24";
const log = [
  L({ type: "weight", grams: 300, date: "2025-11-01" }), // before the 12 months: the first row's change
  ...["2026-01-15", "2026-03-15", "2026-05-15", "2026-07-15", "2026-09-15", "2026-11-15"].map((d, i) => L({ type: "weight", grams: 320 + i * 25, date: d })),
  ...["2026-06-01", "2026-06-15", "2026-07-01", "2026-07-15", "2026-08-01", "2026-09-01"].map((d) => L({ type: "feed", prey: "Small Rat", preyG: 45, date: d })),
  L({ type: "refuse", prey: "Small Rat", preyG: 45, date: "2026-10-01" }), L({ type: "refuse", prey: "Small Rat", preyG: 45, date: "2026-10-05" }),
  L({ type: "feed", prey: "Medium Rat", preyG: 90, date: "2026-10-10" }),
  L({ type: "shed", quality: "clean", date: "2026-04-01" }), L({ type: "shed", quality: "stuck", date: "2026-06-10" }), L({ type: "shed", quality: "eyecaps", date: "2026-08-20" }),
  L({ type: "waste", note: "Urate a bit yellow", date: "2026-12-18" }),
  L({ type: "reading", tempF: 88, rh: 60, date: "2026-12-20" }),
  L({ type: "med", what: "Baytril", doseMl: 0.2, days: 10, date: "2026-09-02" }), L({ type: "dose", what: "Baytril", date: "2026-09-03" }), L({ type: "dose", what: "Baytril", date: "2026-09-04" }),
  L({ type: "vet", what: "Checkup with Dr. Lee <b>", date: "2026-09-01" }),
  L({ type: "note", note: "Ate after the move (switched racks)", date: "2026-10-11" }),
  L({ type: "bulb", bulb: "b1", what: "Arcadia T5 HO 12% UVB", date: "2026-06-24" }),
  L({ type: "brum", phase: "start", date: "2026-12-01" }),
];
const animal = it({ id: "noodle", species: "Ball Python", morph: "Pastel Clown", hets: "Het Pied", sex: "Female", stage: "adult", feedDays: 14, hatched: "2023-07-04", acquired: "2024-01-20", source: "Bob's Balls (Expo)", enclosure: "PVC 4x2x2", notes: "Shy (hides when handled) & \\ (back)slash", tgt: { tDay: [78, 82], bask: [88, 92], rhDay: [55, 65] }, bulbs: [{ id: "b1", kind: "uvb", type: "t5", brand: "Arcadia", strength: "12%", installed: "2026-01-01" }, { id: "h1", kind: "heat", name: "Basking Bulb", installed: "2026-11-01" }] }, "Noodle (Big Girl)");
const m = M.build({ animals: [animal], log, freezer: [] }, { today });
const a = m.animals[0];
const ctx = { today, months: 12, photos: [photo], appName: "Corkbark" };
const F = V.facts(a, ctx), doc = V.build(F);
const texts = (d) => d.pages.flatMap((p) => p.ops.filter((o) => o.t === "text").map((o) => J.unwin(o.s)));
const all = texts(doc).join(" | ");
const has = (re, what) => assert.ok(re.test(all), `${what}: ${re} in\n${all}`);
has(/VET SHEET/, "title"); has(/Noodle \(Big Girl\)/, "name"); has(/Ball Python · Pastel Clown/, "species and morph");
has(/Sex \| Female/, "sex"); has(/Hets \| Het Pied/, "hets"); has(/Life Stage \| Adult/, "stage");
has(/Hatch Date \| Jul 4, 2023 \(Age 3 Years 5 Months\)/, "hatch date and age");
has(/Owned Since \| Jan 20, 2024 \(2 Years 11 Months\)/, "owned since");
has(/Breeder \/ Source \| Bob's Balls \(Expo\)/, "source");
has(/Current Weight \| 445 g \(15\.7 oz\), Nov 15, 2026/, "current weight");
has(/Now \| Brumating Since Dec 1, 2026/, "brumating");
// the weight table: the 12 months only, each change from the weighing before (the first from Nov 1, 2025)
has(/Weight \(g\)/, "weight table"); has(/Jan 15, 2026 \| 320 g \| 11\.3 oz \| \+20 g/, "first row with its change"); has(/Nov 15, 2026 \| 445 g \| 15\.7 oz \| \+25 g/, "last row");
assert.ok(!/Nov 1, 2025 \| 300 g/.test(all), "an older weight isn't a row");
has(/\+125 g \(\+4\.41 oz\) From Jan 15, 2026 To Nov 15, 2026/, "weight change over the period");
// feeding: counts, refusals and the run, prey sizes
has(/Feeds Logged \| 7/, "feeds"); has(/Refusals \| 2 \(Longest Run: 2 In A Row, To Oct 5, 2026\)/, "refusals");
has(/Last Fed \| Oct 10, 2026/, "last fed"); has(/Small Rat \| 45 g \(1\.59 oz\) \| 6 \| 2 \| Oct 5, 2026/, "prey row"); has(/Medium Rat \| 90 g \(3\.17 oz\) \| 1 \| 0 \| Oct 10, 2026/, "second prey size");
// sheds and problem sheds
has(/Last Shed \| Aug 20, 2026/, "last shed"); has(/Problem Sheds \| 2 Of 3 In The Last 12 Months/, "problem sheds"); has(/Aug 20, 2026 \| Eye Caps Retained \| 71 Days/, "shed row");
// waste, enclosure, bulbs
has(/Last Poop \/ Urate \| Dec 18, 2026 · Urate a bit yellow/, "waste"); has(/Enclosure \| PVC 4x2x2/, "enclosure");
has(/Day Temp \| 78–82°F/, "temps"); has(/Day Humidity \| 55–65%/, "humidity"); has(/Last Reading \| 88°F · 60% Humidity, Dec 20, 2026/, "reading");
has(/UVB Bulb \| Arcadia T5 HO 12% UVB · In Since Jun 24, 2026 \(6 Months Old\) · Replace By Jun 24,( \|)? 2027/, "UVB with its age (from Bulb Changed)");
has(/Heat Bulb \| Basking Bulb · Last Changed Nov 1, 2026 \(1 Month Ago\)/, "heat bulb");
has(/Brumation \| Since Dec 1, 2026 \(Day 24\)/, "brumation");
// health: medication, doses, vet visits; notes
has(/Sep 2, 2026 \| Baytril \| 0\.2 mL \| 10 Days \| 3/, "medication with doses"); has(/Sep 1, 2026 \| Checkup with Dr\. Lee <b>/, "vet visit");
has(/Shy \(hides when handled\) & \\ \(back\)slash/, "the animal's notes"); has(/Oct 11, 2026: Ate after the move/, "a note entry");
has(/Questions For The Vet/, "questions box"); has(/Made With \| Corkbark/, "branding"); has(/Page 1 Of \d/, "page numbers");
doc.pages.forEach((p, i) => assert.ok(p.ops.some((o) => o.t === "text" && J.unwin(o.s) === "Corkbark" && o.size < 8), `small Corkbark on page ${i + 1}`));
// the box is blank: ruled lines, no text inside it
const qp = doc.pages.find((p) => p.ops.some((o) => o.t === "text" && J.unwin(o.s) === "Questions For The Vet"));
const qy = qp.ops.find((o) => o.t === "text" && J.unwin(o.s) === "Questions For The Vet").y;
const box = qp.ops.find((o) => o.t === "rect" && o.y > qy && o.h > 100);
assert.ok(box && qp.ops.filter((o) => o.t === "line" && o.y1 > box.y && o.y1 < box.y + box.h).length >= 6, "ruled lines");
assert.ok(!qp.ops.some((o) => o.t === "text" && o.y > box.y && o.y < box.y + box.h), "nothing written in the box");
// the photo: whole (source = the whole image), at its own shape
const im = Object.values(doc.images)[0], op = doc.pages[0].ops.find((o) => o.t === "img");
assert.ok(im && op && op.sx === 0 && op.sy === 0 && op.sw === im.w && op.sh === im.h, "never cropped");
assert.ok(Math.abs(op.w / op.h - im.w / im.h) < 0.01, "drawn at its own shape");
// everything inside the page margins
doc.pages.forEach((p) => p.ops.forEach((o) => { if (o.t === "text" && o.align === "left") assert.ok(o.x >= 54 - 0.01 && o.x + J.width(o.s, o.size, o.bold) <= 558 + 0.5, `inside: ${J.unwin(o.s)}`); if (o.y != null) assert.ok(o.y <= 772, "above the bottom"); }));
// no verdicts or advice
assert.ok(!/\b(healthy|unhealthy|underweight|overweight|normal|abnormal|good|bad|concern|worry|danger|sick|ill|diagnos|should|too thin|too fat|obese)\b/i.test(all.replace(/Urate a bit yellow|Checkup with Dr\. Lee/g, "")), "facts only");
// 6 months: shorter tables
const F6 = V.facts(a, { ...ctx, months: 6 }), all6 = texts(V.build(F6)).join(" | ");
assert.ok(/Last 6 Months \(Since Jun 24, 2026\)/.test(all6) && !/Mar 15, 2026 \| 345 g/.test(all6) && /Jul 15, 2026 \| 395 g/.test(all6));
assert.ok(/Problem Sheds \| 1 Of 1 In The Last 6 Months/.test(all6) && !/Baytril/.test(all6.replace(/x/, "")) === false);
// the PDF: header, Creator, startxref at the table, every object's offset right, the title in UTF-16
const v = V.make(a, ctx), bin = v.bin;
assert.ok(bin.startsWith("%PDF-1.4") && bin.endsWith("%%EOF\n"));
assert.ok(/\/Creator \(Corkbark\) \/Producer \(Corkbark Vet Sheet\)/.test(bin) && !/Siphon/.test(bin.slice(bin.lastIndexOf("/Title"))), "Corkbark's own Creator");
const sx = +/startxref\n(\d+)\n%%EOF\n$/.exec(bin)[1];
assert.strictEqual(bin.slice(sx, sx + 4), "xref", "startxref points at the table");
const offs = bin.slice(sx).split("\n").slice(3).filter((l) => / 00000 n $/.test(l)).map((l) => +l.slice(0, 10));
offs.forEach((o, i) => assert.ok(bin.slice(o).startsWith(`${i + 1} 0 obj`), `object ${i + 1} at its offset`));
assert.strictEqual(v.name, "corkbark-vet-sheet-noodle-big-girl-2026-12-24.pdf");
assert.strictEqual(v.pages, doc.pages.length); assert.ok(v.pages >= 2 && v.pages <= 4, `${v.pages} pages`);
assert.strictEqual(Buffer.from(v.base64, "base64").toString("latin1"), bin);
// user text is escaped in the PDF string and in the SVG
assert.ok(bin.includes("\\(hides when handled\\)") && bin.includes("& \\\\ \\(back\\)slash"), "PDF string escaping");
const svg = V.svg(doc, doc.pages.length - 1, {}) + V.svg(doc, Math.max(0, doc.pages.length - 2), {});
assert.ok(!/<b>/.test(svg) && /Dr\. Lee &lt;b&gt;/.test(svg), "SVG text escaped");
fs.mkdirSync(path.join(__dirname, "../docs/design/corkbark-uvb-vet"), { recursive: true });
if (process.env.VET_SAMPLE) fs.writeFileSync(path.join(__dirname, "../docs/design/corkbark-uvb-vet/vet-sheet-sample.pdf"), Buffer.from(v.base64, "base64"));
console.log(`test1444 ok: a full Vet Sheet (${v.pages} pages, ${Math.round(bin.length / 1024)} KB), facts only, a valid PDF`);
