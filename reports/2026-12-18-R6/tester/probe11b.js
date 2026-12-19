// probe: an old "lots" row whose number before its first Count (fx.from) could only come from a negative start
const { Sim, DAY } = require("./lib11.js");
const T0 = Date.UTC(2026, 10, 1, 15);
// logged out of date order: the Count (fx.from 3) was logged before the Added 5 that is dated earlier
const legacy = { rows: [{ ti: 0, name: "Neon", count: "lots" }, { ti: 1, name: "Guppy", count: 3 }],
  old: [{ ti: 0, name: "Neon", type: "count", what: "Neon", count: 8, off: 10, ts: T0 - 3 * DAY, fx: { row: "Neon", to: 8, from: 3 }, rule: "row" },
        { ti: 0, name: "Neon", type: "added", what: "Neon", count: 5, off: 20, ts: T0 - 2 * DAY, fx: { row: "Neon", to: 13, from: 8 }, rule: "row" }] };
const s = new Sim(); s.setup(T0, legacy);
let now = T0, g = 0;
const go = (a) => { now += 60000; const r = s.act({ ...a, now, gid: ++g }); const bad = s.check(); const row = s.hrow(0, "Neon"); console.log(JSON.stringify(a), r.done, r.res && (r.res.error || r.res.summary || ""), "| code", JSON.stringify(s.codeRaw(0, "Neon")), "oracle", s.textShown(row) ?? s.oracleRow(row), "start", row.base, bad.length ? "BAD " + JSON.stringify(bad) : ""); };
go({ k: "log", type: "count", what: "Neon", count: 20, off: 0, tank: 0 }); // a new Count gives the row a number
go({ k: "log", type: "loss", what: "Neon", count: 7, off: 15, tank: 0 }); // a Loss dated between the old Added and the old Count
console.log(JSON.stringify(s.tank(0).livestock));
