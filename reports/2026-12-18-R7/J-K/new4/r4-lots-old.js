// R4: a livestock count written as text ("lots") on a row that has Counts in its history from before the text was typed
// (J's Shrimp Rack 1 / Cherry Shrimp). AGENTS: text stays until a Count gives the row a number; Added / Loss / Sale keep it.
// Run: node r4-lots-old.js   (REPO env, default /root/w/c2-J)
const R = require("../new/rlib.js");
const { L, S, J, P, ent, mk, rows, res, go, clone, sync, runIn, idOf } = R;
const out = [];
const say = (ok, label, got, want) => out.push(`${ok ? "OK   " : "WRONG"} ${label}: ${got}${ok ? "" : `   (want ${want})`}`);
const cs = (l) => J(P(l.tanks[0].description).livestock[0].count);
const T = (count) => [{ id: "t", name: "T", livestock: [{ name: "Cherry Shrimp", count }, { name: "Otto", count: 3 }], v: 1, updated: 5 }];
// old data: Added 20, Count 21, Birth 7, then the person typed "lots" in an old build's Edit Tank (logs nothing for text)
const oldLog = [ent("t", "added", "Cherry Shrimp", 20, "2025-01-01"), ent("t", "count", "Cherry Shrimp", 21, "2025-03-01"), ent("t", "birth", "Cherry Shrimp", 7, "2025-06-01")];
const old = mk(T("lots"), oldLog);
for (const [label, fn, args] of [
  ["app Sale 5", L.fishLog, { tank: "t", type: "sale", what: "Cherry Shrimp", count: 5, price: 10 }],
  ["app Added 5", L.fishLog, { tank: "t", type: "added", what: "Cherry Shrimp", count: 5 }],
  ["app Loss 1", L.fishLog, { tank: "t", type: "loss", what: "Cherry Shrimp", count: 1 }],
  ["delete the old Birth 7", L.fishLogRemove, { id: oldLog[2].id }],
  ["delete the old Added 20", L.fishLogRemove, { id: oldLog[0].id }],
  ["Edit Entry: old Birth 7 -> 8", L.fishEdit, { id: oldLog[2].id, changes: { count: 8 } }],
  ["Edit Entry: old Birth date -1 day", L.fishEdit, { id: oldLog[2].id, changes: { date: "2025-05-31" } }],
  ["recount (after a sync)", L.fishRecount, {}],
]) { const g = go(old, fn, args); say(cs(g.lists) === '"lots"', `old row with an older Count, ${label}`, `${cs(g.lists)} · ${res(g.r)}`, '"lots"'); }
// both sides, then a sync
{ const phone = clone(old), ha = clone(old); const b = S.baseOf(phone);
  runIn(phone, L.fishLog, { tank: "t", type: "sale", what: "Cherry Shrimp", count: 5, price: 10 });
  const s = sync(phone, ha, b);
  say(cs(phone) === '"lots"' && cs(ha) === '"lots"', "old row, phone Sale 5, sync", `phone ${cs(phone)} | HA ${cs(ha)} · notes ${J(s.recount.notes)}`, '"lots" on both'); }
// new rules: Count 40 in the app, then the person types "lots" in Edit Tank, then a Sale
{ let g = go(mk(T(10), [ent("t", "added", "Cherry Shrimp", 10, "2026-10-01")]), L.fishLog, { tank: "t", type: "count", what: "Cherry Shrimp", count: 40 });
  const t = P(g.lists.tanks[0].description);
  g = go(g.lists, L.fishTankUpdate, { tank: "t", changes: { livestock: t.livestock.map((x) => (x.name === "Cherry Shrimp" ? { ...x, count: "lots" } : x)) } });
  const after = cs(g.lists);
  const g2 = go(g.lists, L.fishLog, { tank: "t", type: "sale", what: "Cherry Shrimp", count: 5, price: 10 });
  say(after === '"lots"' && cs(g2.lists) === '"lots"', "Count 40, then Edit Tank 'lots', then app Sale 5", `after Edit Tank ${after} · after Sale ${cs(g2.lists)} · ${res(g2.r)}`, '"lots" after both'); }
// Count on the old text row, then delete that Count: back to "lots"
{ let g = go(old, L.fishLog, { tank: "t", type: "count", what: "Cherry Shrimp", count: 40 }); const c1 = cs(g.lists); const id = P(g.lists.log[g.lists.log.length - 1].description).id;
  g = go(g.lists, L.fishLogRemove, { id });
  say(c1 === "40" && cs(g.lists) === '"lots"', "old row: Count 40, then delete that Count", `${c1} then ${cs(g.lists)} · ${res(g.r)}`, '40 then "lots"'); }
// INFO: the card shows a text count as "Not Counted" (cards/animal-room-cards.js cleanTank numOrNull), so on screen "lots" and null look the same
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r4-lots-old.txt"), out.join("\n") + "\n");
