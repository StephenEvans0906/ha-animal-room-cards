// D9 part C: Import A Spreadsheet (More → Backup & Restore → Add From A File) with junk in the cells of every column it
// maps, and Hand Over Records made from the old shapes (oldseed.js) opened on another phone. For each file: the import
// sheet's text (Columns Read / Not Used / Rows Skipped), then what was stored per row.
// Run: REPO=<checkout> node c5-import.js   (output out/c5-import.txt)
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const S = require("./oldseed.js");
const { item, seedStore, sleep, act } = L;
const lines = []; const say = (s) => { lines.push(s); };
const rex = () => item("Rex", { id: "rex", name: "Rex", species: "Ball Python", group: "snake", feedDays: 7, acquired: "2025-01-01", updated: 1, v: 1 }, "u-rex");
const enc = (s) => new TextEncoder().encode(s);
async function importCsv(label, csv) {
  const T = await L.boot({ store: seedStore({ animals: [rex()], settings: { pro: true } }) });
  await T.R.addFileBytes("file.csv", enc(csv)); await sleep(80);
  say(`\n== ${label}\n   sheet: ${T.sheet().slice(0, 900)}`);
  const n0 = T.R.db.lists.log.length, a0 = T.R.db.lists.animals.length;
  const sv = T.$('#sheethost [data-act="save"]'); if (sv) { sv.click(); await sleep(120); }
  say(`   toast: ${T.toast()}`);
  T.R.db.lists.animals.slice(a0).forEach((it) => say(`   animal ${it.summary}: ${it.description.slice(0, 400)}`));
  T.R.db.lists.log.slice(n0).forEach((it) => { const d = JSON.parse(it.description); say(`   entry ${d.type} ${d.date}: ${JSON.stringify(Object.fromEntries(Object.entries(d).filter(([k]) => !["id", "importKey", "sortKey", "ts", "updated", "v", "source", "animalId"].includes(k))))}`); });
  if (T.errors.length) say(`   errors: ${T.errors.slice(0, 2).join(" / ").slice(0, 300)}`);
  return T;
}
(async () => {
  await importCsv("Animals list with junk in each column", [
    "Name,Species,Sex,Hatched,Acquired,Morph,Hets,Enclosure,Notes,Feeds Every,Temp,Humidity",
    "Ana,ball python,F,2024,Spring 2024,pastel,het pied,Rack 3,quiet,7,88-90°F warm hide,55-65%",
    "Bo,Corn Snake,1.0,12/26,12/26/2025,amel,,Tub 2,\"two\nlines\",every 10 days,,",
    "Cy,Leopard Gecko,Female (probed),2026-02-30,2099-01-01,🦎,,,,,,",
    "   ,Kingsnake,M,,,,,,,,,",
    "🐍,Hognose,unknown,26/12/2025,2025-12-26,,,,,,,",
  ].join("\n"));
  await importCsv("Log with junk weights, dates, foods and sheds", [
    "Name,Date,What Happened,Weight,Food,Prey Weight,Shed,Note",
    "Rex,2026-12-01,Weighed,\"1,5\",,,,comma",
    "Rex,2026-12-02,Weighed,75g,,,,grams written in",
    "Rex,2026-12-03,Weighed,½,,,,half",
    "Rex,2026-12-04,Weighed,-3,,,,negative",
    "Rex,2026-12-05,Weighed,0,,,,zero",
    "Rex,2026-12-06,Weighed,99999999,,,,huge",
    "Rex,2026-12-07,Weighed,🐍,,,,emoji",
    "Rex,2026-12-08,Weighed,   ,,,,spaces",
    "Rex,12/26,Weighed,1500,,,,no year",
    "Rex,2026-12-10T10:00,Weighed,1510,,,,iso time",
    "Rex,Dec 11 2026,Fed,,Small Rat,\"40,5\",,words date",
    "Rex,2026-12-12,Fed,,Small Rat,1 lb,,prey in lb",
    "Rex,2026-12-13,Shed,,,,in sections,",
    "Rex,2026-12-14,Shed,,,,stuck,",
    "Rex,2026-12-15,Weighed,\"1,500\",,,,thousands",
  ].join("\n"));
  await importCsv("Sensor readings with text ranges", [
    "Date,Temperature,Humidity",
    "2026-12-01 08:00,88-90°F warm hide,55-65%",
    "2026-12-02 08:00,\"85,5\",60",
    "2026-12-03 08:00,86,150",
    "2026-12-04 08:00,🐍,-5",
    "2026-12-05 08:00,999,50",
  ].join("\n"));
  // Hand Over Records from each old-shape animal
  const T = await L.boot({ store: seedStore({ animals: S.ANIMALS(), log: S.LOG(), freezer: S.FREEZER(), settings: S.SETTINGS() }) });
  const IM = T.w.CorkbarkImport;
  for (const it of T.R.db.lists.animals) {
    const src = JSON.parse(it.description);
    const h = IM.makeHandover(it, T.R.db.lists.log, { names: {}, appName: "Corkbark", made: "2026-12-24T10:00:00Z", photo: "" });
    const hf = JSON.parse(h);
    const T3 = await L.boot({ store: seedStore({ settings: { pro: true } }) });
    await T3.R.addFileBytes("records.json", enc(h)); await sleep(60);
    const sheet = T3.sheet();
    const sv = T3.$('#sheethost [data-act="save"]'); if (sv) { sv.click(); await sleep(120); }
    const got = T3.R.db.lists.animals[0] ? JSON.parse(T3.R.db.lists.animals[0].description) : null;
    say(`\n== Hand Over ${it.summary}: file has ${hf.log ? hf.log.length : "?"} entries; sheet "${sheet.slice(0, 160)}"; toast ${T3.toast()}`);
    say(`   file's animal: ${JSON.stringify(hf.animal).slice(0, 500)}`);
    if (got) {
      const typed = ["sex", "acquired", "hatched", "feedDays", "tempDay", "tempNight", "humidity", "tgt", "stage", "preyPct", "qSince", "qDays", "morph", "hets", "notes", "care", "careOwn"];
      say(`   arrived: ${typed.filter((k) => k in src).map((k) => `${k} ${JSON.stringify(src[k])} → ${k in got ? JSON.stringify(got[k]) : "(left out)"}`).join(" · ")}`);
      say(`   entries arrived: ${T3.R.db.lists.log.length} · ${T3.R.db.lists.log.map((x) => { const d = JSON.parse(x.description); return `${d.type} ${d.date}${d.grams != null ? " " + JSON.stringify(d.grams) : ""}${d.quality ? " " + d.quality : ""}`; }).join(", ")}`);
    }
    if (T3.errors.length) say(`   errors: ${T3.errors.slice(0, 2).join(" / ").slice(0, 300)}`);
  }
  fs.writeFileSync(path.join(__dirname, "..", "..", "out", "d9", "c5-import.txt"), lines.join("\n") + "\n");
  console.log("done", lines.length);
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(__dirname, "..", "..", "out", "d9", "c5-import.txt"), lines.join("\n") + "\nCRASH " + e.stack); process.exit(1); });
