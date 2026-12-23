// Pre-launch audit (2026-12-23), Tank Journal layout: a tile with nothing to count is left out and the rows share the
// rest evenly, each filling the page width; a value read the same at every test is a table line ("Same Every Test"),
// not a flat chart; a section with nothing in it is left out (a tank with nothing at all gets one quiet line on its
// cover, no blank page); the Doses And Feeding table's Last column is right-aligned and Feeding shows its last date.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const window = {};
new Function("window", fs.readFileSync(path.join(__dirname, "..", "cards/journal.js"), "utf8"))(window);
const J = window.ARC.journal;
const ALL = { cover: true, summary: true, livestock: true, losses: true, water: true, maint: true, money: true, photos: true, notes: true };
const texts = (doc) => doc.pages.flatMap((p) => p.ops.filter((o) => o.t === "text").map((o) => J.unwin(o.s)));
const allText = (doc) => texts(doc).join(" | ");
const P = [{ k: "temp", name: "Temp", unit: "°F", lo: 72, hi: 80 }, { k: "nh3", name: "Ammonia", unit: "ppm", lo: 0, hi: 0 }];
const tank = (logs, over = {}) => ({ id: "t1", name: "Quiet Tank", size: "20 Gallons", started: "2026-02-01", volGal: 20, params: P, livestock: [{ name: "Neon Tetras", count: 8 }], logs, ...over });
const data = (t) => ({ today: "2026-12-20", tanks: [t], money: [] });

// 1. tiles: no births and no money -> no Born Here / Purchases tile; the 4 left go 2 + 2, each row the page width
{
  const logs = [];
  for (let i = 0; i < 6; i++) logs.push({ type: "test", date: `2026-0${i + 3}-10`, p_temp: 76 + (i % 3), p_nh3: 0 }, { type: "wc", date: `2026-0${i + 3}-11`, pct: 25 });
  const doc = J.build(data(tank(logs)), { period: "year", show: ALL }), p1 = texts({ pages: [doc.pages[0]] }).join(" | ");
  assert.ok(!p1.includes("BORN HERE") && !p1.includes("PURCHASES"), "zero tiles are left out");
  for (const s of ["DAYS RUNNING", "WATER CHANGES", "TESTS LOGGED", "SPECIES KEPT"]) assert.ok(p1.includes(s), `tile ${s} kept`);
  const tiles = doc.pages[0].ops.filter((o) => o.t === "rect" && o.h === 60 && o.r === 7);
  assert.strictEqual(tiles.length, 4, "four tiles");
  const rows = [...new Set(tiles.map((o) => o.y))];
  assert.strictEqual(rows.length, 2, "two rows (2 + 2, not 3 + 1)");
  const ML = Math.min(...tiles.map((o) => o.x));
  rows.forEach((ry) => { const r = tiles.filter((o) => o.y === ry); const right = Math.max(...r.map((o) => o.x + o.w)); assert.strictEqual(r.length, 2); assert.ok(Math.abs(right - (doc.pages[0].ops.find((o) => o.t === "line" && o.y1 === 748).x2)) < 0.5 && Math.abs(Math.min(...r.map((o) => o.x)) - ML) < 0.5, "each row fills the page width"); });
  // 2. Ammonia read 0 at every test: in the table, not a chart; Temp (it moved) is still a chart
  const all = allText(doc);
  assert.ok(all.includes("Temp (°F)"), "a value that moved is charted");
  assert.ok(!all.includes("Ammonia (ppm)"), "a value that never moved has no chart");
  assert.ok(all.includes("OTHER READINGS") && all.includes("Same Every Test") && /Ammonia \| 0 ppm \| Same Every Test \| 6 \| Aug 10, 2026/.test(all), "it is a table line with its test count and last test");
}

// 3. only steady values: titled Readings; only one-off readings keep the old Single Readings table
{
  const steady = J.build(data(tank([{ type: "test", date: "2026-05-01", p_temp: 77, p_nh3: 0 }, { type: "test", date: "2026-06-01", p_temp: 77, p_nh3: 0 }])), { period: "year", show: ALL });
  const t1 = allText(steady);
  assert.ok(t1.includes("READINGS") && !t1.includes("OTHER READINGS") && !t1.includes("Target | Water Change | Test Reading"), "no charts: no chart key, a Readings table");
  const one = allText(J.build(data(tank([{ type: "test", date: "2026-05-01", p_temp: 77 }])), { period: "year", show: ALL }));
  assert.ok(one.includes("SINGLE READINGS") && !one.includes("Same Every Test"), "a single reading as before");
}

// 4. empty sections are left out; a tank with nothing at all: one page, one quiet line, no section headings
{
  const t = tank([], { livestock: [] });
  const doc = J.build(data(t), { period: "year", show: ALL }), all = allText(doc);
  assert.strictEqual(doc.pages.length, 1, "just the cover: no blank page after it");
  assert.ok(all.includes("Nothing Logged In This Period Yet"), "says so once");
  for (const s of ["Livestock", "| Water |", "Maintenance And Treatments", "Money", "No Livestock Logged", "No Maintenance Logged", "No Money Logged"]) assert.ok(!all.includes(s), `no ${s}`);
  const chap = J.build({ today: "2026-12-20", tanks: [t, tank([{ type: "wc", date: "2026-05-01", pct: 30 }], { id: "t2", name: "Busy Tank" })], money: [] }, { period: "year", show: ALL, scope: "all" });
  assert.ok(allText(chap).includes("Nothing Logged In This Period Yet"), "a chapter with nothing says so too");
  // only livestock: no Water / Maintenance / Money headings
  const live = allText(J.build(data(tank([])), { period: "year", show: ALL }));
  assert.ok(live.includes("Livestock") && !live.includes("| Water |") && !live.includes("Maintenance And Treatments") && !live.includes("| Money |"));
}

// 5. Doses And Feeding: Feeding has its last date; Logged and Last are right-aligned, with room between them
{
  const doc = J.build(data(tank([{ type: "dose", what: "Easy Green", date: "2026-04-01" }, { type: "dose", what: "Easy Green", date: "2026-04-08" }, { type: "feed", date: "2026-03-02" }, { type: "feed", date: "2026-03-20" }, { type: "feed", date: "2026-04-09" }])), { period: "year", show: ALL });
  const all = allText(doc);
  assert.ok(/Feeding \| 3 Times \| Apr 9, 2026/.test(all), "feeding's last date");
  // (parent review) a feeding or two logged is filler: no Feeding row, and no section for it alone
  const two = allText(J.build(data(tank([{ type: "feed", date: "2026-03-02" }, { type: "feed", date: "2026-04-09" }])), { period: "year", show: ALL }));
  assert.ok(!two.includes("Feeding") && !two.includes("Doses And Feeding"), "two feedings: left out");
  const ops = doc.pages.flatMap((p) => p.ops).filter((o) => o.t === "text");
  const logged = ops.find((o) => J.unwin(o.s) === "2 Doses"), last = ops.find((o) => J.unwin(o.s) === "Apr 8, 2026");
  assert.ok(logged.align === "right" && last.align === "right" && last.x - logged.x >= 90, "two right-aligned columns apart");
}

// 6. the all-tanks summary says "Oldest Started"
{
  const doc = J.build({ today: "2026-12-20", tanks: [tank([]), tank([], { id: "t2", name: "Two", started: "2025-01-05" })], money: [] }, { period: "all", show: ALL, scope: "all" });
  assert.ok(allText(doc).includes("Oldest Started Jan 5, 2025"));
}
// 7. (parent review) the order: Livestock (with Plants) -> Photos -> Water -> Maintenance -> Notes; a few photos: the first
// one on a row of its own; the cover lists who lives here and what grows in the room under the tiles; trims with no
// plant named say "All Plants"; water change lines only on the nitrate chart; the calendar starts at its first month
{
  const X = require("./journal-fixtures.js");
  const logs = [{ type: "trim", date: "2026-09-02" }, { type: "note", note: "Moved the driftwood", date: "2026-09-03" }];
  for (let i = 0; i < 6; i++) logs.push({ type: "test", date: `2026-1${i % 3}-0${i + 1}`, p_temp: 76 + (i % 3), p_no3: 5 + i * 3 }, { type: "wc", date: `2026-1${i % 3}-1${i}`, pct: 25 });
  const t = tank(logs, { params: [P[0], { k: "no3", name: "Nitrate", unit: "ppm", lo: 0, hi: 20 }], plants: [{ name: "Java Fern", added: "2026-03-01" }, { name: "Anubias Nana" }],
    photos: [{ data: X.photo("1-betta-planted.jpg"), at: Date.parse("2026-11-30T12:00:00") }], rowPhotos: [{ name: "Neon Tetras", data: X.photo("3-guppy-driftwood.jpg"), at: Date.parse("2026-10-02T12:00:00") }] });
  const doc = J.build(data(t), { period: "year", show: ALL }), all = allText(doc);
  const at = (s) => all.indexOf(s);
  assert.ok(at("| Livestock |") > 0 && at("PLANTS") > at("| Livestock |") && at("| Photos |") > at("PLANTS") && at("| Water |") > at("| Photos |") && at("Maintenance And Treatments") > at("| Water |") && at("| Notes |") > at("Maintenance And Treatments"), "section order");
  assert.ok(/Java Fern \| Mar 1, 2026/.test(all) && all.includes("Anubias Nana") && all.includes("2 Plants"), "the plant list");
  const p1 = texts({ pages: [doc.pages[0]] }).join(" | ");
  assert.ok(p1.includes("LIVING HERE") && p1.includes("8 Neon Tetras") && p1.includes("GROWING HERE") && p1.includes("Java Fern · Anubias Nana"), "the cover says who lives here and what grows");
  assert.ok(all.includes("All Plants") && !/Plants \| Plants \| Trimmed/.test(all), "a trim of no plant in particular");
  const imgs = doc.pages.flatMap((p) => p.ops).filter((o) => o.t === "img");
  // the tank photo is the cover's, so the gallery shows only the row photo: alone on its row, at most 230 pt high
  const coverId = imgs[0].id;
  assert.strictEqual(imgs.filter((o) => o.id === coverId).length, 1, "the cover photo isn't repeated in Photos");
  const gal = imgs[imgs.length - 1]; assert.ok(gal.id !== coverId && gal.h <= 230.5 && gal.sx === 0 && gal.sy === 0, "the row photo, whole, not too tall");
  // three photos or fewer: the first one alone on a row, the rest paired
  const t3 = { ...t, photos: t.photos.concat([{ data: X.photo("4-bichir-planted.jpg"), at: Date.parse("2026-11-01T12:00:00") }, { data: X.photo("6-cory-driftwood.jpg"), at: Date.parse("2026-11-02T12:00:00") }]) };
  const d3 = J.build(data(t3), { period: "year", show: ALL }), i3 = d3.pages.flatMap((p) => p.ops).filter((o) => o.t === "img").slice(1);
  assert.strictEqual(i3.length, 3); assert.ok(i3[1].y > i3[0].y + i3[0].h && Math.abs(i3[1].y - i3[2].y) < 0.5, "one, then two side by side");
  const dashed = doc.pages.flatMap((p) => p.ops).filter((o) => o.t === "line" && o.dash && o.y2 - o.y1 > 20);
  const nitrateX = doc.pages.flatMap((p) => p.ops).find((o) => o.t === "text" && J.unwin(o.s) === "Nitrate (ppm)").x;
  assert.ok(dashed.length >= 6 && dashed.every((o) => o.x1 > nitrateX), "water change lines only on the nitrate chart");
  assert.ok(all.includes("| Water Change |"), "and the key still names them");
  assert.ok(!/Jan \| Feb/.test(all.slice(at("WATER CHANGE CALENDAR"))) && all.slice(at("WATER CHANGE CALENDAR")).includes("Oct"), "the calendar starts at October, the first water change");
  // no nitrate chart: no water change lines and no key entry
  const t2 = tank(logs.filter((l) => l.type !== "test").concat([{ type: "test", date: "2026-10-01", p_temp: 76 }, { type: "test", date: "2026-11-01", p_temp: 78 }]));
  const a2 = allText(J.build(data(t2), { period: "year", show: ALL }));
  assert.ok(a2.includes("Temp (°F)") && !a2.includes("| Water Change |"), "no water change key without a nitrate chart");
}
console.log("test430 ok");
