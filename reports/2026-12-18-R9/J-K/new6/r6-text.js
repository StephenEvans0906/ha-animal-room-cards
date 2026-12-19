// R6: base.textAt now comes from the row's old history (just after its last old entry), the same on every device.
// A Count logged after it ends the text; deleting that Count brings it back; Edit Tank text sets it again.
// Also: "lots" rows with numbers in their history get a live start (never frozen): backdated Counts, Only-N checks.
// Run: node r6-text.js   (REPO env)
const R = require("../new/rlib.js");
const { L, S, J, P, ent, mk, go, clone, sync, runIn, tankOf } = R;
const out = [];
const cs = (l) => (tankOf(l, "t").livestock.find((x) => x.name === "Cherry Shrimp") || {}).count;
const bs = (l) => (tankOf(l, "t").livestock.find((x) => x.name === "Cherry Shrimp") || {}).base || null;
const say = (label, got, want, extra = "") => out.push(`${J(got) === J(want) ? "OK   " : "WRONG"} ${label}: ${J(got)}${J(got) === J(want) ? "" : `   (want ${J(want)})`}${extra ? "\n      " + extra : ""}`);
const W = { tank: "t", what: "Cherry Shrimp" };
const today = L.localDate(R.NOW, R.TZ);
const res = (g) => R.res(g.r);
const hist = () => [ent("t", "added", "Cherry Shrimp", 20, "2025-01-01"), ent("t", "count", "Cherry Shrimp", 21, "2025-02-01"), ent("t", "birth", "Cherry Shrimp", 7, "2025-06-01"), ent("t", "sale", "Cherry Shrimp", 5, "2026-06-01")];
const old = (h = hist()) => ({ h, l: mk([{ id: "t", name: "T", livestock: [{ name: "Cherry Shrimp", count: "lots" }, { name: "Otto", count: 3 }] }], h) });
// textAt the same on both devices, whatever each touched first and when
{ const { h, l } = old(); const phone = clone(l), ha = clone(l);
  runIn(phone, L.fishLog, { ...W, type: "sale", count: 2, price: 1 }); R.tick(); R.tick();
  runIn(ha, L.fishLog, { ...W, type: "added", count: 3 });
  const tp = bs(phone).textAt, th = bs(ha).textAt, maxTs = Math.max(...h.map((o) => o.ts));
  say("phone Sale and dashboard Added at different times: same textAt", tp === th, true, `phone ${tp} · dashboard ${th} · last old ts ${maxTs}`);
  say("  textAt is just after the old history", tp, maxTs + 1);
  const b0 = J(bs(phone)), b1 = J(bs(ha));
  say("  whole base the same on both", b0 === b1, true, `phone ${b0}`); }
// the same via Edit Tank (no change) on one side: does Edit Tank make the base with the same textAt?
{ const { l } = old(); const phone = clone(l), ha = clone(l);
  const rs = tankOf(phone, "t").livestock.map((x) => ({ ...x })); runIn(phone, L.fishTankUpdate, { tank: "t", changes: { livestock: rs, notes: "x" } });
  runIn(ha, L.fishLog, { ...W, type: "sale", count: 1, price: 1 });
  say("phone Edit Tank (other field; makes no base), dashboard Sale: phone has no base", bs(phone) && bs(ha) ? bs(phone).textAt === bs(ha).textAt : `phone base ${J(bs(phone))}`, "phone base null", `phone ${J(bs(phone) && bs(phone).textAt)} · dashboard ${J(bs(ha) && bs(ha).textAt)}`); }
// Count after it ends the text, delete brings it back, Edit Tank text sets it again, then a Count ends it again
{ const { l } = old();
  let g = go(l, L.fishLog, { ...W, type: "count", count: 40 }); const cid = P(g.lists.log[g.lists.log.length - 1].description).id; say("Count 40", cs(g.lists), 40);
  let g2 = go(g.lists, L.fishLogRemove, { id: cid }); say("  delete it", cs(g2.lists), "lots", res(g2));
  const rs = tankOf(g.lists, "t").livestock.map((x) => ({ ...x })); rs[0].count = "heaps";
  g2 = go(g.lists, L.fishTankUpdate, { tank: "t", changes: { livestock: rs } }); say("  Edit Tank 'heaps'", cs(g2.lists), "heaps", `textAt ${bs(g2.lists).textAt}`);
  let g3 = go(g2.lists, L.fishLog, { ...W, type: "count", count: 12, date: "2025-01-01" }); say("  then Count 12 dated 2025-01-01 (logged after the text)", cs(g3.lists), 40, res(g3)); // the Count 40 (today) is later by date
  g3 = go(g2.lists, L.fishLogRemove, { id: cid }); say("  then delete the Count 40 (text typed after it stays)", cs(g3.lists), "heaps", res(g3)); }
// two devices: phone Count first, dashboard Sale; and dashboard Added first, phone Count later
{ const { l } = old(); const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(phone, L.fishLog, { ...W, type: "count", count: 40 }); runIn(ha, L.fishLog, { ...W, type: "sale", count: 5, price: 1 });
  let s = sync(phone, ha, b); b = s.base; say("two devices: phone Count 40, dashboard Sale 5, sync", `${cs(phone)} | ${cs(ha)}`, "35 | 35", `notes ${J(s.recount.notes)}`);
  const cid = P(phone.log.map((x) => x.description).filter((d) => P(d).type === "count" && P(d).count === 40).pop()).id;
  runIn(ha, L.fishLogRemove, { id: cid }); s = sync(phone, ha, b);
  say("  then dashboard deletes the Count 40, sync", `${J(cs(phone))} | ${J(cs(ha))}`, '"lots" | "lots"', `notes ${J(s.recount.notes)}`); }
{ const { l } = old(); const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(ha, L.fishLog, { ...W, type: "added", count: 2 }); runIn(phone, L.fishLog, { ...W, type: "count", count: 40, date: "2025-03-01" });
  const s = sync(phone, ha, b);
  say("two devices: dashboard Added 2, phone Count 40 dated 2025-03-01, sync", `${cs(phone)} | ${cs(ha)}`, "44 | 44", `notes ${J(s.recount.notes)}`); }
// dashboard makes the base only after the sync brought the phone's Count (its first touch is after it)
{ const { l } = old(); const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(phone, L.fishLog, { ...W, type: "count", count: 40 }); b = sync(phone, ha, b).base;
  runIn(ha, L.fishLog, { ...W, type: "loss", count: 2 }); const s = sync(phone, ha, b);
  say("phone Count 40, sync, dashboard Loss 2, sync", `${cs(phone)} | ${cs(ha)}`, "38 | 38", `notes ${J(s.recount.notes)}`); }
// HA's tank record wins the sync without the row's base (dashboard changed the tank's notes only)
{ const { l } = old(); const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(phone, L.fishLog, { ...W, type: "count", count: 40 }); R.tick();
  const rs = tankOf(ha, "t").livestock.map((x) => ({ ...x })); runIn(ha, L.fishTankUpdate, { tank: "t", changes: { livestock: rs, notes: "new notes" } });
  const s = sync(phone, ha, b); b = s.base;
  say("phone Count 40, dashboard Edit Tank notes (newer tank record), sync", `${cs(phone)} | ${cs(ha)}`, "40 | 40", `notes ${J(s.recount.notes)} · phone textAt ${J(bs(phone) && bs(phone).textAt)} · dashboard ${J(bs(ha) && bs(ha).textAt)}`);
  runIn(ha, L.fishLog, { ...W, type: "sale", count: 5, price: 1 }); const s2 = sync(phone, ha, b);
  say("  then dashboard Sale 5, sync", `${cs(phone)} | ${cs(ha)}`, "35 | 35", `notes ${J(s2.recount.notes)}`); }
// "lots" rows with numbers in the history: a live start (no ids); Only-N checks while the text shows
{ const { l } = old();
  let g = go(l, L.fishLog, { ...W, type: "sale", count: 2, price: 1 }); const b = bs(g.lists);
  say("old 'lots' row: live start, nothing frozen", `n ${b.n}, ids ${J(b.ids)}`, "n 1, ids []", `base ${J(b)}`);
  g = go(l, L.fishLog, { ...W, type: "sale", count: 50, price: 1 }); say("old 'lots' row showing 'lots': Sale 50", g.r.result.ok ? cs(g.lists) : g.r.result.error, "lots", res(g));
  g = go(l, L.fishLog, { ...W, type: "loss", count: 30, date: "2025-03-01" }); say("old 'lots' row: Loss 30 dated 2025-03-01 (its old Count 21 is on 2025-02-01)", g.r.result.ok ? cs(g.lists) : g.r.result.error, "Only 21 Cherry Shrimp On 2025-03-01", res(g));
  g = go(l, L.fishLog, { ...W, type: "count", count: 30, date: "2026-01-01" }); say("old 'lots' row: Count 30 dated 2026-01-01", cs(g.lists), 25, res(g));
  const G = g.lists;
  g = go(G, L.fishLog, { ...W, type: "loss", count: 5, date: "2026-03-01" }); say("  then Loss 5 dated 2026-03-01 (30 there)", g.r.result.ok ? cs(g.lists) : g.r.result.error, 20, res(g));
  g = go(G, L.fishLog, { ...W, type: "loss", count: 25 }); say("  then Loss 25 today (25 there)", g.r.result.ok ? cs(g.lists) : g.r.result.error, 0, res(g));
  g = go(G, L.fishLogRemove, { id: P(G.log[G.log.length - 1].description).id }); say("  then delete it", cs(g.lists), "lots", res(g)); }
// a "lots" row with no Count in its history
{ const l = mk([{ id: "t", name: "T", livestock: [{ name: "Cherry Shrimp", count: "lots" }] }], [ent("t", "added", "Cherry Shrimp", 20, "2025-01-01"), ent("t", "loss", "Cherry Shrimp", 3, "2025-03-01")]);
  let g = go(l, L.fishLog, { ...W, type: "sale", count: 20, price: 1 }); say("'lots' row, no old Count (hidden 17): Sale 20", g.r.result.ok ? cs(g.lists) : g.r.result.error, "lots", res(g));
  g = go(l, L.fishLog, { ...W, type: "count", count: 50, date: "2025-02-01" }); say("  Count 50 dated 2025-02-01 (before the old Loss 3)", cs(g.lists), 47, res(g)); }
// "lots" row whose first Count's "(was N)" start is negative, while the Count-matched start isn't
{ const l = mk([{ id: "t", name: "T", livestock: [{ name: "Cherry Shrimp", count: "lots" }, { name: "Otto", count: 3 }] }, ], [ent("t", "added", "Cherry Shrimp", 10, "2025-01-01"), ent("t", "count", "Cherry Shrimp", 12, "2025-02-01", { note: "(was 4)" }), ent("t", "birth", "Cherry Shrimp", 3, "2025-03-01")]);
  const g = go(l, L.fishLog, { ...W, type: "loss", count: 11, date: "2025-01-15" });
  const n = { id: "t", name: "T", livestock: [{ name: "Cherry Shrimp", count: 15 }, { name: "Otto", count: 3 }] };
  const l2 = mk([n], [ent("t", "added", "Cherry Shrimp", 10, "2025-01-01"), ent("t", "count", "Cherry Shrimp", 12, "2025-02-01", { note: "(was 4)" }), ent("t", "birth", "Cherry Shrimp", 3, "2025-03-01")]);
  const g2 = go(l2, L.fishLog, { ...W, type: "loss", count: 11, date: "2025-01-15" });
  say("'(was 4)' start negative: lots row vs number row, Loss 11 dated 2025-01-15", `lots: ${g.r.result.ok ? "saved" : g.r.result.error} · number: ${g2.r.result.ok ? "saved" : g2.r.result.error}`, "lots: saved · number: saved",
    `lots base n ${J(bs(go(l, L.fishLog, { ...W, type: "added", count: 1 }).lists).n)} · number base n ${J(bs(go(l2, L.fishLog, { ...W, type: "added", count: 1 }).lists).n)}`); }
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r6-text.txt"), out.join("\n") + "\n");
