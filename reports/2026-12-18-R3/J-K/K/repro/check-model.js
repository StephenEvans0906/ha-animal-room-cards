// Proves the voice model in lib.js against the 22 recorded Home Assistant (Jinja) results in test/fixtures.
const fs = require("fs"), path = require("path");
const K = require("./lib.js");
const fx = JSON.parse(fs.readFileSync(path.join(K.REPO, "test/fixtures/fishlog-cases.json"), "utf8"));
const ha = fs.readFileSync(path.join(K.REPO, "test/fixtures/fishlog-ha-results.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
const sortObj = (x) => (Array.isArray(x) ? x.map(sortObj) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sortObj(x[k])])) : x);
let bad = 0;
fx.cases.forEach((c, i) => {
  const lists = K.mkLists(fx.tanks);
  const r = K.voice(lists, c, { now: fx.ts, withFx: false });
  const w = ha[i];
  let ok;
  if (!w.ok) ok = !r.result.ok;
  else {
    const nt = r.result.nt ? (({ updated, v, ...rest }) => rest)(r.result.nt) : null;
    const wantNt = w.changed ? w.nt : null;
    ok = r.result.ok && r.result.summary === w.summary && JSON.stringify(sortObj(r.result.entry)) === JSON.stringify(sortObj(w.entry)) && r.result.changed === w.changed && JSON.stringify(sortObj(nt)) === JSON.stringify(sortObj(wantNt));
  }
  if (!ok) { bad++; console.log("MISMATCH case", i, JSON.stringify(c), JSON.stringify(r.result)); }
});
console.log(`voice model vs recorded Jinja: ${fx.cases.length - bad}/${fx.cases.length} match`);
process.exit(bad ? 1 : 0);
