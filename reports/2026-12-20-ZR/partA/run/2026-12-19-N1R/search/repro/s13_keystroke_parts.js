// N1R: where a keystroke's time goes on the 1000-tank / 20000-entry set (jsdom). Compares with N1 (90-115 ms/keystroke).
const { boot, rec, lg, tick, J } = require("./harness");
const WORDS = ["neon", "cherry", "amano", "otocinclus", "guppy", "betta", "pleco", "rasbora", "danio", "molly"];
(async () => {
  const tanks = [], log = [];
  for (let i = 0; i < 1000; i++) tanks.push(rec(`Tank ${i}`, { id: `t${i}`, name: `Tank ${i}`, group: "Fish", livestock: [0, 1, 2].map((k) => ({ name: `${WORDS[(i + k) % 10]} ${k}`, count: 5 })), plants2: [0, 1, 2].map((k) => ({ id: `p${i}_${k}`, name: `Plant ${WORDS[(i + k + 3) % 10]} ${k}` })) }));
  for (let j = 0; j < 20000; j++) log.push(lg(`e${j}`, `t${j % 1000}`, "note", (j % 700) + 1, { note: `${WORDS[j % 10]} entry ${j}`, ms: j }));
  const h = await boot({ tanks, log });
  h.$("searchbtn").click(); await tick();
  const m = h.card._model(), S = h.w.ARC.searchModel;
  const res = {};
  for (const q of ["n", "neon", "a"]) {
    let a = Date.now(); for (let k = 0; k < 5; k++) S(m, q); const model = (Date.now() - a) / 5;
    a = Date.now(); const html = h.card._searchResultsHtml(q); const htmlMs = Date.now() - a;
    a = Date.now(); h.$("sres").innerHTML = html; const domMs = Date.now() - a;
    a = Date.now(); h.card._searchBindResults(); const bindMs = Date.now() - a;
    const r = S(m, q);
    res[q] = { searchModelMs: model, resultsHtmlMs: htmlMs, innerHTMLMs: domMs, bindMs, rows: h.$("sres").querySelectorAll("button").length, shown: r.shown, total: r.total, kb: Math.round(html.length / 1024) };
  }
  const l = m.logs[5]; let a = Date.now(); for (let k = 0; k < 200; k++) h.card._formatLog(l, { tanksById: m.tanksById }); res.formatLogPerCallMs = (Date.now() - a) / 200;
  console.log(J(res, null, 1));
  require("fs").writeFileSync(__dirname + "/out/s13_keystroke_parts.json", J(res, null, 1));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
