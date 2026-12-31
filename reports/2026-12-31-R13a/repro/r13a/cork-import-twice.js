// R13a, class of E4 #1 (Corkbark Import A Spreadsheet and same-name rows): the fix keeps a second same-name row and a
// repeated history row. Does importing the SAME files a second time (a keeper who isn't sure the first one worked) now
// make "Unnamed 3", "Biscuit 2" or double every feed? And a name already on the phone with other details.
// Uses E4's keeper harness (../e4/repro/keeper.js). Run: REPO=<checkout> node cork-import-twice.js  (works on 9be7746 too)
const path = require("path");
const { keeper, sleep } = require("../e4/repro/keeper.js");
const PRO = { "reptileroom/settings.json": JSON.stringify({ pro: true }) };
const imp = async (K, name, text) => { await K.R.addFileBytes(name, new TextEncoder().encode(text)); await sleep(150); const s = K.sheet(); await K.save("import"); await sleep(100); return { s, t: K.toast() }; };
const say = (ok, m) => console.log(`${ok ? "✓" : "✗"} ${m}`);
(async () => {
  const K = await keeper("r13a-import-twice", { start: "2026-10-01", hour: 18, store: PRO });
  const csv = "Name,Species,Sex,Hatch Date,Morph\nUnnamed,Ball Python,Female,2024-05-01,Clown\nUnnamed,Leopard Gecko,Male,2025-07-10,Tremper\nBiscuit,Corn Snake,Male,2023-01-01,Amel\n";
  const a1 = await imp(K, "export.csv", csv);
  console.log("1st animals import:", a1.t, "·", K.model().animals.map((a) => a.name).join(", "));
  const a2 = await imp(K, "export.csv", csv);
  console.log("2nd animals import (same file):", a2.s.replace(/\s+/g, " ").slice(0, 240), "→", a2.t);
  const names = K.model().animals.map((a) => a.name);
  say(names.length === 3, `the same animals file twice: still 3 animals (${names.join(", ")})`);
  const h = "Date,Animal,Event,Prey\n2026-09-01,Biscuit,Fed,Pinky\n2026-09-01,Biscuit,Fed,Pinky\n2026-09-02,Biscuit,Fed,Pinky\n2026-09-03,Biscuit,Weight,,\n";
  const h1 = await imp(K, "hist.csv", h);
  const n1 = K.logsOf(K.idOf("Biscuit"), "feed").length;
  const h2 = await imp(K, "hist.csv", h);
  const n2 = K.logsOf(K.idOf("Biscuit"), "feed").length;
  console.log("1st history import:", h1.t, "· feeds", n1, "| 2nd (same file):", h2.s.replace(/\s+/g, " ").slice(0, 200), "→", h2.t, "· feeds", n2);
  say(n1 === 3 && n2 === 3, `the same history file twice: Biscuit's feeds stay 3 (after 1st ${n1}, after 2nd ${n2})`);
  const c3 = "Name,Species,Sex,Hatch Date\nBiscuit,Ball Python,Female,2025-02-02\n";
  const a3 = await imp(K, "other.csv", c3);
  console.log("a different Biscuit (ball python) in another file:", a3.s.replace(/\s+/g, " ").slice(0, 220), "→", a3.t, "·", K.model().animals.map((a) => `${a.name} (${a.species})`).join(", "));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
