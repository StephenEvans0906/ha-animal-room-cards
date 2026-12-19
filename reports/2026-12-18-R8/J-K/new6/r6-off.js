// R6: base.off applied at base.at (the row's last old entry). Later entries work on the corrected number; a Count after
// base.at sets the number; backdated entries before / after base.at; deletes and edits of the last old entry; two devices.
// Row Neon 20, old log Added 10 (01-01), Count 8 (02-01), Added 5 (03-01): log explains 13, off +7 at 03-01.
// Expectation = replay by date with +7 added just after 03-01 (AGENTS.md), never below 0.
// Run: node r6-off.js   (REPO env, default /root/w/c2-J)
const R = require("../new/rlib.js");
const { L, S, J, P, ent, mk, go, clone, sync, runIn, tankOf } = R;
const out = [];
const cnt = (l, nm = "Neon", tid = "t") => { const t = tankOf(l, tid); return ((t.livestock || []).find((x) => x.name === nm) || {}).count; };
const baseOf = (l) => J(((tankOf(l, "t").livestock || []).find((x) => x.name === "Neon") || {}).base || null);
const say = (label, got, want, extra = "") => out.push(`${J(got) === J(want) ? "OK   " : "WRONG"} ${label}: ${J(got)}${J(got) === J(want) ? "" : `   (want ${J(want)})`}${extra ? "\n      " + extra : ""}`);
const W = { tank: "t", what: "Neon" };
const today = L.localDate(R.NOW, R.TZ);
const start = () => { const lg = [ent("t", "added", "Neon", 10, "2026-01-01"), ent("t", "count", "Neon", 8, "2026-02-01"), ent("t", "added", "Neon", 5, "2026-03-01")];
  return { lg, l: mk([{ id: "t", name: "T", livestock: [{ name: "Neon", count: 20 }, { name: "Otto", count: 3 }] }, { id: "u", name: "U", livestock: [{ name: "Neon", count: 2 }] }], lg) }; };
const res = (g) => R.res(g.r);
// later entries on the corrected number
{ const { l } = start();
  let g = go(l, L.fishLog, { ...W, type: "loss", count: 15 }); say("Loss 15 of 20", cnt(g.lists), 5, `base ${baseOf(g.lists)}`);
  g = go(g.lists, L.fishLog, { ...W, type: "sale", count: 5, price: 1 }); say("  then Sale 5 (sold out)", cnt(g.lists), 0, res(g));
  g = go(g.lists, L.fishLog, { ...W, type: "sale", count: 1, price: 1 }); say("  then Sale 1 more", g.r.result.ok ? "saved" : g.r.result.error, `Only 0 Neon On ${today}`);
  g = go(l, L.fishLog, { ...W, type: "count", count: 30 }); say("Count 30 today", cnt(g.lists), 30);
  g = go(g.lists, L.fishLog, { ...W, type: "sale", count: 30, price: 1 }); say("  then Sale 30", cnt(g.lists), 0);
  g = go(l, L.fishLog, { ...W, type: "added", count: 3, date: "2026-06-01" }); say("Added 3 dated 2026-06-01 (after base.at)", cnt(g.lists), 23, res(g));
  g = go(l, L.fishLog, { ...W, type: "count", count: 4, date: "2026-02-15" }); say("Count 4 dated 2026-02-15 (before base.at)", cnt(g.lists), 16, res(g));
  g = go(l, L.fishLog, { ...W, type: "count", count: 4, date: "2026-03-01" }); say("Count 4 dated 2026-03-01 (same day as base.at, logged now)", cnt(g.lists), 4, res(g));
  g = go(l, L.fishLog, { ...W, type: "sale", count: 8, price: 1, date: "2026-02-15" }); say("Sale 8 dated 2026-02-15 (8 there)", cnt(g.lists), 12, res(g));
  g = go(l, L.fishLog, { ...W, type: "sale", count: 9, price: 1, date: "2026-02-15" }); say("Sale 9 dated 2026-02-15 (refused, 8 there)", g.r.result.ok ? "saved " + cnt(g.lists) : g.r.result.error, "Only 8 Neon On 2026-02-15");
  g = go(l, L.fishLog, { ...W, type: "sale", count: 20, price: 1, date: "2026-03-01" }); say("Sale 20 dated 2026-03-01 (base.at day, 20 there)", cnt(g.lists), 0, res(g));
  g = go(l, L.fishLog, { ...W, type: "sale", count: 21, price: 1, date: "2026-03-01" }); say("Sale 21 dated 2026-03-01 (refused)", g.r.result.ok ? "saved " + cnt(g.lists) : g.r.result.error, "Only 20 Neon On 2026-03-01");
  g = go(l, L.fishLog, { ...W, type: "sale", count: 20, price: 1, date: "2026-06-01" }); say("Sale 20 dated 2026-06-01 (after base.at)", cnt(g.lists), 0, res(g)); }
// deletes and edits of the last old entry (where base.at sits), after a first touch (Loss 1 -> 19)
{ const { lg, l } = start(); const L1 = go(l, L.fishLog, { ...W, type: "loss", count: 1 }).lists; const last = lg[2].id;
  const steps = [
    ["delete the last old entry (Added 5, = base.at)", L.fishLogRemove, { id: last }, 14],
    ["edit its count 5 -> 3", L.fishEdit, { id: last, changes: { count: 3 } }, 17],
    ["edit its type Added -> Loss", L.fishEdit, { id: last, changes: { type: "loss" } }, 9],
    ["edit its date to 2026-12-01 (after base.at, before today's Loss)", L.fishEdit, { id: last, changes: { date: "2026-12-01" } }, 19],
    ["edit its date to 2026-01-15 (before the old Count)", L.fishEdit, { id: last, changes: { date: "2026-01-15" } }, 14],
    ["edit its tank to U", L.fishEdit, { id: last, changes: { tankId: "u" } }, 14],
    ["delete the old Added 10", L.fishLogRemove, { id: lg[0].id }, 19],
  ];
  for (const [label, fn, args, want] of steps) { const g = go(L1, fn, args); say(label, cnt(g.lists), want, res(g) + (args.changes && args.changes.tankId ? ` · U Neon ${J(cnt(g.lists, "Neon", "u"))}` : "")); }
  // after deleting base.at's entry: entries before / after the old point
  let g = go(L1, L.fishLogRemove, { id: last });
  let g2 = go(g.lists, L.fishLog, { ...W, type: "loss", count: 2, date: "2026-02-20" }); say("  deleted it, then Loss 2 dated 2026-02-20", cnt(g2.lists), 12, res(g2));
  g2 = go(g.lists, L.fishLog, { ...W, type: "sale", count: 14, price: 1 }); say("  deleted it, then Sale 14 (all)", cnt(g2.lists), 0, res(g2));
  // moved past today's Loss: still applied at 03-01
  g = go(L1, L.fishEdit, { id: last, changes: { date: today } });
  g2 = go(g.lists, L.fishLog, { ...W, type: "sale", count: 19, price: 1 }); say("  moved it to today, then Sale 19 (all)", cnt(g2.lists), 0, res(g2)); }
// two devices
{ const { lg, l } = start(); const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(phone, L.fishLog, { ...W, type: "loss", count: 1 }); b = sync(phone, ha, b).base;
  runIn(phone, L.fishLogRemove, { id: lg[2].id }); runIn(ha, L.fishLog, { ...W, type: "sale", count: 3, price: 1 });
  let s = sync(phone, ha, b); b = s.base;
  say("phone deletes the last old entry, dashboard Sale 3, sync", `${cnt(phone)} | ${cnt(ha)}`, "11 | 11", `notes ${J(s.recount.notes)}`);
  runIn(ha, L.fishLog, { ...W, type: "sale", count: 11, price: 1 }); s = sync(phone, ha, b); b = s.base;
  say("  then dashboard sells the rest (11), sync", `${cnt(phone)} | ${cnt(ha)}`, "0 | 0", `notes ${J(s.recount.notes)}`); }
{ const { l } = start(); const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(ha, L.fishLog, { ...W, type: "count", count: 10, date: "2026-02-20" }); runIn(phone, L.fishLog, { ...W, type: "sale", count: 17, price: 1 });
  const s = sync(phone, ha, b);
  say("dashboard Count 10 dated 2026-02-20, phone Sale 17, sync", `${cnt(phone)} | ${cnt(ha)}`, "5 | 5", `notes ${J(s.recount.notes)}`); }
{ const { l } = start(); const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(phone, L.fishLog, { ...W, type: "sale", count: 20, price: 1 }); runIn(ha, L.fishLog, { ...W, type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("phone Sale 20 (all), dashboard Loss 1, sync", `${cnt(phone)} | ${cnt(ha)}`, "0 | 0", `notes ${J(s.recount.notes)}`); }
{ const { lg, l } = start(); const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(phone, L.fishLog, { ...W, type: "loss", count: 1 }); runIn(ha, L.fishEdit, { id: lg[2].id, changes: { date: "2026-01-15" } });
  const s = sync(phone, ha, b); const bp = baseOf(phone), bh = baseOf(ha);
  say("phone Loss 1, dashboard moves the last old entry to 2026-01-15 (first touch on both), sync", `${cnt(phone)} | ${cnt(ha)}`, "14 | 14", `notes ${J(s.recount.notes)} · same base: ${bp === bh}\n      phone base ${bp}`); }
// negative off: Neon 3, old log Added 10 (01-01), Loss 2 (02-01): off -5 at 02-01
{ const l = mk([{ id: "t", name: "T", livestock: [{ name: "Neon", count: 3 }, { name: "Otto", count: 3 }] }], [ent("t", "added", "Neon", 10, "2026-01-01"), ent("t", "loss", "Neon", 2, "2026-02-01")]);
  let g = go(l, L.fishLog, { ...W, type: "loss", count: 3 }); say("negative off: Loss 3 of 3", cnt(g.lists), 0, `base ${baseOf(g.lists)}`);
  g = go(g.lists, L.fishLog, { ...W, type: "added", count: 4 }); say("  then Added 4", cnt(g.lists), 4);
  g = go(l, L.fishLog, { ...W, type: "added", count: 2, date: "2026-01-15" }); say("negative off: Added 2 dated 2026-01-15", cnt(g.lists), 5, res(g));
  g = go(l, L.fishLog, { ...W, type: "loss", count: 6, date: "2026-01-20" }); say("negative off: Loss 6 dated 2026-01-20 (10 there; 2 - 5 clamps)", cnt(g.lists), 0, res(g));
  g = go(l, L.fishLog, { ...W, type: "sale", count: 4, price: 1 }); say("negative off: Sale 4 today (refused, 3 there)", g.r.result.ok ? "saved" : g.r.result.error, `Only 3 Neon On ${today}`); }
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r6-off.txt"), out.join("\n") + "\n");
