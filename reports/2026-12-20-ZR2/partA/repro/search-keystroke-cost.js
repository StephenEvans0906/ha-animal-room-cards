// Z1 regression repro: one Search keystroke (the card's _searchResultsHtml, what the input handler runs on every key)
// on ordinary room sizes. Before c16fc48..6c8ebce it took ~0.1 s at 20,000 entries; now every log entry is formatted
// on every keystroke. Run: REPO=<checkout> node repro/search-keystroke-cost.js   (NODE_PATH=<checkout>/node_modules)
// Uses the N1R search harness (copied to run/2026-12-19-N1R/search/repro/harness.js). Exit 1 if any keystroke > 1000 ms.
process.env.REPO = process.env.REPO || "/root/w/zr2wA";
const path = require("path");
const { boot, rec, lg, tick } = require(process.env.SEARCH_HARNESS || path.join(__dirname, "../run/2026-12-19-N1R/search/repro/harness.js"));
const WORDS = ["neon", "cherry", "amano", "otocinclus", "guppy", "betta", "pleco", "rasbora", "danio", "molly"];
(async () => {
  let worst = 0;
  for (const [nt, ne] of [[10, 1000], [20, 3000], [50, 5000], [50, 20000]]) {
    const tanks = [], log = [];
    for (let i = 0; i < nt; i++) tanks.push(rec(`Tank ${i}`, { id: `t${i}`, name: `Tank ${i}`, group: "Fish", livestock: [0, 1, 2].map((k) => ({ name: `${WORDS[(i + k) % 10]} ${k}`, count: 5 })) }));
    for (let j = 0; j < ne; j++) log.push(lg(`e${j}`, `t${j % nt}`, "note", (j % 700) + 1, { note: `${WORDS[j % 10]} entry ${j}`, ms: j }));
    const h = await boot({ tanks, log });
    h.$("searchbtn").click(); await tick();
    const out = [];
    for (const q of ["n", "ne", "neo", "neon"]) { const a = Date.now(); h.card._searchResultsHtml(q); const ms = Date.now() - a; worst = Math.max(worst, ms); out.push(`"${q}" ${ms} ms`); }
    console.log(`${nt} tanks, ${ne} log entries: ${out.join(", ")}`);
    h.w.close();
  }
  console.log(worst > 1000 ? `FAIL: slowest keystroke ${worst} ms (over 1 s)` : `PASS: slowest keystroke ${worst} ms`);
  process.exit(worst > 1000 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
