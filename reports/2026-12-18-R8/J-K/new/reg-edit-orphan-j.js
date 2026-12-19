// R3: on J's upgraded data, Edit Entry (date +1 day, or count +1) on every old livestock entry: does a row appear or vanish
// in its tank? Needs J's out/old-phone-files.json (J_OUT, default /root/w/r3-J/repro/out). Run: node reg-edit-orphan-j.js
const R = require("./rlib.js");
const { L, P, J, go } = R;
const fs = require("fs"), path = require("path");
const f = P(fs.readFileSync(path.join(process.env.J_OUT || "/root/w/r3-J/repro/out", "old-phone-files.json"), "utf8"));
const lists = { tanks: P(f["tanks.json"]), log: P(f["log.json"]), supplies: [], deleted: P(f["deleted.json"] || "[]") };
const names = (l, tid) => { const it = l.tanks.find((x) => P(x.description).id === tid); return it ? (P(it.description).livestock || []).map((x) => x.name).join(", ") : "(no tank)"; };
const out = []; let n = 0;
for (const it of lists.log) {
  const e = P(it.description);
  if (!["added", "birth", "loss", "sale", "count"].includes(e.type) || !e.tankId) continue;
  for (const ch of [{ date: new Date(Date.parse(e.date) + 864e5).toISOString().slice(0, 10) }, { count: (Number(e.count) || 0) + 1 }]) {
    if (ch.date && ch.date > "2026-12-18") continue;
    n++;
    const g = go(lists, L.fishEdit, { id: e.id, changes: ch });
    if (!g.r.result.ok) continue;
    const a = names(lists, e.tankId), b = names(g.lists, e.tankId);
    if (a !== b) out.push(`${it.summary} ${J(ch)}: rows [${a}] -> [${b}]`);
  }
}
out.unshift(`${n} edits tried; ${out.length} changed which rows the tank has:`);
console.log(out.join("\n"));
fs.writeFileSync(path.join(__dirname, "out/reg-edit-orphan-j.txt"), out.join("\n") + "\n");
