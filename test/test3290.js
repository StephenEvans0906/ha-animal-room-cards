// R6 #13 (one reader per value, Reptiles card vs Corkbark): the card's RR readers are a copy of apps/reptile/www/rmodel.js
// readNum / readRange / readDate / readDays / readExpiry / sexOf (that file isn't in the dashboard bundle). Both are run
// on the same old values and must agree; and the card's model reads every old value through them (source guard).
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
const M = require(path.join(root, "apps/reptile/www/rmodel.js"));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } };
const src = fs.readFileSync(path.join(root, "cards/reptile-room-card.js"), "utf8");
// the RR block, run on its own (it only needs realDate from shared.js)
const block = src.slice(src.indexOf("const RR = (() => {"), src.indexOf("// text that is only another record's junk"));
ok(block.length > 500, "RR block found");
const ctx = { realDate: M.realDate }; vm.createContext(ctx); vm.runInContext(block + "\nthis.RR = RR;", ctx);
const RR = ctx.RR;
const VALUES = ["", " ", "7", "7 days", "every 10 days", "10-14", "2 weeks", "1 week", "weekly", "Daily", "monthly", "every other week", "10 days", "6 months", "1 month", "every 2 weeks", "Every Other Day", "quarterly", "3 wks", "2 mos", "1 year", "6-12 months", "monthly.", "abc", "3,5", "1,250", "1,250.50", "$12", "$ 12", "30g", "52 g", "60%", "84°F", "88-90°F warm hide", "84-88", "10-15%", "55 to 65%", "90-80", "0x10", "1e3", "1 5", "-3", "0.5", "~20", "about 40", "2 bags", "1.5 bags",
  "2026-12-18", "2026-12-18T10:00:00", "2026-12-5", "2026/12/20", "12/20/2026", "1/5/2026", "Dec 21, 2026", "December 21 2026", "21 Dec 2026", "Spring 2024", "2024", "12/26", "2026-02-30", "13/40/2025", "06/2027", "Jan 2027", "2027-06", "13/2027",
  "male", "Male", "M", "F", "female", "0.1", "1.0", "0.0.1", "unsexed", "Mael", "🐍", "probably female", "Unknown", null, undefined, 7, 0, -1, 12.5, NaN, Infinity, [], {}, ["10", "15"], [10, 15], [15, 10], ["84°F", "88°F"], ["a", 1], true];
const J = (x) => JSON.stringify(x === undefined ? "undef" : x);
for (const v of VALUES) {
  for (const f of ["readNum", "readRange", "readDate", "readDays", "readExpiry", "sexOf"]) {
    let a, b; try { a = M[f](v); } catch (e) { a = "throws"; } try { b = RR[f](v); } catch (e) { b = "throws"; }
    ok(J(a) === J(b), `${f}(${J(v)}): Corkbark ${J(a)} · card ${J(b)}`);
  }
  // a target as Corkbark's cleanAnimal reads one (rmodel.js: readRange, else one number)
  const cork = Array.isArray(v) ? M.readRange(v) : M.readRange(v) || (typeof v === "string" && M.num(v) != null ? [M.num(v), M.num(v)] : null);
  ok(J(cork) === J(RR.tgtOf(v)), `tgtOf(${J(v)}): Corkbark ${J(cork)} · card ${J(RR.tgtOf(v))}`);
}
// the card's model reads old values only through RR (no bare YYYY-MM-DD check on a log date, gear last, care start or
// quarantine; no plain-number read of Feeds Every or care)
const model = src.slice(src.indexOf("const cleanAnimal ="), src.indexOf("  _modelRest("));
ok(!/d\.date = realDate\(d\.date\)/.test(src), "cleanRLog reads other date shapes (RR.readDate)");
ok(/RR\.readDays\(a\.feedDays\)/.test(model), "Feeds Every read with RR.readDays");
ok(!/realDate\(g\.last\)/.test(model) && !/realDate\(careSet/.test(model), "gear Last / care start read with RR.readDate");
ok(!/realDate\(a\.qSince\)/.test(src), "Quarantine Since read with RR.readDate");
ok(/RR\.readRange\(a\.preyPct\)/.test(model) && /RR\.tgtOf\(/.test(model), "Prey % and targets read like Corkbark");
console.log(fails ? `test3290: ${fails} FAILED` : "test3290: all passed");
process.exit(fails ? 1 : 0);
