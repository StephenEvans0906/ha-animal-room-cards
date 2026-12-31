const F = require("./fuzz.js"), E = require("../engine.js"), fs = require("fs");
(async () => {
  const x = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const S = await F.runTrace(x.seed, x.trace, { keepOpen: true });
  console.log(S.fail && S.fail.fails.map((f) => f.msg));
  console.log(S.log.slice(-4).join("\n"));
  const L = S.h.files["fishroom/log.json"]; console.log((L ? JSON.parse(L) : []).map((y) => y.summary + " :: " + y.description).filter((s) => /Sold|Bought|Traded/.test(s)).join("\n"));
  process.exit(0);
})();
