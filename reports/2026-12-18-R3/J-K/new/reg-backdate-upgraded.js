// R3: on J's upgraded data (rows frozen at the upgrade), log a backdated Loss / Count dated before a later Count.
// AGENTS: a later Count sets the number ("Count Left As Is (Counted ...)"). Needs J's out/old-phone-files.json
// (run J's build-old.js first; path from J_OUT, default /root/w/r3-J/repro/out). Run: node reg-backdate-upgraded.js
const R = require("./rlib.js");
const { L, P, rows, res, go } = R;
const fs = require("fs"), path = require("path");
const OUTJ = process.env.J_OUT || "/root/w/r3-J/repro/out";
const f = P(fs.readFileSync(path.join(OUTJ, "old-phone-files.json"), "utf8"));
const lists = { tanks: P(f["tanks.json"]), log: P(f["log.json"]), supplies: P(f["supplies.json"] || "[]"), deleted: P(f["deleted.json"] || "[]") };
const out = [];
const tankId = (name) => P(lists.tanks.find((x) => x.summary === name).description).id;
for (const [tank, what, date, type, count, want] of [
  ["Community 75g", "Neon Tetra", "2026-01-10", "loss", 1, 28],   // Count 31 on 2026-03-30 comes later
  ["Community 75g", "Neon Tetra", "2026-01-10", "count", 40, 28],
  ["Shrimp Rack 2", "Blue Dream Shrimp", "2026-02-01", "loss", 2, 31], // Count 47 on 2026-04-19 later
  ["Cichlid 55", "Apistogramma", "2026-06-01", "sale", 2, 43],     // Count 9 on 2026-07-26 later
  ["Guppy Grow-out", "Guppy", "2026-08-01", "loss", 1, 30],       // Count 34 on 2026-10-07 later
  ["Community 75g", "Neon Tetra", "2026-06-01", "loss", 1, 27],   // after the last Count: counts
]) {
  const g = go(lists, L.fishLog, { tank: tankId(tank), type, what, count, date });
  const t = P(g.lists.tanks.find((x) => x.summary === tank).description), n = (t.livestock.find((x) => x.name === what) || {}).count;
  out.push(`${n === want ? "OK   " : "WRONG"} ${tank} / ${what}: ${type} ${count} dated ${date} -> ${n} (want ${want}) · says: ${res(g.r)}`);
}
console.log(out.join("\n"));
fs.writeFileSync(path.join(__dirname, "out/reg-backdate-upgraded.txt"), out.join("\n") + "\n");
