// test5986 (Corkbark, importfix): Export → Animals · CSV, then Import A Spreadsheet on a fresh phone: the same Animals CSV
// comes out. Every heading of the export is read (Last Fed, Feeds Every (Days), Prey, Freezer Feeder, Breeder / Source, Last
// Shed, Weight, Feeding Mode, Last Weighed, the temps, lineage and enclosure), nothing is Not Used.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed } = require("./breed-rig.js");
const enc = (s) => new TextEncoder().encode(s);
const WWW = path.join(__dirname, "../apps/reptile/www");
const guide = (w) => { w.__guideLoader = async () => { for (const f of ["rguide-data.js", "rguide.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8")); }; };
const csv = fs.readFileSync(path.join(__dirname, "fixtures/import/c-migrate-collection.csv"), "utf8");
(async () => {
  const A = await boot(seed({ animals: [], settings: { pro: true } }), Date.parse("2027-01-04T15:00:00"), guide);
  await A.R.addFileBytes("collection.csv", enc(csv)); await sleep(30);
  await A.click('[data-act="save"]'); await sleep(60);
  // the rest of an animal's record, through the app's own update
  const L = A.w.ReptileLogic || require("../apps/reptile/www/reptilelogic.js");
  const upd = (name, changes) => { const p = L.update(A.R.db.forLogic(), { animal: name, changes }, Date.parse("2027-01-04T15:00:00"), { tz: 0 }); assert.ok(p.result.ok, p.result.error); A.R.db.apply(p); };
  upd("Noodle", { source: "Gulf Coast Pythons", hets: "Clown", acquired: "2025-05-01", enclosure: "Rack A1", tempDay: "88-92", tempNight: "78", humidity: "60", lineage: "Line A × Line C", encType: "Tub", encSize: "41 qt" });
  upd("Biscuit", { feedMode: "none", archived: true, archivedOn: "2027-01-02" });
  upd("Mango", { feedMode: "log", feedDays: null, notes: "big girl, \"gentle\"\nsecond line" });
  await A.R.db.save(); A.R.refresh();
  const ex1 = A.R.csvOf("animals");
  const head = ex1.replace(/^\uFEFF/, "").split("\r\n")[0];
  assert.ok(/,Feeding Mode,Last Weighed,Care Targets,Hatched,Mother,Father$/.test(head), head); // (Care Targets: Duet E1 #5; Hatched and the parents: E18 #1)

  const B = await boot(seed({ animals: [], settings: { pro: true } }), Date.parse("2027-01-04T15:00:00"), guide);
  B.w.TextDecoder = TextDecoder; // (jsdom has none; a phone's WebView does)
  await B.R.addFileBytes("corkbark-animals.csv", enc(ex1)); await sleep(30);
  const s = B.$("#sheethost").textContent;
  assert.ok(/🦎 A List Of Animals/.test(s) && !/Not Used/.test(s), s.slice(0, 400));
  await B.click('[data-act="save"]'); await sleep(60);
  const ex2 = B.R.csvOf("animals");
  // (an imported animal with no Breeder / Source says "Imported", so the export of the first phone is the reference)
  const l1 = ex1.split("\r\n"), l2 = ex2.split("\r\n"), diff = l1.map((x, i) => (x === l2[i] ? "" : `${x}\n   ≠ ${l2[i]}`)).filter(Boolean);
  assert.ok(ex1 === ex2, `${diff.length} lines differ: ${diff.slice(0, 3).join(" | ")}`);
  console.log(`ok - Animals CSV → import → Animals CSV is the same file (${l1.filter(Boolean).length - 1} animals)`);
  console.log("test5986 ok"); process.exit(0);
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
