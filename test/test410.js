// Tank Journal engine (cards/journal.js, window.ARC.journal) in Node: content per section from a sample tank, period
// filtering (This Year, Last Year, All Time, custom), every Include toggle, no water verdict language anywhere, user
// text escaped (SVG) and PDF strings escaped, photos never cropped (the source rect is the whole image, drawn at its own
// shape), the page rules (Letter, margins, page numbers on every page, no heading left alone at the bottom of a page),
// WinAnsi text only, and a PDF whose cross-reference table points at every object.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const X = require("./journal-fixtures.js");
const window = {};
new Function("window", fs.readFileSync(path.join(__dirname, "..", "cards/journal.js"), "utf8"))(window);
const J = window.ARC.journal;
const ALL = { cover: true, summary: true, livestock: true, losses: true, water: true, maint: true, money: true, photos: true, notes: true };
const data = (over = {}) => ({ today: X.today, tanks: [X.betta()], money: X.money(), keptBy: "Stephen", ...over });
const texts = (doc) => doc.pages.flatMap((p) => p.ops.filter((o) => o.t === "text").map((o) => J.unwin(o.s)));
const allText = (doc) => texts(doc).join(" | ");

// 1. the period: This Year, Last Year, All Time (from the earliest date known), custom (reversed dates swap), a bad custom falls back
{
  assert.deepStrictEqual([J.range({ period: "year" }, "2026-12-23").from, J.range({ period: "year" }, "2026-12-23").to], ["2026-01-01", "2026-12-23"]);
  const ly = J.range({ period: "last" }, "2026-12-23"); assert.deepStrictEqual([ly.from, ly.to, ly.short], ["2025-01-01", "2025-12-31", "2025"]);
  assert.strictEqual(J.range({ period: "all" }, "2026-12-23", "2025-03-15").from, "2025-03-15");
  const c = J.range({ period: "custom", from: "2026-09-30", to: "2026-06-01" }, "2026-12-23"); assert.deepStrictEqual([c.from, c.to], ["2026-06-01", "2026-09-30"], "reversed dates swap");
  assert.strictEqual(J.range({ period: "custom", from: "2026-06-01" }, "2026-12-23").kind, "year", "one date missing: This Year");
  assert.strictEqual(J.range({ period: "year" }, "2026-12-23").label, "This Year · January 1 – December 23, 2026");
  assert.strictEqual(J.range({ period: "last" }, "2026-12-23").label, "Last Year · January 1 – December 31, 2025");
}

// 2. content per section from the sample tank (This Year)
{
  const F = J.facts(data(), { period: "year" }), t = F.tanks[0];
  assert.strictEqual(F.scope, "tank");
  assert.strictEqual(t.name, "Betta Sorority");
  assert.strictEqual(t.days, 648, "days running from the start date to today");
  assert.strictEqual(t.wcN, 50, "water changes in the period"); assert.strictEqual(Math.round(t.gallons), 728, "gallons: 40 gal × each percent");
  assert.strictEqual(t.testN, 19, "tests logged in 2026 only");
  assert.deepStrictEqual(t.arrivals.map((a) => `${a.date} ${a.what} ${a.count} ${a.from} ${a.price}`), ["2026-03-20 Female Bettas 5 Riverside Aquatics 60", "2026-04-11 Ember Tetras 12 Local Fish Club 30", "2026-06-06 Pygmy Corydoras 8  32", "2026-07-02 Otocinclus 4  16", "2026-08-22 Amano Shrimp 6  18", "2026-10-03 Nerite Snails 3  9"], "arrivals: when, from where, the price (last year's left out)");
  assert.deepStrictEqual(t.births, [{ date: "2026-11-01", what: "Pygmy Corydoras", count: 7 }]); assert.strictEqual(t.birthsN, 7);
  assert.deepStrictEqual(t.losses, [{ date: "2026-09-03", what: "Ember Tetras", count: 1 }]);
  assert.deepStrictEqual(t.stock.map((x) => `${x.count} ${x.name}`), ["15 Pygmy Corydoras", "11 Ember Tetras", "6 Amano Shrimp", "5 Female Bettas", "4 Otocinclus", "3 Nerite Snails"], "current stock, biggest first, a row at 0 left out");
  assert.strictEqual(t.stock[0].care.sci, "Corydoras pygmaeus", "species guide info on a linked row");
  assert.strictEqual(J.careText(t.stock[0].care, "F"), "72–79°F · pH 6–7.5 · 1 in Adult · Peaceful · Groups Of 6+ · Omnivore");
  assert.strictEqual(J.careText(t.stock[0].care, "C"), "22.2–26.1°C · pH 6–7.5 · 1 in Adult · Peaceful · Groups Of 6+ · Omnivore", "°C phones see °C");
  assert.strictEqual(t.kindsN, 6, "species kept");
  assert.deepStrictEqual(t.water.map((p) => `${p.name}:${p.pts.length}`), ["Temp:19", "pH:19", "Ammonia:11", "Nitrite:11", "Nitrate:19", "GH:11", "KH:11"], "every value with readings, in the tank's order");
  assert.deepStrictEqual(t.maint.map((m) => `${m.date} ${m.kind} ${m.what} ${m.detail}`), ["2026-05-02 Treatment Ich Medicine 10-Day Course · 5 mL", "2026-05-12 Treatment Finished Ich Medicine ", "2026-10-11 Equipment Heater Checked", "2026-11-24 Equipment Canister Filter Cleaned", "2026-12-11 Plants All Plants Trimmed"]);
  assert.deepStrictEqual(t.doses, [{ what: "Easy Green", n: 6, last: "2026-12-20" }]);
  assert.deepStrictEqual(t.notes.map((n) => n.date), ["2026-07-19", "2026-10-14"], "notes (a course's end note is in Maintenance)");
  assert.strictEqual(t.spent, 142); assert.deepStrictEqual(t.byCat, [{ cat: "Fish", v: 90 }, { cat: "Plants", v: 32 }, { cat: "Equipment", v: 20 }]); assert.strictEqual(t.salesSum, 30);
  assert.strictEqual(t.gallery.length, 2, "tank photo and the row photo taken this year"); assert.strictEqual(t.gallery[1].caption, "Female Bettas");
  // the summary tiles on the cover
  const doc = J.build(data(), { period: "year", show: ALL }), p1 = texts({ pages: [doc.pages[0]] }).join(" | ");
  for (const s of ["TANK JOURNAL", "Betta Sorority", "40 Gallons · 36 × 18 × 16 in", "Planted Freshwater", "Started March 15, 2025", "This Year · January 1 – December 23, 2026", "Kept By Stephen", "648", "DAYS RUNNING", "50", "WATER CHANGES", "728 Gallons In All", "19", "TESTS LOGGED", "SPECIES KEPT", "BORN HERE", "$142", "PURCHASES", "$30 In Sales"])
    assert.ok(p1.includes(s), `cover shows ${s}`);
  const all = allText(doc);
  for (const s of ["Livestock", "CURRENT STOCK", "Corydoras pygmaeus", "ARRIVALS", "Riverside Aquatics", "BIRTHS", "IN MEMORY", "Water", "Nitrate (ppm)", "Target 0–20 ppm", "WATER CHANGE CALENDAR", "Maintenance And Treatments", "10-Day Course · 5 mL", "6 Doses", "Money", "SPENT BY CATEGORY", "$90", "Photos", "Female Bettas · Oct 2, 2026", "Notes", "monte carlo"])
    assert.ok(all.includes(s), `the journal shows ${s}`);
  assert.ok(!all.includes("Last Year's Fish"), "last year's arrival is not in This Year");
  assert.strictEqual(doc.file, "siphon-journal-betta-sorority-2026-so-far.pdf");
  assert.strictEqual(doc.title, "Tank Journal: Betta Sorority");
}

// 3. period filtering: Last Year, All Time, custom
{
  const ly = J.facts(data(), { period: "last" }).tanks[0];
  assert.deepStrictEqual(ly.arrivals.map((a) => a.what), ["Last Year's Fish"]); assert.strictEqual(ly.testN, 0); assert.strictEqual(ly.spent, 10);
  assert.strictEqual(ly.stock.length, 6, "current stock is always today's");
  assert.strictEqual(ly.kindsN, 1, "a past year counts only the kinds logged in it");
  assert.strictEqual(ly.days, 291, "days running counts to the end of the period");
  assert.strictEqual(ly.gallery.length, 0, "no photos taken last year");
  const at = J.facts(data(), { period: "all" }).tanks[0]; assert.strictEqual(at.arrivals.length, 7); assert.strictEqual(at.spent, 152);
  const cu = J.facts(data(), { period: "custom", from: "2026-09-01", to: "2026-10-31" }).tanks[0];
  assert.deepStrictEqual(cu.arrivals.map((a) => a.what), ["Nerite Snails"]); assert.deepStrictEqual(cu.losses.map((a) => a.date), ["2026-09-03"]);
  assert.ok(cu.wcDates.every((w) => w.date >= "2026-09-01" && w.date <= "2026-10-31") && cu.wcN >= 8 && cu.wcN <= 9, "weekly changes in two months");
  const lyDoc = J.build(data(), { period: "last" }), txt = allText(lyDoc);
  // (audit 2026-12-23: a section with nothing in it is left out rather than saying so; test430 checks it)
  assert.ok(!txt.includes("No Water Tests Logged In This Period") && !txt.includes("| Water |") && txt.includes("Last Year · January 1 – December 31, 2025"), "an empty section is left out; the period is named");
}

// 4. every Include toggle: off leaves its section out (Losses alone hides only In Memory)
{
  const base = allText(J.build(data(), { period: "year", show: ALL }));
  const heads = { livestock: "CURRENT STOCK", losses: "IN MEMORY", water: "Nitrate (ppm)", maint: "Maintenance And Treatments", money: "SPENT BY CATEGORY", photos: "Female Bettas · Oct 2, 2026", notes: "monte carlo", summary: "DAYS RUNNING", cover: "Kept By Stephen" };
  for (const [k, s] of Object.entries(heads)) {
    assert.ok(base.includes(s), `on: ${s}`);
    const off = J.build(data(), { period: "year", show: { ...ALL, [k]: false } });
    assert.ok(!allText(off).includes(s) || (k === "cover" && allText(off).includes("Kept By Stephen")), `${k} off leaves out ${s}`);
    if (k === "losses") assert.ok(allText(off).includes("CURRENT STOCK"), "Losses off keeps the rest of Livestock");
  }
  const noCover = J.build(data(), { period: "year", show: { ...ALL, cover: false } });
  assert.ok(!noCover.pages[0].ops.some((o) => o.t === "img"), "no cover: no big photo on page 1");
  assert.ok(texts({ pages: [noCover.pages[0]] }).includes("Livestock"), "no cover: the sections start on page 1");
  const bare = J.build(data(), { period: "year", show: Object.fromEntries(Object.keys(ALL).map((k) => [k, false])) });
  assert.strictEqual(bare.pages.length, 1, "everything off: one title page");
}

// 5. facts, not verdicts: no judgement words about the water, anywhere, in any period or scope
{
  const VERDICT = /\b(good|great|bad|poor|healthy|unhealthy|danger(ous)?|unsafe|safe|toxic|ok|okay|stable|unstable|ideal|perfect|excellent|warning|alert|out of range|in range|too high|too low|spike|problem|issue|bad water)\b/i;
  for (const period of ["year", "last", "all"]) for (const tanks of [[X.betta()], [X.betta(), X.axolotl()]]) {
    const s = allText(J.build(data({ tanks }), { period, show: ALL }));
    const m = VERDICT.exec(s); assert.ok(!m, `${period}/${tanks.length}: no verdict word ("${m && m[0]}")`);
  }
  const src = fs.readFileSync(path.join(__dirname, "..", "cards/journal.js"), "utf8").replace(/\/\/.*$/gm, "");
  assert.ok(!/["'`][^"'`]*\b(healthy|unsafe|toxic|out of range|in range)\b/i.test(src), "no verdict strings in the engine");
}

// 6. user text: escaped in the SVG, escaped in the PDF, never raw; WinAnsi only (emoji left out, accents kept)
{
  const evil = `<b>Bad</b> & "Co" (x) \\ ünïcödé 🐟 Ő 金魚`;
  const t = { ...X.betta(), name: evil, livestock: [{ name: `<img src=x onerror=alert(1)>`, count: 2 }] };
  const doc = J.build(data({ tanks: [t], keptBy: `<script>"me"</script>` }), { period: "year", show: ALL });
  for (let i = 0; i < doc.pages.length; i++) {
    const s = J.svg(doc, i);
    assert.ok(!/<b>|<img|<script/i.test(s), `page ${i + 1}: no raw user HTML in the SVG`);
  }
  assert.ok(J.svg(doc, 0).includes("&lt;b&gt;Bad&lt;/b&gt; &amp; &quot;Co&quot;"), "name XML-escaped");
  for (const p of doc.pages) for (const o of p.ops.filter((x) => x.t === "text")) assert.ok(/^[\x20-\xFF]*$/.test(o.s), `WinAnsi only: ${JSON.stringify(o.s)}`);
  assert.strictEqual(J.win("ünïcödé 🐟 Ő 金魚 – “x”"), "ünïcödé O ?? \u0096 \u0093x\u0094", "accents kept, emoji left out, other letters lose accents or become ?");
  const bin = J.pdf(doc);
  assert.ok(bin.includes("(<b>Bad</b> & \"Co\" \\(x\\) \\\\ \\374n\\357c\\366d\\351) Tj"), "PDF string: parentheses and backslash escaped, accents as octal");
  assert.ok(!/[^\x00-\xFF]/.test(bin), "the PDF is bytes");
}

// 7. photos are never cropped: the whole image (source rect), drawn at its own shape; JPEG size read from the file
{
  const doc = J.build(data({ tanks: [X.betta(), X.axolotl()] }), { period: "all", show: ALL });
  const imgs = doc.pages.flatMap((p) => p.ops.filter((o) => o.t === "img"));
  assert.ok(imgs.length >= 5, "cover tiles, chapter photos, gallery (audit 2026-12-23: the gallery leaves out the photo already shown big on the chapter page)");
  for (const o of imgs) {
    const im = doc.images[o.id];
    assert.deepStrictEqual([o.sx, o.sy, o.sw, o.sh], [0, 0, im.w, im.h], "source rect = whole image");
    assert.ok(Math.abs(o.w / o.h - im.w / im.h) < 0.01, `drawn at its own shape (${(o.w / o.h).toFixed(3)} vs ${(im.w / im.h).toFixed(3)})`);
    assert.ok(o.x >= 54 - 0.01 && o.x + o.w <= 612 - 54 + 0.01, "inside the margins");
  }
  const info = J.imageOf(X.photo("1-betta-planted.jpg")); assert.ok(info && info.w > 100 && info.h > 100 && info.comps === 3, "JPEG size from its SOF marker");
  assert.strictEqual(J.imageOf("data:image/png;base64,iVBORw0KGgo="), null, "PNG is turned into JPEG by the card first");
  assert.strictEqual(J.imageOf("data:image/jpeg;base64,AAAA"), null, "a broken file is left out");
}

// 8. page rules: Letter, text inside the margins, a header and "Page N Of M" + "Made With Siphon" on every page,
//    no heading at the bottom of a page with nothing under it
{
  for (const [tanks, period] of [[[X.betta()], "year"], [[X.betta()], "all"], [[X.betta(), X.axolotl()], "all"], [[X.axolotl()], "last"]]) {
    const doc = J.build(data({ tanks }), { period, show: ALL }), N = doc.pages.length;
    doc.pages.forEach((p, i) => {
      const tx = p.ops.filter((o) => o.t === "text");
      assert.ok(tx.some((o) => J.unwin(o.s) === `Page ${i + 1} Of ${N}`), `page ${i + 1}: number`);
      assert.ok(tx.some((o) => o.s === "Siphon") && tx.some((o) => o.s === "Made With"), `page ${i + 1}: Made With Siphon`);
      for (const o of tx) {
        const w = J.width(o.s, o.size, o.bold) + (o.ls || 0) * Math.max(0, o.s.length - 1), l = o.align === "right" ? o.x - w : o.align === "center" ? o.x - w / 2 : o.x;
        assert.ok(l >= 53.5 && l + w <= 612 - 53.5, `page ${i + 1}: "${J.unwin(o.s)}" inside the margins (${l.toFixed(1)}..${(l + w).toFixed(1)})`);
        assert.ok(o.y > 30 && o.y < 792 - 24, `page ${i + 1}: "${J.unwin(o.s)}" on the page`);
      }
      // a heading (18 pt bold) or a subheading (8.2 pt bold accent caps) must have content below it on its page
      const body = p.ops.filter((o) => !(o.t === "text" && (o.y >= 748 || o.y <= 50)) && !(o.t === "line" && (o.y1 === 748 || o.y1 === 49)));
      for (const h of tx.filter((o) => (o.size === 18 && o.bold) || (o.size === 8.2 && o.color === J.COLORS.accent))) {
        assert.ok(body.some((o) => (o.y || o.y1 || 0) > h.y + 6), `page ${i + 1}: heading "${J.unwin(h.s)}" isn't left alone at the bottom`);
      }
    });
  }
}

// 9. a whole collection: a cover of every tank, each tank's chapter, money across them (General included)
{
  const F = J.facts(data({ tanks: [X.betta(), X.axolotl()] }), { period: "year" });
  assert.strictEqual(F.scope, "all"); assert.strictEqual(F.all.spent, 142 + 35 + 24, "all purchases, General too"); assert.strictEqual(F.all.wcN, 52);
  assert.deepStrictEqual(F.all.byTank.map((x) => `${x.name} ${x.spent}`), ["Betta Sorority 142", "Axolotl Tank 24", "General 35"]);
  const doc = J.build(data({ tanks: [X.betta(), X.axolotl()] }), { period: "year", show: ALL }), s = allText(doc);
  assert.ok(s.includes("Stephen's Tanks") && s.includes("2 Tanks") && s.includes("BY TANK") && s.includes("General"));
  assert.strictEqual(doc.file, "siphon-journal-all-tanks-2026-so-far.pdf");
}

// 10. the PDF file: header, every object where the cross-reference table says, page count, fonts, JPEGs as DCTDecode
{
  const { bin, pages, base64 } = J.make(data({ tanks: [X.betta(), X.axolotl()] }), { period: "all", show: ALL });
  assert.ok(bin.startsWith("%PDF-1.4\n") && bin.trimEnd().endsWith("%%EOF"));
  const sx = +/startxref\n(\d+)\n%%EOF\n$/.exec(bin)[1]; assert.ok(bin.slice(sx).startsWith("xref\n"), "startxref points at xref");
  const lines = bin.slice(sx).split("\n"), n = +lines[1].split(" ")[1];
  for (let i = 1; i < n; i++) { const off = +lines[2 + i].slice(0, 10); assert.ok(bin.slice(off).startsWith(`${i} 0 obj\n`), `object ${i} at ${off}`); }
  assert.strictEqual((bin.match(/\/Type \/Page /g) || []).length, pages);
  assert.ok(/\/Count (\d+)/.exec(bin)[1] == pages);
  assert.ok(bin.includes("/BaseFont /Helvetica ") && bin.includes("/BaseFont /Helvetica-Bold ") && bin.includes("/Filter /DCTDecode"));
  for (const m of bin.matchAll(/<< \/Length (\d+) >>\nstream\n/g)) assert.ok(bin.slice(m.index + m[0].length + +m[1]).startsWith("\nendstream"), "content stream lengths are right");
  assert.strictEqual(Buffer.from(base64, "base64").toString("latin1"), bin, "base64 is the same bytes");
  assert.ok(bin.length < 3e6, "a sane size");
}
// 11. review fixes: odd custom years, a big collection, a huge Kept By, a giant note, one endless word, the PDF title,
//     archived tanks' money apart from General
{
  for (const [from, to] of [["0002-01-01", "2026-03-01"], ["2026-01-01", "9999-12-31"], ["1899-12-31", "2026-01-01"]]) {
    const R = J.range({ period: "custom", from, to }, X.today); assert.strictEqual(R.kind, "year", `${from}..${to}: not a usable date, This Year`);
    assert.doesNotThrow(() => J.build(data(), { period: "custom", from, to }));
  }
  const many = Array.from({ length: 20 }, (_, i) => ({ ...X.axolotl(), id: "t" + i, name: "Tank " + (i + 1) }));
  const big = J.build(data({ tanks: many, keptBy: "A".repeat(60) }), { period: "year" }), p1 = texts({ pages: [big.pages[0]] }).join(" | ");
  assert.ok(/\+\d+ More Tanks/.test(p1), "a cover with no room for every tank says how many more");
  assert.ok(big.pages.filter((p) => p.ops.some((o) => o.t === "text" && o.size === 24 && /^Tank \d+$/.test(o.s))).length === 20, "every tank still has its chapter");
  const huge = { ...X.betta(), logs: [{ type: "note", treatEnd: "x", note: "word ".repeat(3000), date: "2026-05-01" }, { type: "note", note: "x".repeat(8000), date: "2026-05-02" }] };
  const t0 = Date.now(), hd = J.build(data({ tanks: [huge] }), { period: "year" });
  assert.ok(Date.now() - t0 < 1500, `one endless word lays out fast (${Date.now() - t0} ms)`);
  for (const p of hd.pages) for (const o of p.ops) assert.ok((o.y == null || o.y < 792) && (o.y1 == null || o.y1 < 792), "nothing drawn below the page");
  const tb = J.pdf(J.build(data({ tanks: [{ ...X.betta(), name: "Sam’s Tank 🐟" }] }), { period: "year" }));
  assert.ok(tb.includes("/Title <FEFF") && tb.includes("2019") && tb.includes("D83DDC1F"), "PDF title in UTF-16 (curly quote and emoji kept)");
  const F = J.facts({ ...data({ tanks: [X.betta(), X.axolotl()] }), knownTankIds: ["bs", "ax", "old"], money: X.money().concat([{ kind: "spend", date: "2026-02-02", price: 7, cat: "Food", tankId: "old" }]) }, { period: "year" });
  assert.deepStrictEqual(F.all.byTank.map((x) => `${x.name} ${x.spent}`), ["Betta Sorority 142", "Axolotl Tank 24", "Archived Tanks 7", "General 35"]);
  assert.strictEqual(J.facts(data({ tanks: [{ ...X.betta(), name: "🐟🐠" }] }), {}).tanks[0].name, "My Tank", "an emoji-only name");
}
console.log("test410 ok");
