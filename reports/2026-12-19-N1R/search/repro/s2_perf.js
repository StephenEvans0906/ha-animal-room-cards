// Search at scale: 1000 tanks (3 rows + 3 plants each), 20000 log entries. Times the first render, the first search
// keystroke (builds the model), later keystrokes, and opening a log result (popup renders all of that tank's entries).
const { boot, rec, lg, tick, J } = require("./harness");
const WORDS = ["neon", "cherry", "amano", "otocinclus", "guppy", "betta", "pleco", "rasbora", "danio", "molly"];
(async () => {
  const tanks = [], log = [];
  for (let i = 0; i < 1000; i++) {
    tanks.push(rec(`Tank ${i}`, { id: `t${i}`, name: `Tank ${i}`, group: i % 2 ? "Fish" : "Shrimp", wcDays: 7, archived: i % 50 === 0,
      livestock: [0, 1, 2].map((k) => ({ name: `${WORDS[(i + k) % 10]} ${k}`, count: 5 + k })),
      plants2: [0, 1, 2].map((k) => ({ id: `p${i}_${k}`, name: `Plant ${WORDS[(i + k + 3) % 10]} ${k}`, ...(k === 2 ? { gone: "2026-11-01" } : {}) })) }));
  }
  const types = ["wc", "note", "feed", "dose", "test"];
  for (let j = 0; j < 20000; j++) {
    const i = j < 3000 ? 7 : j % 1000; // tank 7 holds 3000+ entries (a busy tank over years)
    log.push(lg(`e${j}`, `t${i}`, types[j % 5], (j % 700) + 1, { what: types[j % 5] === "feed" ? "pellets" : "", note: `${WORDS[j % 10]} entry ${j}`, ms: j, ...(types[j % 5] === "wc" ? { pct: 30 } : {}) }));
  }
  const res = {};
  let t0 = Date.now();
  const h = await boot({ tanks, log });
  res.bootIncludingStoreMs = Date.now() - t0;
  res.firstRenderMs = h.firstRenderMs;
  res.tilesRendered = h.R.querySelectorAll("[data-open]").length;
  h.card._modelKey = null; t0 = Date.now(); h.card._render(); res.fullRenderWithModelBuildMs = Date.now() - t0;
  t0 = Date.now(); h.card._render(); res.fullRenderCachedModelMs = Date.now() - t0;
  t0 = Date.now(); h.$("searchbtn").click(); res.openSearchMs = Date.now() - t0;
  const q = h.$("sq");
  const type = (v) => { const a = Date.now(); q.value = v; q.dispatchEvent(new h.w.Event("input", { bubbles: true })); return Date.now() - a; };
  res.keystrokes = {};
  for (const v of ["n", "ne", "neo", "neon", "neon 1", "neon entry", "zzzz", "a"]) res.keystrokes[JSON.stringify(v)] = type(v);
  const S = h.w.ARC.searchModel, m = h.card._model();
  t0 = Date.now(); for (let k = 0; k < 20; k++) S(m, "entry neon"); res.searchModelOnlyMsAvg = (Date.now() - t0) / 20;
  res.modelBuilds = h.card._modelBuilds;
  res.showing = (h.$("sres").textContent.match(/Showing \d+ Of \d+/) || [""])[0];
  // open a log result in the busy tank
  type("entry 2999");
  const el = [...h.$("sres").querySelectorAll("[data-sle]")].find((b) => b.getAttribute("data-sopen") === "u-t7");
  t0 = Date.now(); el.click(); res.openLogResultInBusyTankMs = Date.now() - t0;
  res.busyTankRecentRowsRendered = h.R.querySelectorAll(".logedit").length + " editor, " + h.R.querySelectorAll("#ov [data-edit], #ov .lrow, #ov li").length + " list rows";
  res.popupHtmlKB = Math.round(h.$("ov").innerHTML.length / 1024);
  t0 = Date.now(); h.$("lecancel").click(); res.cancelEditorRerenderMs = Date.now() - t0;
  h.$("close").click(); await tick();
  t0 = Date.now(); [...h.R.querySelectorAll("[data-open]")].find((b) => b.dataset.open === "u-t7").click(); res.normalOpenBusyTankMs = Date.now() - t0;
  h.$("close").click(); await tick();
  t0 = Date.now(); h.card._searchResultsHtml("neon"); res.resultsHtmlOnlyMs = Date.now() - t0;
  const pt = h.card._paramsTxt.bind(h.card); let n = 0; h.card._paramsTxt = (d) => { n++; return pt(d); };
  const fl = h.card._formatLog.bind(h.card); let ft = 0; h.card._formatLog = (l, o) => { const a = Date.now(); const r = fl(l, o); ft += Date.now() - a; return r; };
  h.card._searchResultsHtml("neon"); res.formatLogMsFor50Rows = ft;
  console.log(J(res, null, 2));
  require("fs").writeFileSync(__dirname + "/out/s2_perf.json", J(res, null, 2));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
