// E4 repro: Import A Spreadsheet (test build, Pro).
//  A. Two rows in one animals file with the same name (another app's "Unnamed" placeholders, different species, sex and
//     hatch date): the second animal is dropped and the preview calls it "1 Row Already On This Phone (Skipped)" on an
//     empty phone.
//  B. A history file's save time grows with the square of its size (each entry's L.log() reads every entry already in
//     the log): 1,000 / 2,000 / 4,000 rows, timed. The persona's 10,675-row file took about 96 s in jsdom with the app
//     frozen (out/p7-import.txt).
// Run: REPO=<checkout> node r-import.js   (prints ✓ / ✗ lines; writes ../out/r-import.txt)
const fs = require("fs"), path = require("path");
const { keeper, sleep } = require("./keeper.js");
const out = [], ok = (c, s) => { out.push(`${c ? "✓" : "✗"} ${s}`); };
const PRO = { "reptileroom/settings.json": JSON.stringify({ pro: true }) };
const imp = async (K, name, text) => { await K.R.addFileBytes(name, new TextEncoder().encode(text)); await sleep(150); const s = K.sheet(); const t0 = Date.now(); await K.save("import"); await sleep(100); return { s, t: K.toast(), ms: Date.now() - t0 }; };
(async () => {
  // ---- A ----
  let K = await keeper("r-import-a", { start: "2026-10-01", hour: 18, store: PRO });
  const csv = "Name,Species,Sex,Hatch Date,Morph\nUnnamed,Ball Python,Female,2024-05-01,Clown\nUnnamed,Leopard Gecko,Male,2025-07-10,Tremper\nBiscuit,Corn Snake,Male,2023-01-01,Amel\n";
  const r = await imp(K, "export.csv", csv);
  out.push(`A. preview on an empty phone: ${r.s.slice(0, 260)}`);
  out.push(`A. ${r.t} · animals now: ${K.model().animals.map((a) => `${a.name} (${a.species})`).join(", ")}`);
  ok(K.model().animals.length === 3, "A. both 'Unnamed' rows become animals (the second as 'Unnamed 2', as Hand Over names them)");
  ok(!/Already On This Phone/.test(r.s), "A. the preview doesn't call a row of the same file 'Already On This Phone' when the phone is empty");
  // A2. the same feed twice on one day in a history file (a hatchling fed morning and evening), and a weight twice
  const h2 = "Date,Animal,Event,Prey\n2026-09-01,Biscuit,Fed,Pinky\n2026-09-01,Biscuit,Fed,Pinky\n2026-09-02,Biscuit,Fed,Pinky\n";
  const r2 = await imp(K, "twice.csv", h2);
  out.push(`A2. history with Biscuit fed twice on Sep 1: ${r2.s.slice(0, 200)} → ${r2.t}`);
  const bf = K.logsOf(K.idOf("Biscuit"), "feed").map((l) => l.d.date);
  ok(bf.filter((x) => x === "2026-09-01").length === 2, `A2. both Sep 1 feeds come in (Siphon's importer keeps a repeated row as #2): got ${bf.join(", ")}`);
  // ---- B ----
  const SP = ["Ball Python", "Corn Snake", "Leopard Gecko"];
  const animals = "Name,Species,Feed Every\n" + Array.from({ length: 60 }, (_, i) => `A${String(i).padStart(3, "0")},${SP[i % 3]},7`).join("\n") + "\n";
  const hist = (n) => { const rows = ["Date,Animal,Event,Prey"]; for (let i = 0; i < n; i++) { const d = new Date(Date.parse("2025-01-01") + Math.floor(i / 60) * 86400000).toISOString().slice(0, 10); rows.push(`${d},A${String(i % 60).padStart(3, "0")},Fed,Small Mouse`); } return rows.join("\n") + "\n"; };
  const times = [];
  for (const n of [1000, 2000, 4000]) {
    K = await keeper("r-import-b" + n, { start: "2026-10-01", hour: 18, store: PRO });
    await imp(K, "animals.csv", animals);
    const x = await imp(K, "history.csv", hist(n));
    times.push([n, x.ms]); out.push(`B. ${n} history rows: save ${x.ms} ms wall (${x.t})`);
    K.w.close();
  }
  const g = times[2][1] / times[0][1];
  ok(g < 6, `B. 4× the rows takes about 4× the time (it took ${g.toFixed(1)}×: ${times.map(([n, ms]) => `${n} rows ${ms} ms`).join(", ")})`);
  const txt = out.join("\n"); console.log(txt); fs.writeFileSync(path.join(__dirname, "..", "out", "r-import.txt"), txt + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
