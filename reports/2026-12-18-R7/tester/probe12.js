// probe12 (R6 blocker 2, through the real sync.js): an old row touched only on Home Assistant (its base made there by a delete), then the phone changes another row of the same tank (its newer tank record wins the sync)
const { Sim, DAY } = require("./lib12.js");
const T0 = Date.UTC(2026, 10, 1, 15);
const mode = process.argv[2] || "after";
const legacy = { rows: [{ ti: 0, name: "Neon", count: 10 }, { ti: 0, name: "Cherry Shrimp", count: 4 }, { ti: 1, name: "Guppy", count: 3 }],
  old: mode === "after"
    ? [{ ti: 0, name: "Neon", type: "count", what: "Neon", count: 5, off: 30, ts: T0 - 30 * DAY, fx: { row: "Neon", to: 5, from: 2 }, rule: "row" },
       { ti: 0, name: "Neon", type: "added", what: "Neon", count: 5, off: 20, ts: T0 - 20 * DAY, fx: { row: "Neon", to: 10, from: 5 }, rule: "row" }]
    : [{ ti: 0, name: "Neon", type: "added", what: "Neon", count: 5, off: 20, ts: T0 - 20 * DAY, fx: { row: "Neon", to: 10, from: 5 }, rule: "row" }] };
const s = new Sim(); s.setup(T0, legacy);
let now = T0, g = 0;
const go = (a) => { now += 60000; const r = s.act({ ...a, now, gid: ++g }); const bad = s.check(); console.log(JSON.stringify(a), r.done, r.res && (r.res.error || r.res.summary || ""), "| Neon code", JSON.stringify(s.codeRaw(0, "Neon")), "oracle", s.oracleRow(s.hrow(0, "Neon")), bad.length ? "BAD " + JSON.stringify(bad) : ""); };
go({ k: "fork" });
go({ k: "del", ref: 10002, side: 1, tank: 0 }); // HA deletes the old Added 5 (Neon row gets its base on HA)
go({ k: "log", type: "added", what: "Cherry Shrimp", count: 1, off: 0, tank: 0, side: 0 }); // phone changes the same tank later
go({ k: "merge" });
console.log(JSON.stringify(s.tank(0).livestock));
