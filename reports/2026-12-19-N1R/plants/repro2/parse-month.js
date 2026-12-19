// N1R: a sentence that ends with a month abbreviation and a period ("planted early Nov.") now swallows the next item,
// new code vs the parser at 6df3647. Run: node parse-month.js
const path = require("path"), fs = require("fs");
const L = require("./lib.js");
const { JSDOM } = require(path.join(L.REPO, "node_modules/jsdom"));
const NOTES = ["Front: Monte Carlo planted early Nov. Back: Rotala, Ludwigia", "Ludwigia added Oct. Rotala, Java fern", "Bought in Oct. Rotala grows fast. Ludwigia"];
(async () => {
  const h = await L.boot({ tanks: [] }); const now = h.w.__T.parsePlantNote;
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  dom.window.eval(fs.readFileSync("/root/w/n1r-A/old6df/shared.js", "utf8"));
  dom.window.eval(fs.readFileSync("/root/w/n1r-A/old6df/animal-room-cards.js", "utf8").replace("window.ARC.searchModel = searchModel;", "window.ARC.searchModel = searchModel; window.__T = { parsePlantNote };"));
  const old = dom.window.__T.parsePlantNote;
  const f = (pp, n) => JSON.stringify(pp(n).map((p) => [p.name, p.cells.join(""), p.note || ""]));
  for (const n of NOTES) console.log(`${JSON.stringify(n)}\n   7d3005c: ${f(now, n)}\n   6df3647: ${f(old, n)}`);
  process.exit(0);
})();
