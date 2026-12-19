// R5: entries that recorded fx {tank} with no row (not a Count) change no row; old voice entries (source "ha") use only the
// voice rule. Run: node r5-fx.js   (REPO env)
const R = require("../new/rlib.js");
const { L, S, J, P, ent, mk, res, go, clone, sync, runIn, tankOf } = R;
const out = [];
const c = (l, name) => { const r = tankOf(l, "t").livestock.find((x) => x.name === name); return r ? r.count : "none"; };
const say = (label, got, want, extra = "") => out.push(`${J(got) === J(want) ? "OK   " : "WRONG"} ${label}: ${J(got)}${J(got) === J(want) ? "" : `   (want ${J(want)})`}${extra ? "\n      " + extra : ""}`);
const last = (l) => P(l.log[l.log.length - 1].description);
const T = (rows) => [{ id: "t", name: "T", livestock: rows }];
// 1 a Sale on a "lots" row today writes fx {tank} (the number stayed "lots"); a Count logged after it but dated yesterday
{ const l = mk(T([{ name: "Cherry Shrimp", count: "lots" }, { name: "Otto", count: 3 }]), [ent("t", "added", "Cherry Shrimp", 20, "2026-10-01")]);
  let g = go(l, L.fishLog, { tank: "t", type: "sale", what: "Cherry Shrimp", count: 5, price: 1 }); const fx = last(g.lists).fx;
  g = go(g.lists, L.fishLog, { tank: "t", type: "count", what: "Cherry Shrimp", count: 40, date: "2026-12-17" });
  say("'lots' row: Sale 5 today (fx " + J(fx) + "), then Count 40 dated yesterday", c(g.lists, "Cherry Shrimp"), 35, res(g.r)); }
// 2 a Birth on a row with no number writes fx {tank}; a Count logged after it, dated before it
{ const l = mk(T([{ name: "Moss Shrimp", count: null }, { name: "Otto", count: 3 }]), []);
  let g = go(l, L.fishLog, { tank: "t", type: "birth", what: "Moss Shrimp", count: 4 }); const fx = last(g.lists).fx;
  g = go(g.lists, L.fishLog, { tank: "t", type: "count", what: "Moss Shrimp", count: 10, date: "2026-12-17" });
  say("no-number row: Birth 4 today (fx " + J(fx) + "), then Count 10 dated yesterday", c(g.lists, "Moss Shrimp"), 14, res(g.r)); }
// 3 a Count that found the number right (fx {tank}) is still that row's Count
{ const l = mk(T([{ name: "Otto", count: 3 }, { name: "Neon", count: 10 }]), [ent("t", "added", "Otto", 3, "2026-10-01")]);
  let g = go(l, L.fishLog, { tank: "t", type: "count", what: "Otto", count: 3 }); const id = last(g.lists).id, fx = last(g.lists).fx;
  g = go(g.lists, L.fishLog, { tank: "t", type: "loss", what: "Otto", count: 1 });
  const g2 = go(g.lists, L.fishEdit, { id, changes: { count: 5 } }); say("Count 3 that matched (fx " + J(fx) + "), Loss 1, edit the Count to 5", c(g2.lists, "Otto"), 4, res(g2.r));
  const g3 = go(g.lists, L.fishLog, { tank: "t", type: "added", what: "Otto", count: 2, date: "2026-11-01" }); say("  or Added 2 dated before that Count", c(g3.lists, "Otto"), 2, res(g3.r)); }
// 4 an old app entry with fx {tank} (it changed nothing then): delete and edit change nothing
{ const lg = [ent("t", "added", "Neon", 10, "2026-10-01"), ent("t", "loss", "Neon", 2, "2026-11-01", { fx: { tank: "t" } })];
  const l = mk(T([{ name: "Neon", count: 10 }, { name: "Otto", count: 3 }]), lg);
  const g = go(l, L.fishLogRemove, { id: lg[1].id }); say("old app Loss 2 with fx {tank}: delete", c(g.lists, "Neon"), 10, res(g.r));
  const g2 = go(l, L.fishEdit, { id: lg[1].id, changes: { count: 3 } }); say("  edit its count 2 -> 3", c(g2.lists, "Neon"), 10, res(g2.r));
  const g3 = go(l, L.fishEdit, { id: lg[1].id, changes: { what: "Otto" } }); say("  edit its animal to Otto (a new animal: counts there)", `${c(g3.lists, "Neon")} / ${c(g3.lists, "Otto")}`, "10 / 1", res(g3.r)); }
// 5 old voice entries (source ha, no fx) on a one-row tank: a word voice didn't match, and no word at all
for (const [label, extra] of [["word 'guppies'", { what: "guppies" }], ["no word", {}]]) {
  const lg = [ent("t", "added", "Blue Dream Shrimp", 30, "2026-10-01"), { ...ent("t", "sale", undefined, 2, "2026-11-01", { source: "ha", price: 6, cat: "Other" }), ...extra }];
  if (!extra.what) delete lg[1].what;
  const l = mk(T([{ name: "Blue Dream Shrimp", count: 28 }]), lg);
  const g = go(l, L.fishLogRemove, { id: lg[1].id }); say(`old voice Sale 2 (${label}) on a one-row tank, voice took it from the row: delete`, c(g.lists, "Blue Dream Shrimp"), 30, res(g.r));
  const g1 = go(l, L.fishLog, { tank: "t", type: "loss", what: "Blue Dream Shrimp", count: 1 });
  const g2 = go(g1.lists, L.fishLogRemove, { id: lg[1].id }); say(`  app Loss 1 first, then delete`, c(g2.lists, "Blue Dream Shrimp"), 29, res(g2.r));
}
// 6 old voice entry with a word voice didn't match, two rows: an app Count logged before it in time but dated after: nothing
{ const lg = [ent("t", "added", "Neon Tetra", 20, "2026-10-01"), ent("t", "loss", "neons", 2, "2026-11-01", { source: "ha" })];
  const l = mk(T([{ name: "Neon Tetra", count: 20 }, { name: "Otto", count: 3 }]), lg);
  const g = go(l, L.fishLog, { tank: "t", type: "loss", what: "Neon Tetra", count: 1, date: "2026-10-15" }); say("old voice 'neons' (matched nothing), app Loss 1 dated 2026-10-15", c(g.lists, "Neon Tetra"), 19, res(g.r));
  const g2 = go(l, L.fishEdit, { id: lg[1].id, changes: { what: "Neon Tetra" } }); say("  Edit Entry: its animal 'neons' -> 'Neon Tetra' (now counts there)", c(g2.lists, "Neon Tetra"), 18, res(g2.r)); }
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r5-fx.txt"), out.join("\n") + "\n");
