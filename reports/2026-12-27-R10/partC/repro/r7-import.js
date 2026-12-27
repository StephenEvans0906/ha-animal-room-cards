// R7 part C (2), class 4: Import A Spreadsheet (a log). Each junk cell is tried on its own, in a file with one good row.
// Prints what the preview says (rows skipped, the Import N button) and what the Import tap does.
// Run: REPO=<checkout> node r7-import.js   (output out/r7-import.txt)
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { item, seedStore, sleep, sherr } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
const enc = (s) => new TextEncoder().encode(s);
const NOW = Date.parse("2026-12-21T19:00:00Z");
const strip = (d) => Object.fromEntries(Object.entries(d || {}).filter(([k]) => !["id", "importKey", "ts", "updated", "v", "source", "animalId", "sortKey"].includes(k)));
(async () => {
  const head = "Animal,Date,Event,Weight,Prey,Prey Weight,Count,Shed,Length,Temp,Humidity";
  const good = "Ann,2026-12-09,Fed,,Mouse,10,1,,,,";
  const cases = [
    ["temp 999", "Ann,2026-12-15,Temp,,,,,,,999,"], ["humidity 500", "Ann,2026-12-15,Temp,,,,,,,,500"], ["temp -60", "Ann,2026-12-15,Temp,,,,,,,-60,"],
    ["prey weight -3", "Ann,2026-12-13,Fed,,Mouse,-3,1,,,,"], ["prey weight 200000", "Ann,2026-12-13,Fed,,Mouse,200000,1,,,,"], ["count 1000000000", "Ann,2026-12-13,Fed,,Mouse,10,1000000000,,,,"],
    ["count 0", "Ann,2026-12-13,Fed,,Mouse,10,0,,,,"], ["count 2.5", "Ann,2026-12-13,Fed,,Mouse,10,2.5,,,,"], ["length -40", "Ann,2026-12-16,Weighed,,,,,,-40,,"], ["shed <b>bad</b>", "Ann,2026-12-14,Shed,,,,,<b>bad</b>,,,"],
    ["weight 150000", "Ann,2026-12-10,Weighed,150000,,,,,,,"], ["temp 85 (control)", "Ann,2026-12-15,Temp,,,,,,,85,60"],
  ];
  for (const [label, row] of cases) {
    const ann = item("Ann", { id: "ann", name: "Ann", species: "Ball Python", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1 }, "u-ann");
    const T = await L.boot({ store: seedStore({ animals: [ann], settings: { pro: true } }), now: NOW });
    await T.R.addFileBytes("log.csv", enc([head, good, row].join("\n"))); await sleep(80);
    const sh = T.sheet(); const sk = (sh.match(/⚠️.*?(?=Columns Read)/) || ["(none skipped)"])[0], btn = (sh.match(/📥 Import \d+/) || ["?"])[0];
    const b = T.$('#sheethost [data-act="save"]'); if (b) { b.click(); await sleep(200); }
    const stored = T.R.db.lists.log.map((it) => strip(JSON.parse(it.description)));
    say(`${label}: preview ${J(sk.slice(0, 160))} · ${btn} → toast "${T.toast()}" · ${stored.length} stored ${stored.length ? J(stored).slice(0, 300) : ""}`);
  }
  // a sensor's CSV (a probe's error value, -127 °C / -196.6 °F, in one reading of 6)
  for (const [label, bad] of [["sensor CSV, one reading -196.6 °F", "-196.6"], ["sensor CSV, one reading 185 °F", "185"], ["sensor CSV, all fine (control)", "85.1"]]) {
    const ann = item("Ann", { id: "ann", name: "Ann", species: "Ball Python", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1 }, "u-ann");
    const T = await L.boot({ store: seedStore({ animals: [ann], settings: { pro: true } }), now: NOW });
    const rows = ["Timestamp,Temperature_Fahrenheit,Relative_Humidity"]; for (let d = 14; d <= 19; d++) rows.push(`2026-12-${d} 12:00,${d === 17 ? bad : "84.2"},60`);
    await T.R.addFileBytes("sensor.csv", enc(rows.join("\n"))); await sleep(80);
    const sh = T.sheet(); const b = T.$('#sheethost [data-act="save"]'); const btn = b ? b.textContent : "?"; if (b) { b.click(); await sleep(200); }
    const stored = T.R.db.lists.log.map((it) => strip(JSON.parse(it.description)));
    say(`${label}: preview ${J(sh.slice(0, 260))} · button "${btn}" → toast "${T.toast()}" · ${stored.length} stored`);
  }
  fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "out", "r7-import.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true }); fs.writeFileSync(path.join(__dirname, "..", "out", "r7-import.txt"), lines.join("\n") + "\nCRASH " + e.stack); process.exit(1); });
