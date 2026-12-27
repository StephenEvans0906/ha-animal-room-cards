// test3201 (D9 #30, Corkbark half): Import A Spreadsheet stores what it says it read: an animals list's Temp and
// Humidity columns are kept as typed (as the dashboard keeps them; a range also reads as a target), a Hatched / Acquired
// that isn't a date ("Spring 2024", "2024") is kept as typed and a future one is named under Rows Skipped. In a log, a
// unit in the cell wins ("1 lb" of prey is 453.6 g, not 1 g), a weight that can't be read is named ("Row 3: Weight ½
// Not Read"), and a Shed "in sections" is In Pieces.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const enc = (s) => new TextEncoder().encode(s);
(async () => {
  // (a phone's WebView has TextDecoder; jsdom doesn't, and the importer falls back to Latin-1 without it)
  const T = await boot({ "reptileroom/settings.json": JSON.stringify({ pro: true }) }, undefined, (w) => { if (!w.TextDecoder) w.TextDecoder = TextDecoder; });
  const { $, R } = T;
  const sheet = () => $("#sheethost").textContent;
  await R.addFileBytes("animals.csv", enc("Name,Species,Hatched,Acquired,Temp,Humidity\nAna,Ball Python,2024,Spring 2024,88-90°F warm hide,55-65%\nBo,Corn Snake,2025-06-01,2099-01-01,,\n")); await sleep(30);
  let s = sheet();
  assert.ok(/Row 3: Acquired 2099-01-01 Is In The Future: Not Used/.test(s), s);
  $('#sheethost [data-act="save"]').click(); await sleep(60);
  const ana = R.model.animals.find((a) => a.name === "Ana"), raw = JSON.parse(R.db.lists.animals.find((x) => x.summary === "Ana").description);
  assert.deepStrictEqual([raw.tempDay, raw.humidity, raw.hatched, raw.acquired], ["88-90°F warm hide", "55-65%", "2024", "Spring 2024"]);
  assert.deepStrictEqual(Array.from(ana.targets.map((t) => `${t.k}:${t.min}-${t.max}`)), ["tDay:88-90", "rhDay:55-65"]);
  await R.addFileBytes("log.csv", enc("Animal,Date,Event,Weight (g),Food,Prey Weight (g),Shed\nAna,2026-12-01,Weight,½,,,\nAna,2026-12-02,Feeding,,Small Rat,1 lb,\nAna,2026-12-03,Shed,,,,in sections\nAna,2026-12-04,Weight,75g,,,\n")); await sleep(30);
  s = sheet();
  assert.ok(/Row 2: Weight ½ Not Read/.test(s), s);
  $('#sheethost [data-act="save"]').click(); await sleep(60);
  const ent = R.db.lists.log.map((x) => JSON.parse(x.description));
  assert.strictEqual(ent.find((e) => e.type === "feed").preyG, 453.6);
  assert.strictEqual(ent.find((e) => e.type === "shed").quality, "pieces");
  assert.strictEqual(ent.find((e) => e.type === "weight").grams, 75);
  console.log("test3201 ok: the importer keeps Temp / Humidity and odd dates as typed, reads units in cells, names what it can't read");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
