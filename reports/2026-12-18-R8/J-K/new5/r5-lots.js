// R5: "lots" (a count written as text) ends only with a Count logged after the text (base.textAt); Edit Tank text sets it
// again; two devices (one Count, one Sale) after a sync. Run: node r5-lots.js   (REPO env)
const R = require("../new/rlib.js");
const { L, S, J, P, ent, mk, res, go, clone, sync, runIn, tankOf } = R;
const out = [];
const cs = (l) => (tankOf(l, "t").livestock.find((x) => x.name === "Cherry Shrimp") || {}).count;
const say = (label, got, want, extra = "") => out.push(`${J(got) === J(want) ? "OK   " : "WRONG"} ${label}: ${J(got)}${J(got) === J(want) ? "" : `   (want ${J(want)})`}${extra ? "\n      " + extra : ""}`);
const W = { tank: "t", what: "Cherry Shrimp" };
// old "lots" row whose history has Counts from before the text (as J's Shrimp Rack 1)
const old = () => mk([{ id: "t", name: "T", livestock: [{ name: "Cherry Shrimp", count: "lots" }, { name: "Otto", count: 3 }] }],
  [ent("t", "added", "Cherry Shrimp", 20, "2025-01-01"), ent("t", "count", "Cherry Shrimp", 21, "2025-02-01"), ent("t", "birth", "Cherry Shrimp", 7, "2025-06-01"), ent("t", "sale", "Cherry Shrimp", 5, "2026-06-01")]);
{ const l = old();
  let g = go(l, L.fishLog, { ...W, type: "sale", count: 5, price: 1 }); say("old row: Sale 5", cs(g.lists), "lots");
  g = go(g.lists, L.fishLog, { ...W, type: "count", count: 30 }); const cid = P(g.lists.log[g.lists.log.length - 1].description).id; say("  then Count 30", cs(g.lists), 30);
  g = go(g.lists, L.fishLog, { ...W, type: "loss", count: 2 }); say("  then Loss 2", cs(g.lists), 28);
  const g2 = go(g.lists, L.fishLogRemove, { id: cid }); say("  then delete the Count 30", cs(g2.lists), "lots", R.res(g2.r));
  const g3 = go(g.lists, L.fishEdit, { id: cid, changes: { count: 35 } }); say("  or edit the Count 30 -> 35", cs(g3.lists), 33, R.res(g3.r));
  // a Count logged now but dated in the past: it is logged after the text, so it ends the text; the number is that Count
  // plus the entries after its date (old Sale 5 on 2026-06-01, the app Sale 5 today)
  const g4 = go(l, L.fishLog, { ...W, type: "count", count: 40, date: "2026-03-01" }); say("old row: Count 40 dated 2026-03-01 (before the old Sale 5 on 06-01)", cs(g4.lists), 35, R.res(g4.r));
  const g5 = go(l, L.fishLog, { ...W, type: "count", count: 40, date: "2024-12-01" }); say("old row: Count 40 dated 2024-12-01 (before all its history; the old Count 21 then sets it)", cs(g5.lists), 23, R.res(g5.r));
  // moving the old Count (from before the text) to today doesn't end the text: it was logged before the text
  const oc = P(l.log[1].description).id; const g6 = go(l, L.fishEdit, { id: oc, changes: { date: R.P(J(L.localDate(R.NOW, R.TZ))) } });
  say("old row: move the old Count 21 (logged before the text) to today", cs(g6.lists), "lots", R.res(g6.r)); }
// Edit Tank text sets it again
{ const l = mk([{ id: "t", name: "T", livestock: [{ name: "Cherry Shrimp", count: 30 }, { name: "Otto", count: 3 }] }], [ent("t", "added", "Cherry Shrimp", 30, "2026-01-01")]);
  let g = go(l, L.fishLog, { ...W, type: "count", count: 40 }); say("number row: Count 40", cs(g.lists), 40);
  const rowsOf = (lists) => tankOf(lists, "t").livestock.map((x) => ({ ...x }));
  let rs = rowsOf(g.lists); rs[0].count = "lots"; g = go(g.lists, L.fishTankUpdate, { tank: "t", changes: { livestock: rs } }); say("  then Edit Tank 'lots'", cs(g.lists), "lots", R.res(g.r));
  g = go(g.lists, L.fishLog, { ...W, type: "sale", count: 5, price: 1 }); say("  then Sale 5", cs(g.lists), "lots");
  g = go(g.lists, L.fishLog, { ...W, type: "count", count: 12 }); say("  then Count 12", cs(g.lists), 12);
  rs = rowsOf(g.lists); rs[0].count = "many"; g = go(g.lists, L.fishTankUpdate, { tank: "t", changes: { livestock: rs } }); say("  then Edit Tank 'many'", cs(g.lists), "many");
  rs = rowsOf(g.lists); g = go(g.lists, L.fishTankUpdate, { tank: "t", changes: { livestock: rs } }); say("  then Edit Tank with no change", cs(g.lists), "many");
  g = go(g.lists, L.fishLog, { ...W, type: "added", count: 3 }); say("  then Added 3", cs(g.lists), "many"); }
// two devices, an old "lots" row
for (const order of ["phone Count first", "dashboard Sale first"]) {
  const l = old(), phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  if (order === "phone Count first") { runIn(phone, L.fishLog, { ...W, type: "count", count: 40 }); runIn(ha, L.fishLog, { ...W, type: "sale", count: 5, price: 1 }); }
  else { runIn(ha, L.fishLog, { ...W, type: "sale", count: 5, price: 1 }); runIn(phone, L.fishLog, { ...W, type: "count", count: 40 }); }
  const before = `phone ${J(cs(phone))} | dashboard ${J(cs(ha))}`;
  const s = sync(phone, ha, b);
  // replay by date, same day in the order logged
  const want = order === "phone Count first" ? "35 | 35" : "40 | 40";
  say(`two devices (${order}), sync`, `${cs(phone)} | ${cs(ha)}`, want, `${before} · notes ${J(s.recount.notes)}`);
}
// the same with a "lots" row whose history has no Count (not frozen)
{ const l = mk([{ id: "t", name: "T", livestock: [{ name: "Cherry Shrimp", count: "lots" }, { name: "Otto", count: 3 }] }], [ent("t", "added", "Cherry Shrimp", 20, "2025-01-01")]);
  const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(phone, L.fishLog, { ...W, type: "count", count: 40 }); runIn(ha, L.fishLog, { ...W, type: "sale", count: 5, price: 1 });
  const s = sync(phone, ha, b);
  say("two devices, 'lots' row with no Count in its history (phone Count first, dashboard Sale later), sync", `${cs(phone)} | ${cs(ha)}`, "35 | 35", `phone showed 40 · notes ${J(s.recount.notes)}`); }
// the same, but both devices already had the row's base (a Sale on the phone, synced) before
{ const l = old(), phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(phone, L.fishLog, { ...W, type: "sale", count: 1, price: 1 }); b = sync(phone, ha, b).base;
  runIn(phone, L.fishLog, { ...W, type: "count", count: 40 }); runIn(ha, L.fishLog, { ...W, type: "sale", count: 5, price: 1 });
  const s = sync(phone, ha, b);
  say("two devices with the base already synced (phone Count first, dashboard Sale later), sync", `${cs(phone)} | ${cs(ha)}`, "35 | 35", `notes ${J(s.recount.notes)}`); }
// two devices: phone Edit Tank text after the dashboard's Count (the text is newer: it stays)
{ const l = mk([{ id: "t", name: "T", livestock: [{ name: "Cherry Shrimp", count: 30 }, { name: "Otto", count: 3 }] }], [ent("t", "added", "Cherry Shrimp", 30, "2026-01-01")]);
  const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(ha, L.fishLog, { ...W, type: "count", count: 40 });
  const rs = tankOf(phone, "t").livestock.map((x) => ({ ...x })); rs[0].count = "lots"; runIn(phone, L.fishTankUpdate, { tank: "t", changes: { livestock: rs } });
  const s = sync(phone, ha, b);
  say("dashboard Count 40, then phone Edit Tank 'lots' (later), sync", `${J(cs(phone))} | ${J(cs(ha))}`, '"lots" | "lots"', `notes ${J(s.recount.notes)}`); }
{ const l = mk([{ id: "t", name: "T", livestock: [{ name: "Cherry Shrimp", count: 30 }, { name: "Otto", count: 3 }] }], [ent("t", "added", "Cherry Shrimp", 30, "2026-01-01")]);
  const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  const rs = tankOf(phone, "t").livestock.map((x) => ({ ...x })); rs[0].count = "lots"; runIn(phone, L.fishTankUpdate, { tank: "t", changes: { livestock: rs } });
  runIn(ha, L.fishLog, { ...W, type: "count", count: 40 });
  const s = sync(phone, ha, b);
  say("phone Edit Tank 'lots', then dashboard Count 40 (later), sync", `${J(cs(phone))} | ${J(cs(ha))}`, "40 | 40", `notes ${J(s.recount.notes)}`); }
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r5-lots.txt"), out.join("\n") + "\n");
