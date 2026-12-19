// R9: R8 blocker 2 and R8 item 2 through the real sync.js (planSync + the app's fish_recount with rows/gone/goneAt +
// follow-up sync). A row removed on one side ("remover") while the other side logs on it; both removers, both winners.
// Then: a second sync changes nothing, and later logs on that row on each side keep counting.
// Run: node r9-gone.js   (REPO env)
const R = require("./lib9.js");
const { L, S, J, P, mk, clone, tankOf, sync, runIn, rowsOf, goneOf, editTank } = R;
const out = [];
const say = (label, got, want) => out.push(`${got === want ? "OK   " : "WRONG"} ${label}: ${got}${got === want ? "" : `   (want ${want})`}`);
const start = () => { const l = mk([{ id: "t", name: "T", livestock: [] }], []);
  runIn(l, L.fishLog, { tank: "t", type: "added", what: "Guppy", count: 3, date: "2026-11-01" });
  runIn(l, L.fishLog, { tank: "t", type: "added", what: "Otocinclus", count: 2, date: "2026-11-01" });
  return l; };
const both = (s) => { const p = rowsOf(s.phone), h = rowsOf(s.ha); return p === h ? p : `phone ${p} | ha ${h}`; };
const OT = { tank: "t", what: "Otocinclus" };
// pre: what the logger side logs before the removal; post: what it logs after; winner: "remover" | "logger"
function run(label, remover, { pre = [], post = [], rpre = [], winner }, want, later) {
  const logger = remover === "phone" ? "ha" : "phone";
  const l = start(), s = { phone: clone(l), ha: clone(l) }; let b = S.baseOf(s.phone);
  for (const a of rpre) runIn(s[remover], L.fishLog, { ...OT, ...a });
  for (const a of pre) runIn(s[logger], L.fishLog, { ...OT, ...a });
  editTank(s[remover], (rs) => rs.filter((x) => x.name !== "Otocinclus"));
  const rs = post.map((a) => runIn(s[logger], L.fishLog, { ...OT, ...a }).result);
  // Edit Tank Guppy = 7 as the card does it: the save, then a Count "Changed in Edit Tank" (that tank record is the newer one)
  const w = s[winner === "remover" ? remover : logger];
  editTank(w, (rs2) => rs2.map((x) => (x.name === "Guppy" ? { ...x, count: 7 } : x)));
  runIn(w, L.fishLog, { tank: "t", what: "Guppy", type: "count", count: 7, note: "Changed in Edit Tank (was 3)" });
  const sy = sync(s.phone, s.ha, b); b = sy.base;
  const tag = `${remover} removes, ${logger} logs, ${winner === "remover" ? remover : logger} record wins`;
  say(`${label} [${tag}]`, both(s), want);
  out.push(`      post ${J(rs.map((r) => (r.ok ? "ok" : r.error)))} · toast ${J(sy.notes)} · gone rid on phone [${goneOf(s.phone)}] ha [${goneOf(s.ha)}]`);
  const again = S.planSync({ phone: s.phone, ha: s.ha, base: b, now: R.tick() });
  say(`${label}   second sync changes nothing`, String(again.phoneOps.length + again.haOps.length), "0");
  if (later && want.includes("Otocinclus")) {
    runIn(s.ha, L.fishLog, { ...OT, type: "loss", count: 1 }); b = sync(s.phone, s.ha, b).base;
    runIn(s.phone, L.fishLog, { ...OT, type: "added", count: 2 }); b = sync(s.phone, s.ha, b).base;
    runIn(s.ha, L.fishLog, { tank: "t", what: "Guppy", type: "loss", count: 1 }); b = sync(s.phone, s.ha, b).base;
    say(`${label}   then ha Loss 1, phone Added 2 on it (and a Guppy Loss), synced each time`, both(s), later);
  }
}
for (const remover of ["phone", "ha"]) for (const winner of ["remover", "logger"]) {
  const g = winner === "remover" ? 7 : 7;
  run("G1 Added 1 after the removal", remover, { post: [{ type: "added", count: 1 }], winner }, `Guppy ${g}, Otocinclus 1`, `Guppy ${g - 1}, Otocinclus 2`);
  run("G2 Count 5 after the removal", remover, { post: [{ type: "count", count: 5 }], winner }, `Guppy ${g}, Otocinclus 5`, `Guppy ${g - 1}, Otocinclus 6`);
  run("G3 Loss 1 only after the removal (stays removed)", remover, { post: [{ type: "loss", count: 1 }], winner }, `Guppy ${g}`);
  run("G4 Sale 1 only after the removal (stays removed)", remover, { post: [{ type: "sale", count: 1, price: 1 }], winner }, `Guppy ${g}`);
  run("G5 Added 1 dated 2026-11-15 (before the removal), logged after it", remover, { post: [{ type: "added", count: 1, date: "2026-11-15" }], winner }, `Guppy ${g}, Otocinclus 1`);
  run("G6 Added 4 logged before the removal (stays removed)", remover, { pre: [{ type: "added", count: 4 }], winner }, `Guppy ${g}`);
  run("G7 (item 2) logger Count 9 before the removal, Added 1 after", remover, { pre: [{ type: "count", count: 9 }], post: [{ type: "added", count: 1 }], winner }, `Guppy ${g}, Otocinclus 1`);
  run("G8 (item 2) remover Added 4 before removing, logger Added 1 after", remover, { rpre: [{ type: "added", count: 4 }], post: [{ type: "added", count: 1 }], winner }, `Guppy ${g}, Otocinclus 1`);
  run("G9 Loss 1 then Added 3 after the removal", remover, { post: [{ type: "loss", count: 1 }, { type: "added", count: 3 }], winner }, `Guppy ${g}, Otocinclus 3`);
}
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r9-gone.txt"), out.join("\n") + "\n");
