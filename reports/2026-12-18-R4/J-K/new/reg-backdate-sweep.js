// R3: on J's upgraded data, for every row and every Count in its history, log Loss 1 dated the day before that Count
// (enough animals assumed). A later Count sets the number, so the row's number must not move (AGENTS: "Count Left As Is").
// Needs J's out/old-phone-files.json (J_OUT, default /root/w/r3-J/repro/out). Run: node reg-backdate-sweep.js
const R = require("./rlib.js");
const { L, P, J, go } = R;
const fs = require("fs"), path = require("path");
const f = P(fs.readFileSync(path.join(process.env.J_OUT || "/root/w/r3-J/repro/out", "old-phone-files.json"), "utf8"));
const lists = { tanks: P(f["tanks.json"]), log: P(f["log.json"]), supplies: [], deleted: P(f["deleted.json"] || "[]") };
const logs = lists.log.map((x) => P(x.description));
let tried = 0, refused = 0; const wrong = [];
for (const ti of lists.tanks) {
  const t = P(ti.description);
  for (const row of t.livestock || []) {
    if (typeof row.count !== "number") continue;
    const key = (s) => String(s || "").toLowerCase();
    const counts = logs.filter((o) => o.type === "count" && o.tankId === t.id && (key(o.what) === key(row.name) || key(row.name).startsWith(key(o.what).replace(/s$/, ""))));
    for (const c of counts) {
      const d = new Date(Date.parse(c.date) - 864e5).toISOString().slice(0, 10);
      tried++;
      const g = go(lists, L.fishLog, { tank: t.id, type: "loss", what: row.name, count: 1, date: d });
      if (!g.r.result.ok) { refused++; continue; }
      const n = (P(g.lists.tanks.find((x) => x.uid === ti.uid).description).livestock.find((x) => x.name === row.name) || {}).count;
      if (n !== row.count) wrong.push(`${t.name} / ${row.name}: Loss 1 dated ${d} (Count ${c.count} on ${c.date} later): ${row.count} -> ${n}${g.r.result.note ? " · note: " + g.r.result.note : ""}`);
    }
  }
}
const out = [`${tried} backdated Losses tried, ${refused} refused (Only N), ${wrong.length} moved a number a later Count sets:`, ...wrong];
console.log(out.join("\n"));
fs.writeFileSync(path.join(__dirname, "out/reg-backdate-sweep.txt"), out.join("\n") + "\n");
