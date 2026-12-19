// R7: does a price or note edit on a Sale get the "Only N" check on a plain number row too? (backdated Count below it)
// Run: node r7-priceedit.js   (REPO env)
const R = require("../new/rlib.js");
const { L, J, P, ent, mk, go, tankOf } = R;
const l = mk([{ id: "t", name: "T", livestock: [{ name: "Neon", count: 10 }] }], [ent("t", "added", "Neon", 10, "2026-01-01")]);
let a = go(l, L.fishLog, { tank: "t", what: "Neon", type: "sale", count: 8, price: 16 }); const sid = P(a.lists.log[a.lists.log.length - 1].description).id;
a = go(a.lists, L.fishLog, { tank: "t", what: "Neon", type: "count", count: 5, date: "2026-12-17" });
const n = (g) => (g.r.result.ok ? `saved, Neon ${J(tankOf(g.lists, "t").livestock[0].count)}` : `REFUSED ${g.r.result.error}`);
const out = [`Neon 10: Sale 8 today, then a backdated Count 5 (yesterday): Neon ${J(tankOf(a.lists, "t").livestock[0].count)}`,
  `  Edit Entry the Sale price $16 → $20: ${n(go(a.lists, L.fishEdit, { id: sid, changes: { price: 20 } }))}`,
  `  Edit Entry the Sale note: ${n(go(a.lists, L.fishEdit, { id: sid, changes: { note: "x" } }))}`,
  `  Edit Entry the Sale 8 → 4: ${n(go(a.lists, L.fishEdit, { id: sid, changes: { count: 4 } }))}`];
console.log(out.join("\n"));
