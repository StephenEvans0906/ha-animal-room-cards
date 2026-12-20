// Z5: at what size do the slow spots in C pass 5 s? (parsePlantNote on a realistic-looking long note, Did You Mean on a long
// typed name, Search with a long query on ordinary data). Run: REPO=<checkout> NODE_PATH=<checkout>/node_modules node z5-thresholds.js
const L = require("./lib"); const { tick, set, click, J } = L;
const fs = require("fs"), path = require("path"); const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
(async () => {
  const h = await L.boot({}, { pro: true });
  const src = L.read("cards/animal-room-cards.js"); const i = src.lastIndexOf("})();");
  h.w.eval(src.slice(0, i).replace(/window\.customCards\.push\(/, "(").replace(/customElements\.define\(/g, "(()=>0)(") + "window.__z5pn = parsePlantNote;\n})();");
  const pn = h.w.__z5pn, nm = h.w.ARC.nameMatch;
  const t = (fn) => { const t0 = Date.now(); fn(); return Date.now() - t0; };
  const unit = "Rotala sp., Ludwigia (needs trim, ";
  for (const n of [2000, 10000, 20000, 50000, 100000]) say(`parsePlantNote, note "${unit}" repeated to ${n} chars: ${t(() => pn(unit.repeat(Math.ceil(n / unit.length)).slice(0, n)))} ms`);
  const prose = "Background: Rotala rotundifolia, Ludwigia repens (planted Nov. 3, trims every two weeks). Midground: Crypts wendtii, Java fern on the driftwood. Front: Monte Carlo carpet. ";
  for (const n of [2000, 10000, 50000]) say(`parsePlantNote, ordinary prose note repeated to ${n} chars: ${t(() => pn(prose.repeat(Math.ceil(n / prose.length)).slice(0, n)))} ms`);
  const rows = Array.from({ length: 20 }, (_, k) => `Row ${k} Fish Name`);
  for (const n of [1000, 5000, 10000, 20000]) say(`Did You Mean, typed What of ${n} chars vs 20 ordinary rows: ${t(() => nm("w".repeat(n), rows))} ms`);
  const rows200 = Array.from({ length: 20 }, (_, k) => `Row ${k} ${"q".repeat(190)}`);
  for (const n of [1000, 5000, 10000]) say(`Did You Mean, typed What of ${n} chars vs 20 rows of 200 chars (the import limit): ${t(() => nm("w".repeat(n), rows200))} ms`);
  click(h, "trysamples"); await tick(600);
  for (const n of [1000, 10000, 100000]) { click(h, "searchbtn"); await tick(20); const t0 = Date.now(); set(h, "sq", "z".repeat(n)); await tick(10); say(`Search on the sample tanks, a ${n}-char query: ${Date.now() - t0} ms`); await L.closeOv(h); }
  fs.mkdirSync(path.join(__dirname, "..", "..", "out"), { recursive: true }); fs.writeFileSync(path.join(__dirname, "..", "..", "out", "z5-thresholds.txt"), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.log("FATAL", e); process.exit(1); });
