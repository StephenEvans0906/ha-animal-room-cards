// R9 part C: Import A Spreadsheet with text longer than the R8 script-copy limits (an animals list and a log), and Lights /
// gear-like columns. A refusal at Import fails the whole file. Run: REPO=<checkout> node r9-import.js (out OUT/out/r9-import.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const { item, seedStore, sleep } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
const enc = (s) => new TextEncoder().encode(s);
const NOW = Date.parse("2026-12-21T19:00:00Z");
(async () => {
  const head = "Name,Species,Morph,Hets,Sex,Hatched,Enclosure,Prey,Notes,Temp,Humidity";
  const cases = [
    ["control", "Ann,Ball Python,Pastel,,Female,2024-05-01,Rack 2,Mouse,calm,84-88,60"],
    ["Name 70 characters", `${"A".repeat(70)},Ball Python,,,,,,,,,`],
    ["Species 100 characters", `Ann,${"Ball Python ".repeat(9)},,,,,,,,,`],
    ["Morph 150 characters", `Ann,Ball Python,${"Pastel ".repeat(22)},,,,,,,,`],
    ["Hets 150 characters", `Ann,Ball Python,,${"het Clown ".repeat(15)},,,,,,,`],
    ["Prey 100 characters", `Ann,Ball Python,,,,,,${"Small Rat ".repeat(10)},,,`],
    ["Notes 2,500 characters", `Ann,Ball Python,,,,,,,${"n".repeat(2500)},,`],
    ["Temp text 80 characters", `Ann,Ball Python,,,,,,,,"84-88 basking ${"x".repeat(66)}",`],
    ["Sex 0.1 (hobby shorthand)", "Ann,Ball Python,,,0.1,,,,,,"],
  ];
  for (const [label, row] of cases) {
    const T = await L.boot({ store: seedStore({ settings: { pro: true } }), now: NOW });
    await T.R.addFileBytes("animals.csv", enc([head, row, "Bob,Corn Snake,,,,,,,,,"].join("\n"))); await sleep(80);
    const sh = T.sheet(); const bad = (sh.match(/⚠️.*?(?=Columns Read)/) || ["(none skipped)"])[0], btn = (sh.match(/📥 Import \d+/) || ["?"])[0];
    const b = T.$('#sheethost [data-act="save"]'); if (b) { b.click(); await sleep(200); }
    const got = T.R.db.lists.animals.map((it) => JSON.parse(it.description));
    const a = got.find((x) => /^A/.test(x.name)) || {};
    say(`${got.length === 2 ? "ok  " : "FAIL"} ${label}: preview ${J(bad.slice(0, 200))} · ${btn} → toast ${J(T.toast())} · ${got.length} animals · Ann ${J({ name: (a.name || "").length > 20 ? `${a.name.slice(0, 12)}…(${a.name.length})` : a.name, species: (a.species || "").length, morph: (a.morph || "").length, hets: (a.hets || "").length, prey: (a.prey || "").length, notes: (a.notes || "").length, tempDay: a.tempDay && a.tempDay.length, sex: a.sex })}`);
  }
  // a log with long What / Note cells
  const lh = "Animal,Date,Event,Prey,Notes";
  for (const [label, row] of [["log control", "Ann,2026-12-10,Fed,Mouse,ok"], ["log Prey 200 characters", `Ann,2026-12-10,Fed,${"Mouse ".repeat(34)},`], ["log Note 600 characters", `Ann,2026-12-10,Note,,${"n".repeat(600)}`], ["log Vet with a 200-character note", `Ann,2026-12-10,Vet,,${"v".repeat(200)}`]]) {
    const ann = item("Ann", { id: "ann", name: "Ann", species: "Ball Python", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1 }, "u-ann");
    const T = await L.boot({ store: seedStore({ animals: [ann], settings: { pro: true } }), now: NOW });
    await T.R.addFileBytes("log.csv", enc([lh, row, "Ann,2026-12-11,Shed,,"].join("\n"))); await sleep(80);
    const b = T.$('#sheethost [data-act="save"]'); const btn = b ? b.textContent : "?"; if (b) { b.click(); await sleep(200); }
    const st = T.R.db.lists.log.map((it) => JSON.parse(it.description));
    say(`${st.length === 2 ? "ok  " : "FAIL"} ${label}: ${btn} → toast ${J(T.toast())} · ${st.length} stored ${J(st.map((d) => ({ type: d.type, prey: d.prey && d.prey.length, note: d.note && d.note.length, what: d.what && d.what.length })))}`);
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r9-import.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
