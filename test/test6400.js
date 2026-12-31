// Spreadsheet import (test6400, Duet E1 #1): Siphon's own Export → Full Log, imported back on a phone with the same tanks,
// reads its Type column. A Sale is never saved as a Purchase, a Water Change is a water change (never a "Percent" reading),
// a Sale's Fee is never a reading of its own, and Added / Loss / Sale come in as notes with their details, so livestock
// counts and Money aren't changed twice. Tests keep their readings and time of day; feeds keep their food.
const assert = require("assert");
const { bootApp, rec } = require("./import-rig");
const J = JSON.stringify;
const CSV = `\uFEFFDate,Tank,Type,What,Count,Percent,Price,Fee,Buyer,Platform,From,Category,Amount,Unit,Temp (°F),pH,Time,Note
2026-11-01,Planted 40,Added,Ember Tetras,12,,,,,,,Fish,,,,,,
2026-11-05,Shrimp 10,Added,Blue Dream Shrimp,20,,40,,,,,Shrimp,,,,,,
2026-11-06,Shrimp 10,Purchase,Bacter AE,1,,18.5,,,,Shop,Food,,,,,,
2026-12-12,Planted 40,Water Change,,,30,,,,,,,,,,,,
2026-12-15,Shrimp 10,Note,Rinse Moss,,,,,,,,,,,,,,
2026-12-18,Planted 40,Test,,,,,,,,,,,,79,6.9,7:45 PM,
2026-12-19,Planted 40,Loss,Ember Tetras,1,,,,,,,,,,,,,Found by the filter
2026-12-19,Shrimp 10,Sale,Blue Dream Shrimp,5,,25,2.5,Jo,Facebook,,Other,,,,,,
2026-12-20,Planted 40,Fed,Micro Pellets,,,,,,,,,,,,,,
`;
(async () => {
  const files = { "fishroom/tanks.json": J([rec("Planted 40", { id: "p40", name: "Planted 40", livestock: [{ name: "Ember Tetras", count: 11 }] }), rec("Shrimp 10", { id: "s10", name: "Shrimp 10", livestock: [{ name: "Blue Dream Shrimp", count: 15 }] })]) };
  const h = await bootApp(files);
  await h.open("siphon-log-2026-12-21.csv", CSV);
  await h.check();
  assert.ok(h.$("si_go"), "the check finished");
  const note = h.$("si_fulllog").textContent;
  assert.ok(/come back as they were/.test(note) && /comes in as a note/.test(note) && /Money aren't changed/.test(note), note);
  await h.go();
  const log = h.log();
  assert.strictEqual(log.length, 9, J(log));
  const by = (d, t) => log.find((l) => l.date === d && l.tankId === t);
  // no record of a kind it wasn't, no made-up readings
  assert.ok(!log.some((l) => Object.keys(l).some((k) => /^p_c_/.test(k))), "no Percent or Fee reading");
  assert.strictEqual(log.filter((l) => l.type === "test").length, 1);
  const test = by("2026-12-18", "p40");
  assert.deepStrictEqual([test.type, test.p_temp, test.p_ph, test.time], ["test", 79, 6.9, "19:45"]);
  const wc = by("2026-12-12", "p40");
  assert.deepStrictEqual([wc.type, wc.pct], ["wc", 30]);
  const sale = by("2026-12-19", "s10");
  assert.strictEqual(sale.type, "note", "a sale is never a purchase");
  assert.ok(/Sale · Blue Dream Shrimp · 5 · \$25 · Fee \$2.5 · Buyer: Jo · Facebook/.test(sale.note), sale.note);
  const added = by("2026-11-05", "s10");
  assert.ok(added.type === "note" && /Added · Blue Dream Shrimp · 20 · \$40/.test(added.note), J(added));
  const loss = by("2026-12-19", "p40");
  assert.ok(loss.type === "note" && /Loss · Ember Tetras · 1 · Found by the filter/.test(loss.note), J(loss));
  const buy = by("2026-11-06", "s10");
  assert.deepStrictEqual([buy.type, buy.what, buy.price, buy.cat, buy.seller, buy.count], ["expense", "Bacter AE", 18.5, "Food", "Shop", 1]);
  const fed = by("2026-12-20", "p40");
  assert.deepStrictEqual([fed.type, fed.what], ["feed", "Micro Pellets"]);
  const moss = by("2026-12-15", "s10");
  assert.deepStrictEqual([moss.type, moss.what], ["note", "Rinse Moss"]);
  assert.strictEqual(log.filter((l) => l.type === "expense").length, 1, "only the real purchase is money spent");
  // livestock counts on the tanks are left as they were
  assert.deepStrictEqual(h.tanks().map((t) => t.livestock.map((r) => r.count)), [[11], [15]]);
  // imported again: nothing new
  await h.open("siphon-log-2026-12-21.csv", CSV);
  await h.check();
  assert.ok(!h.$("si_go") || /Already|0 New|Nothing New/i.test(h.$("sheetimp").textContent), "a second import brings nothing new");
  console.log("test6400 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
