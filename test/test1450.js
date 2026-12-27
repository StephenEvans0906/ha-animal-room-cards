// Pet Sitter Sheet core (app/www/sitter.js, window.SitterSheet) in Node: the schedule math across trip dates (every N days
// from the owner's next due date, a due date before the trip, after it, fast days, a weekly Feeding Day, fixed weekdays,
// across a month and a year), items with no feeding (snakes, "don't feed"), full and sparse items (the kind's own
// don'ts / call-me-if, guide data labeled, never over the owner's schedule), the day-by-day checklist, Copy As Text, the
// PDF (US Letter, every page numbered, a valid cross-reference table, the app's name as its creator, photos whole: drawn
// at their own shape inside their box), saved settings cleaned (old / damaged values) and the trip date checks.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
global.window = {};
new Function("window", fs.readFileSync(path.join(__dirname, "..", "cards/journal.js"), "utf8"))(global.window);
const S = require("../app/www/sitter.js");
const J = global.window.ARC.journal;
const photo = (f) => "data:image/jpeg;base64," + fs.readFileSync(path.join(__dirname, "..", "store", "photos", f)).toString("base64");
const texts = (doc) => doc.pages.flatMap((p) => p.ops.filter((o) => o.t === "text").map((o) => J.unwin(o.s)));

// 1. days and trip checks
{
  // Back is the first day home (test2550): the days with the sitter are Leave up to the day before Back
  assert.deepStrictEqual(S.days("2026-12-30", "2027-01-02"), ["2026-12-30", "2026-12-31", "2027-01-01"], "across the new year");
  assert.deepStrictEqual(S.days("2026-12-30", "2026-12-30"), ["2026-12-30"], "a one-day trip: Leave = Back");
  assert.deepStrictEqual(S.days("2027-01-02", "2026-12-30"), [], "return before leave");
  assert.deepStrictEqual(S.days("2026-02-30", "2026-03-02"), [], "not a real date");
  assert.strictEqual(S.days("2026-01-01", "2026-12-31").length, S.MAX_DAYS, "capped");
  assert.strictEqual(S.trip("2026-12-27", "2027-01-03", "2026-12-25").n, 7);
  assert.strictEqual(S.trip("", "2027-01-03").error, "⚠️ Pick Both Dates");
  assert.strictEqual(S.trip("2027-01-03", "2026-12-27").error, "⚠️ The Return Date Is Before The Leave Date");
  assert.strictEqual(S.trip("2026-01-01", "2026-12-31").error, "⚠️ Pick A Trip Of 60 Days Or Less");
  assert.strictEqual(S.trip("2026-12-01", "2026-12-05", "2026-12-25").error, "⚠️ That Trip Is Already Over: Pick Dates Ahead");
}

// 2. schedule math
{
  const F = "2026-12-27", T = "2027-01-04"; // Sun to Sun, 8 days (back Mon)
  assert.deepStrictEqual(S.dates({ every: 1 }, F, T).length, 8, "every day");
  assert.deepStrictEqual(S.dates({ every: 2, next: "2026-12-28" }, F, T), ["2026-12-28", "2026-12-30", "2027-01-01", "2027-01-03"], "from the next due date");
  assert.deepStrictEqual(S.dates({ every: 3, next: "2026-12-20" }, F, T), ["2026-12-27", "2026-12-30", "2027-01-02"], "overdue: the first day, then every 3");
  assert.deepStrictEqual(S.dates({ every: 14, next: "2027-01-10" }, F, T), [], "next meal after the trip");
  assert.deepStrictEqual(S.dates({ every: 7, next: "2026-12-29" }, F, T), ["2026-12-29"], "weekly, once in the trip");
  assert.deepStrictEqual(S.dates({ every: 7, next: "2026-12-29", snap: 6 }, F, T), ["2027-01-02"], "a Feeding Day moves it to Saturday");
  assert.deepStrictEqual(S.dates({ every: 1, skip: [0] }, F, T), ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"], "Sunday fast days: no Sundays (a skipped day moves on, never twice)");
  assert.deepStrictEqual(S.dates({ every: 2, next: "2026-12-27", skip: [0] }, F, T), ["2026-12-28", "2026-12-30", "2027-01-01"], "a fast day pushes the feed a day; the rest follow from it");
  assert.deepStrictEqual(S.dates({ weekdays: [3, 6] }, F, T), ["2026-12-30", "2027-01-02"], "fixed weekdays");
  assert.deepStrictEqual(S.dates({ none: true, every: 1 }, F, T), [], "none");
  assert.deepStrictEqual(S.dates({}, F, T), [], "no schedule");
  assert.deepStrictEqual(S.dates({ every: 1, skip: [0, 1, 2, 3, 4, 5, 6] }, F, T), [], "every day a fast day");
  assert.deepStrictEqual(S.dates({ every: 5, next: "2027-01-31" }, "2027-01-30", "2027-02-03"), ["2027-01-31"], "across a month");
  assert.strictEqual(S.often({ every: 1 }), "Every Day");
  assert.strictEqual(S.often({ every: 2 }), "Every 2 Days");
  assert.strictEqual(S.often({ every: 7 }), "Once A Week");
  assert.strictEqual(S.often({ every: 14 }), "Every 2 Weeks");
  assert.strictEqual(S.often({ weekdays: [6] }), "Saturdays");
  assert.strictEqual(S.often({ weekdays: [1, 4] }), "Mondays And Thursdays");
  assert.strictEqual(S.often({ every: 1, skip: [0] }), "Every Day Except Sundays");
  assert.strictEqual(S.clock("08:05"), "8:05 AM"); assert.strictEqual(S.clock("20:30"), "8:30 PM"); assert.strictEqual(S.clock("00:00"), "12:00 AM"); assert.strictEqual(S.clock("25:00"), "");
}

// 3. the sheet: a full item, a snake with no meal in the trip, a sparse item, an owner's "don't feed", guide data labeled
const full = {
  id: "t1", name: "Planted 29", sub: "Ember Tetras, Pygmy Corydoras", kind: "fish", photo: photo("1-betta-planted.jpg"),
  feed: { food: "Micro Pellets", amount: "A Pinch", every: 1, skip: [0] }, lights: { on: "09:00", off: "21:00" }, temp: [76, 80],
  tasks: [{ key: "topoff", label: "Top Off", every: 3, next: "2026-12-28", how: "Fill to the line with the jug by the tank." }],
  donts: ["Don't Unplug The CO2"], guide: ["Ember tetras eat small foods."],
};
const snake = { id: "a1", name: "Noodle", sub: "Ball Python", kind: "snake", feed: { food: "Frozen Mouse", amount: "1 Small Mouse", every: 14, next: "2027-01-10" }, temp: [78, 88] };
const sparse = { id: "b1", name: "Bin 3", kind: "isopod" };
const nofeed = { id: "a2", name: "Fasting Boa", kind: "snake", feed: { none: true } };
const guided = { id: "a3", name: "Gex", sub: "Leopard Gecko", kind: "lizard", feed: { food: "Crickets", amount: "4 Crickets", every: 2, src: "guide" } };
const settings = { owner: { name: "Sam", phone: "555-0101" }, vet: { name: "Desert Vet", phone: "555-0199" }, notes: "Food is in the hall closet.\n\nDoor code 1234.", itemNotes: { t1: "The light is on a timer." } };
const sh = S.build({ app: "Siphon", word: "Tanks", vetLabel: "Fish Store Or Vet", from: "2026-12-27", to: "2027-01-04", items: [full, snake, sparse, nofeed, guided], settings });
{
  assert.strictEqual(sh.n, 8);
  assert.strictEqual(sh.range, "December 27, 2026 – January 3, 2027");
  const [a, b, c, d, e] = sh.items;
  assert.strictEqual(a.feed.title, "A Pinch Every Day Except Sundays", "a trip over a week names dates");
  assert.strictEqual(a.feed.dates.length, 6, "no Sunday feeds");
  assert.ok(a.checks.includes("Lights On At 9:00 AM, Off At 9:00 PM") && a.checks.includes("Temperature 76–80°F"), "lights and temperature in °F");
  assert.ok(a.donts[0] === "Don't Unplug The CO2" && a.donts.includes("Don't Overfeed: Fish Can Go A Week Without Food") && a.donts.includes("Don't Clean The Filter"), "the owner's don'ts first, then the kind's");
  assert.deepStrictEqual(a.tasks[0].dates, ["2026-12-28", "2026-12-31", "2027-01-03"], "top off every 3 days");
  assert.strictEqual(a.notes, "The light is on a timer.");
  assert.ok(b.feed.none && b.feed.title === "No Feeding Needed" && /Jan 10, after the trip/.test(b.feed.why), "the snake's next meal is after the trip");
  assert.ok(b.donts.includes("Don't Handle"), "snakes: don't handle");
  assert.ok(c.feed.none && c.feed.unknown && c.feed.title === "Feeding Not Set Up", "sparse: says so, never guesses a day");
  assert.ok(c.donts.length && c.callIf.length && c.checks.length, "sparse: the kind's own lists");
  assert.ok(d.feed.none && d.feed.title === "No Feeding Needed" && d.feed.why === "Please don't feed while I'm away.");
  assert.ok(e.feed.guide && e.feed.dates.length === 4 && e.feed.dates[0] === "2026-12-27", "a guide schedule starts the first day and is labeled");
  // the checklist: one block per day, a feed row only on feed days
  assert.strictEqual(sh.days.length, 8);
  assert.ok(!sh.days[0].rows.some((r) => r.text === "Feed Planted 29: A Pinch"), "Sunday: no feed for the tank");
  assert.ok(sh.days[1].rows.some((r) => r.text === "Feed Planted 29: A Pinch"));
  assert.ok(!sh.days.some((d) => d.rows.some((r) => r.kind === "feed" && r.item === "Noodle")), "never a feed row for the snake");
  assert.strictEqual(sh.contacts.map((x) => x.label).join("|"), "Me|Fish Store Or Vet", "an empty backup contact is left out; the app's own label");
}

// 4. Copy As Text
{
  const t = S.text(sh);
  assert.ok(t.startsWith("Pet Sitter Sheet: December 27, 2026 – January 3, 2027 (8 Days, Back January 4, 2027)"), t.split("\n")[0]);
  assert.ok(t.includes("Me: Sam, 555-0101") && t.includes("Fish Store Or Vet: Desert Vet, 555-0199"));
  assert.ok(t.includes("== Noodle (Ball Python) ==") && t.includes("Feeding: No Feeding Needed. The next meal is due Sun, Jan 10, after the trip."));
  assert.ok(t.includes("Feed: 4 Crickets Every 2 Days (Care Guide)"));
  assert.ok(t.includes("☐ Feed Planted 29: A Pinch") && t.includes("Door code 1234."));
  assert.ok(t.trim().endsWith("Made with Siphon."));
  assert.ok(!/undefined|null|NaN|\[object/.test(t), "no stray values");
}

// 5. the PDF
{
  const p = S.pdf(sh), doc = p.doc;
  assert.ok(p.bin.startsWith("%PDF-1.4") && p.bin.trim().endsWith("%%EOF"));
  assert.strictEqual(p.name, "siphon-sitter-sheet-2026-12-27.pdf");
  assert.ok(/\/Creator \(Siphon\)/.test(p.bin) && /\/Producer \(Siphon Pet Sitter Sheet\)/.test(p.bin));
  const c2 = S.pdf(S.build({ app: "Corkbark", from: "2026-12-27", to: "2026-12-28", items: [snake] }));
  assert.ok(/\/Creator \(Corkbark\)/.test(c2.bin) && !/Siphon/.test(c2.bin), "a Corkbark sheet never says Siphon");
  // the cross-reference table points at every object
  const xref = +/startxref\n(\d+)/.exec(p.bin)[1], lines = p.bin.slice(xref).split("\n"), n = +lines[1].split(" ")[1];
  for (let i = 1; i < n; i++) { const off = +lines[2 + i].slice(0, 10); assert.ok(p.bin.slice(off).startsWith(`${i} 0 obj`), `object ${i} at its offset`); }
  // every page numbered; the checklist on its own page
  doc.pages.forEach((pg, i) => assert.ok(pg.ops.some((o) => o.t === "text" && J.unwin(o.s) === `Page ${i + 1}`), `page ${i + 1} numbered`));
  const last = doc.pages.findIndex((pg) => pg.ops.some((o) => o.t === "text" && o.s === "Day-By-Day Checklist"));
  assert.ok(last > 0 && !doc.pages[last].ops.some((o) => o.t === "text" && o.s === "Planted 29"), "the checklist starts a page");
  assert.ok(doc.pages[last].ops.filter((o) => o.t === "rect" && o.stroke && !o.fill && o.w === 10 && o.h === 10).length >= 20, "boxes to tick on paper");
  // everything on the page: inside the margins
  doc.pages.forEach((pg) => pg.ops.forEach((o) => { if (o.t === "text" && o.align !== "right") assert.ok(o.x >= 40 && o.x + J.width(o.s, o.size, o.bold) <= 572 + 0.5 && o.y <= 792, `inside the page: ${o.s}`); }));
  // the photo: whole, at its own shape, centered in its box
  const im = Object.values(doc.images)[0], op = doc.pages.flatMap((pg) => pg.ops).find((o) => o.t === "img");
  assert.ok(im && op, "the photo is in");
  assert.ok(Math.abs(op.w / op.h - im.w / im.h) < 0.01 && op.w <= 84.01 && op.h <= 84.01 && (Math.abs(op.w - 84) < 0.01 || Math.abs(op.h - 84) < 0.01), "never cropped or stretched");
  assert.ok(!("sx" in op), "the whole image (no source crop)");
  const all = texts(doc).join(" | ");
  ["Contacts", "Notes", "Feed: ", "How Much", "Check Every Day", "Please Don't", "Call Me If", "From The Care Guide", "No Feeding Needed", "Other Care", "Fish Store Or Vet"].forEach((w) => assert.ok(all.includes(w), w));
  // SVG preview: user text escaped
  const evil = S.build({ app: "Siphon", from: "2026-12-27", to: "2026-12-28", items: [{ id: "x", name: "<script>alert(1)</script>", kind: "fish", feed: { every: 1 } }], settings: { notes: "a & b <i>" } });
  const svg = S.svg(evil, 0); assert.ok(!svg.includes("<script>") && svg.includes("&lt;script&gt;") && svg.includes("a &amp; b &lt;i&gt;"));
  // the long page (the image's layout): one page, no page numbers
  const L = S.lay(sh, { w: 420, h: Infinity, m: 22 });
  assert.strictEqual(L.pages.length, 1); assert.ok(L.h > 1000 && !texts({ pages: L.pages }).some((t) => /^Page \d/.test(t)));
}

// 6. sparse: nothing set up at all still makes a sheet; no items is not a crash
{
  const sp = S.build({ from: "2026-12-27", to: "2026-12-27", items: [{ id: "q" }] });
  assert.strictEqual(sp.items[0].name, "?"); assert.strictEqual(sp.items[0].kind, "other");
  assert.ok(S.pdf(sp).pages >= 1); assert.ok(S.text(sp).includes("Day By Day"));
  const none = S.build({ from: "2026-12-27", to: "2026-12-28", items: [] }); assert.strictEqual(none.items.length, 0); assert.ok(S.pdf(none).pages >= 1);
}

// 7. saved settings: cleaned, round-trip through JSON (backups), old or damaged values come back clean
{
  const s = S.norm(settings), back = S.norm(JSON.parse(JSON.stringify(s)));
  assert.deepStrictEqual(back, s, "round trip");
  assert.strictEqual(s.owner.name, "Sam"); assert.strictEqual(s.backup.name, ""); assert.strictEqual(s.itemNotes.t1, "The light is on a timer.");
  const bad = S.norm({ owner: "x", vet: { name: 5, phone: { a: 1 } }, notes: 42, itemNotes: [1], from: "2026-13-01", skip: "a" });
  assert.deepStrictEqual(bad, { v: 1, owner: { name: "", phone: "" }, backup: { name: "", phone: "" }, vet: { name: "5", phone: "" }, notes: "", itemNotes: {}, from: "", to: "", skip: [] });
  assert.deepStrictEqual(S.norm(null), S.norm({})); assert.ok(S.isEmpty(null) && !S.isEmpty(settings));
  assert.ok(S.norm({ notes: "x".repeat(5000) }).notes.length === 2000, "notes capped");
}
console.log("test1450 ok");
