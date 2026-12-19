// R7 new finding: after a Count ends a "lots" row's text, a Sale / Loss / Move saved while the text showed can't be
// edited (Edit Entry refused "Only N" by the hidden number the row never showed), and a Sale dated in the text period
// can't be logged.
// Run: node r7-textedit.js   (REPO env)
const R = require("../new/rlib.js");
const { L, J, P, ent, mk, go, tankOf } = R;
const out = [];
const cnt = (l) => { const r = (tankOf(l, "t").livestock || []).find((x) => x.name === "Cherry Shrimp"); return r ? r.count : "(no row)"; };
const r2 = (g) => (g.r.result.ok ? `saved, shows ${J(cnt(g.lists))}` : `REFUSED ${g.r.result.error}`);
const CS = { tank: "t", what: "Cherry Shrimp" };
// J-like: Cherry Shrimp "lots" with old history (Added 20 on 2025-01-01, Loss 3 on 2025-02-01)
const B0 = mk([{ id: "t", name: "T", livestock: [{ name: "Cherry Shrimp", count: "lots" }] }, { id: "u", name: "U", livestock: [] }],
  [ent("t", "added", "Cherry Shrimp", 20, "2025-01-01"), ent("t", "loss", "Cherry Shrimp", 3, "2025-02-01")]);
let g = go(B0, L.fishLog, { ...CS, type: "sale", count: 30, price: 60, date: "2026-03-01" });
out.push(`1 Sale 30 ($60) dated 2026-03-01 on the "lots" row: ${r2(g)}`);
const sid = P(g.lists.log[g.lists.log.length - 1].description).id;
const mv = go(g.lists, L.fishMove, { from: "t", to: "u", what: "Cherry Shrimp", count: 25, date: "2026-04-01" });
out.push(`2 Move 25 to U dated 2026-04-01: ${r2(mv)}`);
const mid = (mv.lists.log.map((x) => P(x.description)).find((d) => d.type === "loss" && d.date === "2026-04-01") || {}).id;
const c = go(mv.lists, L.fishLog, { ...CS, type: "count", count: 40 });
out.push(`3 Count 40 today (ends the text): ${r2(c)}`);
const C = c.lists;
for (const [label, id, ch] of [["Sale 30 → 31", sid, { count: 31 }], ["Sale 30 → 29 (fewer)", sid, { count: 29 }], ["Sale price $60 → $75", sid, { price: 75 }],
  ["Sale note", sid, { note: "to Dan" }], ["Sale date 2026-03-01 → 2026-03-02", sid, { date: "2026-03-02" }], ["Sale type → Loss", sid, { type: "loss" }],
  ["Move-out Loss 25 → 24", mid, { count: 24 }]]) {
  const e = go(C, L.fishEdit, { id, changes: ch }); out.push(`4 then Edit Entry ${label}: ${r2(e)}`);
}
out.push(`5 then Sale 5 dated 2026-03-15 (the row showed "lots" that day): ${r2(go(C, L.fishLog, { ...CS, type: "sale", count: 5, price: 1, date: "2026-03-15" }))}`);
out.push(`6 then delete the Count, Edit Entry Sale 30 → 31: ${r2(go(go(C, L.fishLogRemove, { id: P(C.log[C.log.length - 1].description).id }).lists, L.fishEdit, { id: sid, changes: { count: 31 } }))}`);
// today's version: "lots" typed in Edit Tank today on Neon 30; Sale 50 today; Count 40 today; edit the Sale
{ const l = mk([{ id: "t", name: "T", livestock: [{ name: "Neon", count: 30 }] }], [ent("t", "added", "Neon", 30, "2026-01-01")]);
  let a = go(l, L.fishTankUpdate, { tank: "t", changes: { livestock: [{ name: "Neon", count: "lots" }] } });
  a = go(a.lists, L.fishLog, { tank: "t", what: "Neon", type: "sale", count: 50, price: 100 }); const s2 = P(a.lists.log[a.lists.log.length - 1].description).id;
  a = go(a.lists, L.fishLog, { tank: "t", what: "Neon", type: "count", count: 40 });
  const n = (g) => (g.r.result.ok ? `saved, Neon ${J((tankOf(g.lists, "t").livestock || [])[0].count)}` : `REFUSED ${g.r.result.error}`);
  out.push(`7 Neon 30, 'lots' typed today, Sale 50 ($100) today, Count 40 today: Neon ${J(tankOf(a.lists, "t").livestock[0].count)}`);
  out.push(`8 then Edit Entry Sale 50 → 49: ${n(go(a.lists, L.fishEdit, { id: s2, changes: { count: 49 } }))}`);
  out.push(`9 then Edit Entry Sale price $100 → $90: ${n(go(a.lists, L.fishEdit, { id: s2, changes: { price: 90 } }))}`); }
// a row added as "lots" with no history (nothing hidden but 0): Sale 5, a Count 100 later, then fix the Sale's price
{ const l = mk([{ id: "t", name: "T", livestock: [{ name: "Otto", count: 2 }] }], []);
  let a = go(l, L.fishTankUpdate, { tank: "t", changes: { livestock: [{ name: "Otto", count: 2 }, { name: "Cherry Shrimp", count: "lots", fresh: true }] } });
  a = go(a.lists, L.fishLog, { ...CS, type: "sale", count: 5, price: 10, date: "2026-12-18" }); const s3 = P(a.lists.log[a.lists.log.length - 1].description).id;
  out.push(`10 new row Cherry Shrimp 'lots' (Edit Tank, no history), Sale 5 ($10) today: ${r2(a)}`);
  a = go(a.lists, L.fishLog, { ...CS, type: "count", count: 100 }); out.push(`11 then Count 100: ${r2(a)}`);
  out.push(`12 then Edit Entry the Sale price $10 → $12: ${r2(go(a.lists, L.fishEdit, { id: s3, changes: { price: 12 } }))}`); }
// a made row given text: Added 5 Guppy makes it, 'lots', Sale 9 today, Count 20, then edit the Sale's price
{ const l = mk([{ id: "t", name: "T", livestock: [{ name: "Otto", count: 2 }] }], []);
  let a = go(l, L.fishLog, { tank: "t", what: "Guppy", type: "added", count: 5 });
  a = go(a.lists, L.fishTankUpdate, { tank: "t", changes: { livestock: tankOf(a.lists, "t").livestock.map((x) => (x.name === "Guppy" ? { ...x, count: "lots" } : x)) } });
  a = go(a.lists, L.fishLog, { tank: "t", what: "Guppy", type: "sale", count: 9, price: 9 }); const s4 = P(a.lists.log[a.lists.log.length - 1].description).id;
  a = go(a.lists, L.fishLog, { tank: "t", what: "Guppy", type: "count", count: 20 });
  const gg = (g) => (g.r.result.ok ? "saved" : `REFUSED ${g.r.result.error}`);
  out.push(`13 made Guppy 5, 'lots', Sale 9 today, Count 20; Edit Entry the Sale price: ${gg(go(a.lists, L.fishEdit, { id: s4, changes: { price: 12 } }))}`); }
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r7-textedit" + (process.env.TAG || "") + ".txt"), out.join("\n") + "\n");
