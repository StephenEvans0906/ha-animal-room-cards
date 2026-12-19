// R9 probe (cases F, G: "lots" typed again keeps the earlier text period, base.textHist). R8 probe: a row removed on one side while the other side logs on it, through the real sync (lib13 Sim + run13 play)
process.env.SYNC = "1";
const { play, describe } = require("./run14.js");
const T0 = Date.UTC(2026, 10, 1, 15), H = 3600000;
let g = 0, now = T0;
const A = (o, dt) => ({ gid: ++g, now: (now += dt || H), tank: 1, ...o });
const D = 86400000;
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
  // R9: text, Sale 50 (saved), Count 60, text again, then Edit Entry of the first Sale (test71 check 20's shape)
  F: () => [A({ k: "log", type: "added", what: "Guppy", count: 3, off: 0 }), A({ k: "etank", op: "text", what: "Guppy" }),
    A({ k: "log", type: "sale", what: "Guppy", count: 50, off: 0 }), A({ k: "log", type: "count", what: "Guppy", count: 60, off: 0 }),
    A({ k: "etank", op: "text", what: "Guppy" }), A({ k: "eentry", ref: 3, which: 0, f: "count", v: 46 })],
  // R9: the same over days; after the second "lots", a Sale backdated into the first text period (before the Count that ended it)
  G: () => [A({ k: "log", type: "added", what: "Guppy", count: 3, off: 0 }), A({ k: "etank", op: "text", what: "Guppy" }, D),
    A({ k: "log", type: "sale", what: "Guppy", count: 50, off: 0 }, D), A({ k: "log", type: "count", what: "Guppy", count: 60, off: 0 }, D),
    A({ k: "etank", op: "text", what: "Guppy" }, D), A({ k: "log", type: "sale", what: "Guppy", count: 70, off: 3 }, D)],
  // R9: Edit Entry changes only the type of an old Count (logged with fx {tank}, the row set by hand) to Added, before the row
  // has a base: a second row of the same name and id is made (fishlogic.js fishEdit). Older data: B Guppy 12, old Count 12.
  H: () => [A({ k: "eentry", ref: 10001, which: 0, f: "type", v: "added" })],
  // R9: the same old Count (the row was 20 before it) changed to a Sale of 12 before the row has a base: refused "No Guppy In
  // Tank B" although Guppy is there (by either reading of AGENTS.md the edit is saved)
  I: () => [A({ k: "eentry", ref: 10001, which: 0, f: "type", v: "sale" })],
};
const LEG = { H: { rows: [{ ti: 0, name: "Neon", count: 0 }, { ti: 1, name: "Guppy", count: 12 }], old: [{ ti: 1, name: "Guppy", what: "Guppy", type: "count", count: 12, off: 4, style: "hand", note: "Changed in Edit Tank (was 4)", fx: {}, rule: "fxtank", ts: T0 - 4 * 86400000 }] } };
LEG.I = JSON.parse(JSON.stringify(LEG.H)); LEG.I.old[0].note = "Changed in Edit Tank (was 20)";
for (const k of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(cases)) {
  g = 0; now = T0; const acts = [{ k: "setup", legacy: LEG[k] || null }].concat(cases[k]());
  const m = play(acts);
  if (k === "I") { const { Sim } = require("./lib14.js"); const s3 = new Sim(); s3.setup(T0, LEG.I); const r = s3.act(acts[1]); console.log("  case I edit:", r.done, r.res && r.res.error); }
  console.log(`case ${k}:\n  ${describe(acts).join("\n  ")}\n  => ${m ? JSON.stringify(m.bad) : "clean"}`);
  const s = m ? m.sim : null;
  if (!m) { const { Sim } = require("./lib14.js"); const s2 = new Sim(); s2.setup(T0, LEG[k] || null); for (const a of acts.slice(1)) s2.act(a); console.log("  rows:", JSON.stringify(s2.tank(1).livestock.map((x) => [x.name, x.count]))); }
  else console.log("  rows:", JSON.stringify(s.tank(1).livestock.map((x) => [x.name, x.count])));
}
