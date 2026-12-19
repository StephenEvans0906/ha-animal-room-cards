// R5: rows whose old history doesn't add up stay live with base.off as of base.at until a newer Count.
// Row Neon 20; old log Added 10 (01-01), Count 8 (02-01), Added 5 (03-01): replay 13, so off +7 as of 03-01.
// Every expectation: replay of the log by date (AGENTS.md) + 7 unless a Count dated after 03-01 sets the number.
// Run: node r5-off.js   (REPO env, default /root/w/c2-J)
const R = require("../new/rlib.js");
const { L, S, J, P, ent, mk, rows, res, go, clone, sync, runIn, tankOf } = R;
const out = [];
const neon = (l) => (tankOf(l, "t").livestock.find((x) => x.name === "Neon") || {}).count;
const baseOf = (l) => J((tankOf(l, "t").livestock.find((x) => x.name === "Neon") || {}).base || null);
const say = (label, got, want, extra = "") => out.push(`${J(got) === J(want) ? "OK   " : "WRONG"} ${label}: ${J(got)}${J(got) === J(want) ? "" : `   (want ${J(want)})`}${extra ? "\n      " + extra : ""}`);
const LG = () => [ent("t", "added", "Neon", 10, "2026-01-01"), ent("t", "count", "Neon", 8, "2026-02-01"), ent("t", "added", "Neon", 5, "2026-03-01")];
const start = () => { const lg = LG(); return { lg, l: mk([{ id: "t", name: "T", livestock: [{ name: "Neon", count: 20 }, { name: "Otto", count: 3 }] }], lg) }; };
const tank = { tank: "t", what: "Neon" };
// one device
{ const { lg, l } = start();
  const g0 = go(l, L.fishLog, { ...tank, type: "loss", count: 1 }); say("first touch: app Loss 1", neon(g0.lists), 19, `base ${baseOf(g0.lists)}`);
  const L1 = g0.lists;
  const steps = [
    ["Count 30 today", L.fishLog, { ...tank, type: "count", count: 30 }, 30],
    ["Count 30 dated 2026-06-01 (after base.at)", L.fishLog, { ...tank, type: "count", count: 30, date: "2026-06-01" }, 29],
    ["Count 30 dated 2026-02-15 (between the Count and base.at)", L.fishLog, { ...tank, type: "count", count: 30, date: "2026-02-15" }, 41],
    ["Count 30 dated 2026-01-15 (before the old Count)", L.fishLog, { ...tank, type: "count", count: 30, date: "2026-01-15" }, 19],
    ["Loss 3 dated 2026-06-01 (after base.at)", L.fishLog, { ...tank, type: "loss", count: 3, date: "2026-06-01" }, 16],
    ["Loss 3 dated 2026-02-15 (before base.at, after the Count)", L.fishLog, { ...tank, type: "loss", count: 3, date: "2026-02-15" }, 16],
    ["Loss 3 dated 2026-01-15 (before the Count)", L.fishLog, { ...tank, type: "loss", count: 3, date: "2026-01-15" }, 19],
    ["delete the old Added 5 (03-01, = base.at)", L.fishLogRemove, { id: lg[2].id }, 14],
    ["delete the old Count 8", L.fishLogRemove, { id: lg[1].id }, 21],
    ["delete the old Added 10", L.fishLogRemove, { id: lg[0].id }, 19],
    ["edit the old Count 8 -> 10", L.fishEdit, { id: lg[1].id, changes: { count: 10 } }, 21],
    ["move the old Count 8 to 2026-06-01 (after base.at)", L.fishEdit, { id: lg[1].id, changes: { date: "2026-06-01" } }, 7],
    ["move the old Added 5 to 2026-01-20 (before the Count)", L.fishEdit, { id: lg[2].id, changes: { date: "2026-01-20" } }, 14],
    ["move the old Added 5 to 2026-06-01 (after base.at)", L.fishEdit, { id: lg[2].id, changes: { date: "2026-06-01" } }, 19],
  ];
  for (const [label, fn, args, want] of steps) { const g = go(L1, fn, args); say(label, neon(g.lists), want, res(g.r)); }
  // a newer Count, then delete it: the difference comes back
  { let g = go(L1, L.fishLog, { ...tank, type: "count", count: 30 }); const id = P(g.lists.log[g.lists.log.length - 1].description).id;
    g = go(g.lists, L.fishLog, { ...tank, type: "loss", count: 2 }); say("Count 30 today, Loss 2", neon(g.lists), 28);
    g = go(g.lists, L.fishLogRemove, { id }); say("  then delete the Count 30", neon(g.lists), 17, res(g.r)); }
  // a newer Count, then move it before base.at: the difference comes back
  { let g = go(L1, L.fishLog, { ...tank, type: "count", count: 30 }); const id = P(g.lists.log[g.lists.log.length - 1].description).id;
    g = go(g.lists, L.fishEdit, { id, changes: { date: "2026-02-15" } }); say("Count 30 today moved to 2026-02-15", neon(g.lists), 41, res(g.r)); }
  // refusals use the kept difference: Sale 19 today is fine (19 there), Sale 20 is refused
  { const g = go(L1, L.fishLog, { ...tank, type: "sale", count: 19, price: 1 }); say("Sale 19 today (19 there)", neon(g.lists), 0, res(g.r)); }
  { const g = go(L1, L.fishLog, { ...tank, type: "sale", count: 20, price: 1 }); say("Sale 20 today (refused, only 19)", g.r.result.ok ? "saved" : g.r.result.error, "Only 19 Neon On " + L.localDate(R.NOW, R.TZ)); }
}
// two devices: both touch the row before a sync
{ const { lg, l } = start(); const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(phone, L.fishLog, { ...tank, type: "loss", count: 1 }); runIn(ha, L.fishLog, { ...tank, type: "sale", count: 2, price: 1 });
  const s = sync(phone, ha, b); b = s.base;
  say("two devices: phone Loss 1, dashboard Sale 2, sync", `${neon(phone)} | ${neon(ha)}`, "17 | 17", `notes ${J(s.recount.notes)}`);
  runIn(ha, L.fishLog, { ...tank, type: "count", count: 30 }); runIn(phone, L.fishLog, { ...tank, type: "loss", count: 3, date: "2026-02-15" });
  const s2 = sync(phone, ha, b); b = s2.base;
  say("  then dashboard Count 30 today, phone Loss 3 dated 2026-02-15, sync", `${neon(phone)} | ${neon(ha)}`, "30 | 30", `notes ${J(s2.recount.notes)}`);
  const cid = R.P(ha.log.map((x) => x.description).filter((d) => P(d).type === "count").pop()).id;
  runIn(ha, L.fishLogRemove, { id: cid }); const s3 = sync(phone, ha, b); b = s3.base;
  say("  then dashboard deletes the Count 30, sync", `${neon(phone)} | ${neon(ha)}`, "14 | 14", `notes ${J(s3.recount.notes)}`);
  runIn(phone, L.fishLogRemove, { id: lg[2].id }); const s4 = sync(phone, ha, b);
  say("  then phone deletes the old Added 5, sync", `${neon(phone)} | ${neon(ha)}`, "9 | 9", `notes ${J(s4.recount.notes)}`); }
// two devices: only the phone touched; the dashboard (no base yet on HA before the sync) logs a backdated Count after the sync
{ const { lg, l } = start(); const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(phone, L.fishLog, { ...tank, type: "loss", count: 1 }); b = sync(phone, ha, b).base;
  runIn(ha, L.fishEdit, { id: lg[1].id, changes: { date: "2026-06-01" } });
  const s = sync(phone, ha, b);
  say("phone touched, sync; dashboard moves the old Count 8 to 2026-06-01, sync", `${neon(phone)} | ${neon(ha)}`, "7 | 7", `notes ${J(s.recount.notes)}`); }
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r5-off.txt"), out.join("\n") + "\n");
