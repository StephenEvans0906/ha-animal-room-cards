// R8 probe: a row removed on one side while the other side logs on it, through the real sync (lib13 Sim + run13 play)
process.env.SYNC = "1";
const { play, describe } = require("./run13.js");
const T0 = Date.UTC(2026, 10, 1, 15), H = 3600000;
let g = 0, now = T0;
const A = (o) => ({ gid: ++g, now: (now += H), tank: 1, ...o });
const cases = {
  // Added today on the phone after HA removed the row: the phone's record is the newer one
  A: () => [A({ k: "log", type: "added", what: "Guppy", count: 3, off: 0 }), A({ k: "log", type: "added", what: "Otocinclus", count: 2, off: 0 }), A({ k: "fork" }),
    A({ k: "etank", op: "remove", what: "Otocinclus", side: 1 }), A({ k: "log", type: "added", what: "Otocinclus", count: 1, off: 0, side: 0 }), A({ k: "merge" })],
  // the same, then HA changes the tank again (its record is now the newer one)
  B: () => [A({ k: "log", type: "added", what: "Guppy", count: 3, off: 0 }), A({ k: "log", type: "added", what: "Otocinclus", count: 2, off: 0 }), A({ k: "fork" }),
    A({ k: "etank", op: "remove", what: "Otocinclus", side: 1 }), A({ k: "log", type: "added", what: "Otocinclus", count: 1, off: 0, side: 0 }),
    A({ k: "etank", op: "count", what: "Guppy", count: 7, side: 1 }), A({ k: "merge" })],
  // a Count logged on the phone before HA's removal, then an Added after it: kept, counted from the entries since alone?
  C: () => [A({ k: "log", type: "added", what: "Otocinclus", count: 2, off: 0 }), A({ k: "fork" }),
    A({ k: "log", type: "count", what: "Otocinclus", count: 9, off: 0, side: 0 }), A({ k: "etank", op: "remove", what: "Otocinclus", side: 1 }),
    A({ k: "log", type: "added", what: "Otocinclus", count: 1, off: 0, side: 0 }), A({ k: "merge" })],
  // B with the sides swapped: the phone removes, HA logs the Added, then the phone changes the tank again
  D: () => [A({ k: "log", type: "added", what: "Guppy", count: 3, off: 0 }), A({ k: "log", type: "added", what: "Otocinclus", count: 2, off: 0 }), A({ k: "fork" }),
    A({ k: "etank", op: "remove", what: "Otocinclus", side: 0 }), A({ k: "log", type: "added", what: "Otocinclus", count: 1, off: 0, side: 1 }),
    A({ k: "etank", op: "count", what: "Guppy", count: 7, side: 0 }), A({ k: "merge" })],
  // a rename on HA only, the phone logs on the old name, then the phone's record is newer: the rename stays (R7 item 1)
  E: () => [A({ k: "log", type: "added", what: "Guppy", count: 3, off: 0 }), A({ k: "fork" }),
    A({ k: "etank", op: "rename", what: "Guppy", side: 1 }), A({ k: "log", type: "loss", what: "Guppy", count: 1, off: 0, side: 0 }), A({ k: "merge" })],
};
for (const k of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(cases)) {
  g = 0; now = T0; const acts = [{ k: "setup", legacy: null }].concat(cases[k]());
  const m = play(acts);
  console.log(`case ${k}:\n  ${describe(acts).join("\n  ")}\n  => ${m ? JSON.stringify(m.bad) : "clean"}`);
  const s = m ? m.sim : null;
  if (!m) { const { Sim } = require("./lib13.js"); const s2 = new Sim(); s2.setup(T0, null); for (const a of acts.slice(1)) s2.act(a); console.log("  rows:", JSON.stringify(s2.tank(1).livestock.map((x) => [x.name, x.count]))); }
  else console.log("  rows:", JSON.stringify(s.tank(1).livestock.map((x) => [x.name, x.count])));
}
