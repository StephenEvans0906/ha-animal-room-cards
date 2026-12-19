// R5: a row with a kept difference (base.off > 0): taking every animal it shows leaves animals behind.
// J's data (Cardinal Tetra off +1, Corydoras off +2) and a small case. Run: node r5-off-clamp.js   (REPO env)
const path = require("path"), fs = require("fs");
const REPO = process.env.REPO || "/root/w/c2-J";
process.env.TZ = "America/Phoenix";
const L = require(path.join(REPO, "app/www/fishlogic.js"));
const R = require("../new/rlib.js");
const out = [];
const cnt = (lists, tid, name) => (JSON.parse(lists.tanks.find((x) => JSON.parse(x.description).id === tid).description).livestock.find((x) => x.name === name) || {}).count;
const files = JSON.parse(fs.readFileSync(path.join(__dirname, "../repro/out/old-phone-files.json"), "utf8"));
const J0 = { tanks: JSON.parse(files["tanks.json"]), log: JSON.parse(files["log.json"]), supplies: JSON.parse(files["supplies.json"]), deleted: JSON.parse(files["deleted.json"]) };
let T0 = Date.now() + 60000; const goNow = (lists, fn, args) => { const l = R.clone(lists); const r = fn(l, args, { now: (T0 += 1000), tz: R.TZ }); if (r.result.ok) R.apply(l, r.ops); return { lists: l, r }; };
const tid = (name) => JSON.parse(J0.tanks.find((x) => x.summary === name).description).id;
for (const [tank, row, type] of [["Community 75g", "Cardinal Tetra", "sale"], ["Community 75g", "Corydoras", "loss"], ["Shrimp Rack 2", "Blue Dream Shrimp", "sale"]]) {
  const t = tid(tank), n = cnt(J0, t, row);
  const g = goNow(J0, L.fishLog, { tank: t, type, what: row, count: n, price: 1 });
  out.push(`${cnt(g.lists, t, row) === 0 ? "OK   " : "WRONG"} J ${tank} / ${row}: shows ${n}, ${type} ${n} -> ${JSON.stringify(cnt(g.lists, t, row))} (want 0) · ${R.res(g.r)}`);
  if (cnt(g.lists, t, row) !== 0) { const g2 = goNow(g.lists, L.fishLog, { tank: t, type, what: row, count: 1, price: 1 }); out.push(`      then ${type} 1 more: ${R.res(g2.r)} -> ${JSON.stringify(cnt(g2.lists, t, row))}`); }
}
// small: Neon 20, old log Added 10, Count 8, Added 5 (log explains 13): Loss 20 today
{ const lg = [R.ent("t", "added", "Neon", 10, "2026-01-01"), R.ent("t", "count", "Neon", 8, "2026-02-01"), R.ent("t", "added", "Neon", 5, "2026-03-01")];
  const l = R.mk([{ id: "t", name: "T", livestock: [{ name: "Neon", count: 20 }] }], lg);
  const g = R.go(l, L.fishLog, { tank: "t", type: "loss", what: "Neon", count: 20 });
  out.push(`${cnt(g.lists, "t", "Neon") === 0 ? "OK   " : "WRONG"} Neon 20 (log explains 13): Loss 20 -> ${JSON.stringify(cnt(g.lists, "t", "Neon"))} (want 0) · ${R.res(g.r)}`);
  const g2 = R.go(l, L.fishLog, { tank: "t", type: "loss", what: "Neon", count: 15 });
  out.push(`${cnt(g2.lists, "t", "Neon") === 5 ? "OK   " : "WRONG"} same row: Loss 15 -> ${JSON.stringify(cnt(g2.lists, "t", "Neon"))} (want 5)`);
  // a Count 0 today does reset it
  const g3 = R.go(l, L.fishLog, { tank: "t", type: "count", what: "Neon", count: 0 });
  out.push(`${cnt(g3.lists, "t", "Neon") === 0 ? "OK   " : "WRONG"} same row: Count 0 -> ${JSON.stringify(cnt(g3.lists, "t", "Neon"))} (want 0)`); }
console.log(out.join("\n")); fs.writeFileSync(path.join(__dirname, "out/r5-off-clamp.txt"), out.join("\n") + "\n");
