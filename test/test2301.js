// Controller imports, readings to keep (test2301): a controller logs every 15 minutes, so a file with more than 2 tests a
// day per tank keeps One Per Hour by default (the first reading in each hour), or Every Reading, or One Per Day. The
// summary counts follow the choice, a file with 2 a day is not thinned and gets no choice, duplicates stay duplicates (an
// updated file picks the same readings; Every Reading after One Per Hour brings only the rest), and a test with no time
// is kept under One Per Hour.
const assert = require("assert");
const I = require("../app/www/importer.js");
const FL = require("../app/www/fishlogic.js");
const NOW = Date.UTC(2026, 11, 20, 18);
const pad = (n) => String(n).padStart(2, "0");
// two days of a 15-minute datalog, written newest first in the second half (the first in each hour is still picked)
const rows = [];
for (const day of [18, 19]) for (let m = 0; m < 24 * 60; m += 15) rows.push(`12/${day}/2026 ${pad(Math.floor(m / 60))}:${pad(m % 60)}:00,${(78 + (m % 60) / 100).toFixed(2)},8.1`);
const csv = (list) => `Date,Tmp,pH\n${list.join("\n")}\n`;
async function plan(text, thin, keys) {
  const r = await I.readFile({ name: "apex.csv", bytes: new TextEncoder().encode(text) }); assert.ok(r.ok, r.error);
  const parts = r.sheets.map((sheet) => { const an = I.analyze(sheet); return { sheet, an, mapping: an.mapping, delim: r.delim }; });
  return I.plan(parts, { tank: "Reef 40", ...(thin ? { thin } : {}) }, { tanks: [], keys, now: NOW });
}
(async () => {
  const half = rows.length / 2, file = csv(rows.slice(0, half).concat(rows.slice(half).reverse()));
  // default: One Per Hour
  let p = await plan(file);
  assert.ok(p.dense, "many tests a day");
  assert.strictEqual(p.thin, "hour");
  assert.strictEqual(p.counts.test, 48); assert.strictEqual(p.entries.length, 48); assert.strictEqual(p.thinned, 144);
  assert.ok(p.entries.every((e) => e.time % 3600000 === 0), "the first reading in each hour (the :00 one)");
  assert.strictEqual(p.tankList[0].entries, 48); assert.strictEqual(p.tankList[0].firstDate, "2026-12-18");
  assert.strictEqual(I.summaryLine(p, 1), "1 Tank (1 New) · 96 Readings In 48 Water Tests · 144 Tests Left Out: One Per Hour");
  // Every Reading, One Per Day
  let a = await plan(file, "all");
  assert.deepStrictEqual([a.thin, a.counts.test, a.thinned], ["all", 192, 0]);
  assert.strictEqual(I.summaryLine(a, 1), "1 Tank (1 New) · 384 Readings In 192 Water Tests");
  let d = await plan(file, "day");
  assert.deepStrictEqual([d.thin, d.counts.test, d.thinned], ["day", 2, 190]);
  assert.deepStrictEqual(d.entries.map((e) => [e.date, e.time]), [["2026-12-18", 0], ["2026-12-19", 0]], "midnight's reading each day");
  // built and saved, then the same file again: all duplicates, nothing thinned in by mistake
  const lists = { tanks: [], log: [], supplies: [], deleted: [] };
  const b = await I.build(lists, p, {}, FL, { now: NOW }); assert.ok(b.ok, b.error);
  const keys = new Set(b.ops.filter((o) => o.list === "log").map((o) => JSON.parse(o.description).importKey));
  assert.strictEqual(keys.size, 48);
  let again = await plan(file, "hour", keys);
  assert.deepStrictEqual([again.entries.length, again.dupes], [0, 48]);
  again = await plan(file, "day", keys);
  assert.deepStrictEqual([again.entries.length, again.dupes], [0, 48], "the day's first reading was imported already");
  again = await plan(file, "all", keys);
  assert.deepStrictEqual([again.entries.length, again.dupes], [144, 48], "Every Reading after One Per Hour: only the rest");
  // the whole import's Undo removes every entry it made
  const after = { tanks: [], log: [], supplies: [], deleted: [] };
  for (const o of b.ops) if (o.op === "add") after[o.list].push({ uid: `u${after[o.list].length}`, summary: o.summary, description: o.description });
  const u = I.undoOps(after, b.undo, NOW);
  assert.ok(u.ok, u.error);
  assert.strictEqual(u.ops.filter((o) => o.list === "log" && o.op === "remove").length, 48, "Undo removes all 48");
  // 2 tests a day: no choice, nothing thinned
  const sparse = csv(["12/18/2026 08:00:00,78,8.1", "12/18/2026 20:00:00,78,8.1", "12/19/2026 08:00:00,78,8.1", "12/19/2026 20:00:00,78,8.2"]);
  p = await plan(sparse, "day");
  assert.deepStrictEqual([p.dense, p.thin, p.counts.test, p.thinned], [false, "all", 4, 0]);
  // no time of day: kept under One Per Hour (nothing to tell them apart), one under One Per Day
  const noTime = csv(["12/18/2026,78,8.1", "12/18/2026,78.5,8.1", "12/18/2026,79,8.1"]);
  p = await plan(noTime);
  assert.deepStrictEqual([p.dense, p.thin, p.counts.test], [true, "hour", 3]);
  p = await plan(noTime, "day"); assert.strictEqual(p.counts.test, 1);
  assert.deepStrictEqual(I.THIN_LABEL, { all: "Every Reading", hour: "One Per Hour", day: "One Per Day" });
  console.log("test2301 ok");
})().catch((e) => { console.error(e); process.exit(1); });
