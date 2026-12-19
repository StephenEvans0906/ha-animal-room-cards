// R3: impossible dates (2026-02-30) through every fish script. Run: node reg-dates.js   (REPO env)
const R = require("./rlib.js");
const { L, J, P, ent, mk, rows, res, go } = R;
const out = [];
const base = mk([{ id: "t", name: "T", livestock: [{ name: "Neon", count: 10 }] }, { id: "u", name: "U", livestock: [] }],
  [ent("t", "added", "Neon", 10, "2026-01-05"), ent("t", "loss", "Neon", 1, "2026-02-30", { source: "ha", note: "voice wrote an impossible date" })]);
// the last entry: as voice can write it; fix the count back to 10 (voice took 1 off)
{ const t = P(base.tanks[0].description); t.livestock[0].count = 9; base.tanks[0].description = J(t); }
const [okId, badId] = base.log.map((x) => P(x.description).id);
for (const [label, fn, args, wantOk] of [
  ["fish_log Loss dated 2026-02-30", L.fishLog, { tank: "t", type: "loss", what: "Neon", count: 1, date: "2026-02-30" }, false],
  ["fish_log Loss dated 2026-02-29 (not a leap year)", L.fishLog, { tank: "t", type: "loss", what: "Neon", count: 1, date: "2026-02-29" }, false],
  ["fish_log Note dated 2026-04-31", L.fishLog, { tank: "t", type: "note", note: "x", date: "2026-04-31" }, false],
  ["fish_log Water change dated 2026-13-01", L.fishLog, { tank: "t", type: "wc", pct: 20, date: "2026-13-01" }, false],
  ["fish_log Loss dated 2028-02-29 (leap year)", L.fishLog, { tank: "t", type: "loss", what: "Neon", count: 1, date: "2028-02-29" }, true],
  ["fish_edit date -> 2026-02-30", L.fishEdit, { id: okId, changes: { date: "2026-02-30" } }, false],
  ["fish_move dated 2026-02-30", L.fishMove, { from: "t", to: "u", what: "Neon", count: 2, date: "2026-02-30" }, false],
  ["fish_edit the voice entry dated 2026-02-30: date -> 2026-02-28", L.fishEdit, { id: badId, changes: { date: "2026-02-28" } }, true],
  ["fish_edit the voice entry dated 2026-02-30: count only", L.fishEdit, { id: badId, changes: { count: 2 } }, true],
  ["fish_log_remove the voice entry dated 2026-02-30", L.fishLogRemove, { id: badId }, true],
]) {
  const g = go(base, fn, args);
  out.push(`${g.r.result.ok === wantOk ? "OK   " : "WRONG"} ${label}: ${res(g.r)} -> ${rows(g.lists, "t")}`);
}
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/reg-dates.txt"), out.join("\n") + "\n");
