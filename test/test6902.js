// Import A Spreadsheet, a name already on the phone that is a different animal (Duet R13a #5, Dec 31 2026; test6902):
//  - Corkbark: the phone has Biscuit (Corn Snake, Male, 2023). A file's "Biscuit, Ball Python, Female, 2025" is added as
//    "Biscuit 2" and the preview says why, never "Already On This Phone (Skipped)". The same file again adds nothing,
//    and the phone's own Biscuit in a file (same species and sex) is still skipped.
//  - Leaflitter (Rule 0): isoimport.plan with the guide: a "Rubber Ducky" row whose Species is Porcellio laevis, when the
//    phone's Rubber Ducky bin is linked to another guide entry, is "Rubber Ducky #2"; the same species is still skipped.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, animal } = require("./breed-rig.js");
(async () => {
  const B = await boot(seed({ animals: [animal("Biscuit", { species: "Corn Snake", sex: "Male", group: "snake", hatched: "2023-01-01" })], settings: { pro: true } }));
  const sheet = () => B.$("#sheethost").textContent.replace(/\s+/g, " ");
  const imp = async (name, text) => { await B.R.addFileBytes(name, new TextEncoder().encode(text)); await sleep(60); const s = sheet(); await B.click('.sheet [data-act="save"]'); await sleep(60); return s; };
  const names = () => JSON.parse(JSON.stringify(B.R.model.animals.map((a) => `${a.name} (${a.species})`).sort()));
  const c3 = "Name,Species,Sex,Hatch Date\nBiscuit,Ball Python,Female,2025-02-02\n";
  let s = await imp("other.csv", c3);
  assert.ok(/1 New Animal: Biscuit 2/.test(s) && /1 Animal Has The Name Of A Different Animal On This Phone: Added With A Number After The Name/.test(s) && !/Already On This Phone/.test(s), s);
  assert.deepStrictEqual(names(), ["Biscuit (Corn Snake)", "Biscuit 2 (Ball Python)"]);
  s = await imp("other.csv", c3);
  assert.ok(/1 Row Already On This Phone \(Skipped\)/.test(s) && !/Different Animal/.test(s), "the same file again: " + s);
  assert.strictEqual(names().length, 2);
  // the phone's own Biscuit (blank sex, other date format): still the same animal
  s = await imp("mine.csv", "Name,Species,Sex,Hatch Date\nBiscuit,corn snake,,01/01/2023\n");
  assert.ok(/1 Row Already On This Phone \(Skipped\)/.test(s), s);
  assert.strictEqual(names().length, 2);

  // ---- Leaflitter's importer, Rule 0 ----
  global.window = global;
  const IMP = require("../apps/isopod/src/isoimport.js");
  const X = require("../app/www/importer.js");
  const M = IMP.analyze ? IMP : window.IsopodImport;
  const G = { list: [{ id: "cub-rd" }, { id: "p-laevis" }], byId: (id) => ({ id }), match: (q) => (/laevis/i.test(q) ? { id: "p-laevis" } : /rubber ducky|cubaris/i.test(q) ? { id: "cub-rd" } : null) };
  const sheetOf = (rows) => ({ name: "S", rows });
  const existing = [{ summary: "Rubber Ducky", description: JSON.stringify({ species: "Rubber Ducky", guide: "cub-rd" }) }];
  const run = (rows, ex) => { const an = M.analyze(sheetOf(rows), X); assert.ok(an.ok, JSON.stringify(an)); return M.plan(an, { X, L: null, G, existing: ex, today: "2026-12-31" }); };
  let pl = run([["Name", "Species", "Count"], ["Rubber Ducky", "Porcellio laevis", "20"]], existing);
  assert.deepStrictEqual([pl.colonies.map((c) => c.name), pl.dupes, pl.renamed], [["Rubber Ducky #2"], 0, 1]);
  pl = run([["Name", "Species", "Count"], ["Rubber Ducky", "Porcellio laevis", "20"]], existing.concat([{ summary: "Rubber Ducky #2", description: JSON.stringify({ species: "Rubber Ducky #2", guide: "p-laevis" }) }]));
  assert.deepStrictEqual([pl.colonies.length, pl.dupes], [0, 1], "the same file again: nothing new");
  pl = run([["Name", "Species", "Count"], ["Rubber Ducky", "Cubaris sp.", "20"]], existing);
  assert.deepStrictEqual([pl.colonies.length, pl.dupes], [0, 1], "the same species: skipped as before");
  pl = run([["Name", "Count"], ["Rubber Ducky", "20"]], existing);
  assert.deepStrictEqual([pl.colonies.length, pl.dupes], [0, 1], "no species in the file: skipped as before");
  console.log("test6902 ok: an import's row named like a different animal or bin on the phone is added as Name 2 / #2");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
