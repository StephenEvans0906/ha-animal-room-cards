// R7: text rows ("lots") with Sales, Losses and Moves around the day the text began, a later Count ending the text,
// Edit Entry on such entries, and made rows with text (one device and two). NOW is 2026-12-18 09:00 Phoenix.
// Run: node r7-text.js   (REPO env; REPO=/root/w/r7-J/cae2d884 for the R6 code; TAG names the output file)
const R = require("../new/rlib.js");
const { L, S, J, P, ent, mk, go, clone, sync, runIn, tankOf } = R;
const out = [];
const rowOf = (l, nm, tid = "t") => (tankOf(l, tid).livestock || []).find((x) => x.name === nm);
const cnt = (l, nm, tid = "t") => { const r = rowOf(l, nm, tid); return r ? r.count : "(no row)"; };
const say = (label, got, want, extra = "") => out.push(`${J(got) === J(want) ? "OK   " : "WRONG"} ${label}: ${J(got)}${J(got) === J(want) ? "" : `   (want ${J(want)})`}${extra ? "\n      " + extra : ""}`);
const r2 = (g, nm = "Neon", tid = "t") => (g.r.result.ok ? cnt(g.lists, nm, tid) : g.r.result.error);
const lastId = (l) => P(l.log[l.log.length - 1].description).id;
const TODAY = "2026-12-18";
// (A) Neon 30 from Added 30 (2026-01-01); "lots" typed in Edit Tank today (text began today)
const A0 = (() => { const l = mk([{ id: "t", name: "T", livestock: [{ name: "Neon", count: 30 }, { name: "Otto", count: 3 }] }, { id: "u", name: "U", livestock: [{ name: "Otto", count: 1 }] }], [ent("t", "added", "Neon", 30, "2026-01-01")]);
  const rs = tankOf(l, "t").livestock.map((x) => ({ ...x })); rs[0].count = "lots"; runIn(l, L.fishTankUpdate, { tank: "t", changes: { livestock: rs } }); return l; })();
out.push(`A: Neon 30, Edit Tank 'lots' today · base ${J(rowOf(A0, "Neon").base)}`);
const W = { tank: "t", what: "Neon" };
say("A1 Sale 50 dated today", r2(go(A0, L.fishLog, { ...W, type: "sale", count: 50, price: 1 })), "lots");
say("A2 Loss 50 dated today", r2(go(A0, L.fishLog, { ...W, type: "loss", count: 50 })), "lots");
let g = go(A0, L.fishMove, { from: "t", to: "u", what: "Neon", count: 50 });
say("A3 Move 50 to U today", g.r.result.ok ? `${J(cnt(g.lists, "Neon"))} / U Neon ${J(cnt(g.lists, "Neon", "u"))}` : g.r.result.error, '"lots" / U Neon 50');
say("A4 Sale 50 dated yesterday (before the text day: 30 then)", r2(go(A0, L.fishLog, { ...W, type: "sale", count: 50, price: 1, date: "2026-12-17" })), "Only 30 Neon On 2026-12-17");
say("A5 Sale 20 dated yesterday (enough then): text stays", r2(go(A0, L.fishLog, { ...W, type: "sale", count: 20, price: 1, date: "2026-12-17" })), "lots");
g = go(A0, L.fishMove, { from: "t", to: "u", what: "Neon", count: 50, date: "2026-12-17" });
say("A6 Move 50 dated yesterday", g.r.result.ok ? "saved" : g.r.result.error, "Only 30 Neon On 2026-12-17");
// later Count ends the text
g = go(A0, L.fishLog, { ...W, type: "sale", count: 50, price: 1 }); const sid = lastId(g.lists);
let g2 = go(g.lists, L.fishLog, { ...W, type: "count", count: 40 });
say("A7 Sale 50 today, then Count 40 today", cnt(g2.lists, "Neon"), 40);
const C40 = g2.lists;
say("A8   then Sale 50 today (text ended: 40)", r2(go(C40, L.fishLog, { ...W, type: "sale", count: 50, price: 1 })), "Only 40 Neon On 2026-12-18");
say("A9   then Sale 10 today", r2(go(C40, L.fishLog, { ...W, type: "sale", count: 10, price: 1 })), 30);
say("A10  then Edit Entry: the Sale 50 (before the Count) → 80", r2(go(C40, L.fishEdit, { id: sid, changes: { count: 80 } })), 40);
say("A11  then delete the Count: text back", r2(go(C40, L.fishLogRemove, { id: lastId(C40) })), "lots");
// Edit Entry on a Sale while the text shows
const S1 = g.lists;
say("A12 Edit Entry: today's Sale 50 → 90", r2(go(S1, L.fishEdit, { id: sid, changes: { count: 90 } })), "lots");
say("A13 Edit Entry: today's Sale 50 dated yesterday (30 then)", r2(go(S1, L.fishEdit, { id: sid, changes: { date: "2026-12-17" } })), "Only 30 Neon On 2026-12-17");
say("A14 Edit Entry: today's Sale 50 → type Loss", r2(go(S1, L.fishEdit, { id: sid, changes: { type: "loss" } })), "lots");
// (B) text from the row's history: Cherry Shrimp "lots", old Added 20 (2025-01-01), Loss 3 (2025-02-01); text begins 2025-02-01
const B0 = mk([{ id: "t", name: "T", livestock: [{ name: "Cherry Shrimp", count: "lots" }] }, { id: "u", name: "U", livestock: [] }],
  [ent("t", "added", "Cherry Shrimp", 20, "2025-01-01"), ent("t", "loss", "Cherry Shrimp", 3, "2025-02-01")]);
const CS = { tank: "t", what: "Cherry Shrimp" };
g = go(B0, L.fishLog, { ...CS, type: "sale", count: 1, price: 1 }); out.push(`B: Cherry Shrimp "lots", old Added 20 (2025-01-01), Loss 3 (2025-02-01) · base after a touch ${J(rowOf(g.lists, "Cherry Shrimp").base)}`);
const cs = (g) => r2(g, "Cherry Shrimp");
say("B1 Sale 30 dated 2025-02-01 (the text day)", cs(go(B0, L.fishLog, { ...CS, type: "sale", count: 30, price: 1, date: "2025-02-01" })), "lots");
say("B2 Sale 30 dated 2025-01-15 (before: 20 then)", cs(go(B0, L.fishLog, { ...CS, type: "sale", count: 30, price: 1, date: "2025-01-15" })), "Only 20 Cherry Shrimp On 2025-01-15");
say("B3 Sale 30 dated 2026-03-01", cs(go(B0, L.fishLog, { ...CS, type: "sale", count: 30, price: 1, date: "2026-03-01" })), "lots");
// a Count dated 2026-06-01 ends the text; afterwards a Sale dated inside the text period (2026-03-01)
g = go(B0, L.fishLog, { ...CS, type: "count", count: 40, date: "2026-06-01" });
say("B4 Count 40 dated 2026-06-01", cnt(g.lists, "Cherry Shrimp"), 40);
const B4 = g.lists;
g2 = go(B4, L.fishLog, { ...CS, type: "sale", count: 30, price: 1, date: "2026-03-01" });
say("B5   then Sale 30 dated 2026-03-01 (row showed 'lots' then; the Count sets 40 after)", cs(g2), 40, g2.r.result.ok ? "" : "(the same Sale logged before the Count was saved: B3)");
say("B6   then Sale 10 dated 2026-03-01", cs(go(B4, L.fishLog, { ...CS, type: "sale", count: 10, price: 1, date: "2026-03-01" })), 40);
// order the other way: Sale 30 (2026-03-01) first, then the Count
g = go(B0, L.fishLog, { ...CS, type: "sale", count: 30, price: 1, date: "2026-03-01" }); g2 = go(g.lists, L.fishLog, { ...CS, type: "count", count: 40, date: "2026-06-01" });
say("B7 Sale 30 dated 2026-03-01 first, then Count 40 dated 2026-06-01", cnt(g2.lists, "Cherry Shrimp"), 40);
const sid2 = P(g.lists.log[g.lists.log.length - 1].description).id;
say("B8   then Edit Entry: that Sale 30 → 31", cs(go(g2.lists, L.fishEdit, { id: sid2, changes: { count: 31 } })), 40);
// Edit Tank text typed again after a Count, then Sale
g = go(B4, L.fishTankUpdate, { tank: "t", changes: { livestock: [{ ...rowOf(B4, "Cherry Shrimp"), count: "lots" }] } });
say("B9 after the Count, Edit Tank 'lots' again, Sale 100 today", cs(go(g.lists, L.fishLog, { ...CS, type: "sale", count: 100, price: 1 })), "lots");
say("B10  …and Sale 100 dated 2026-07-01 (after the Count, before the new text day)", cs(go(g.lists, L.fishLog, { ...CS, type: "sale", count: 100, price: 1, date: "2026-07-01" })), "Only 40 Cherry Shrimp On 2026-07-01");
// (C) the text day in another time zone: "lots" typed 2026-12-18 22:30 Phoenix (2026-12-19 05:30 UTC); Sale dated 12-18
{ const l = mk([{ id: "t", name: "T", livestock: [{ name: "Neon", count: 30 }] }], [ent("t", "added", "Neon", 30, "2026-01-01")]);
  const at = Date.parse("2026-12-18T22:30:00-07:00");
  const r = L.fishTankUpdate(l, { tank: "t", changes: { livestock: [{ name: "Neon", count: "lots" }] } }, { now: at, tz: -420 }); R.apply(l, r.ops);
  const a = L.fishLog(clone(l), { ...W, type: "sale", count: 50, price: 1, date: "2026-12-18" }, { now: at + 60000, tz: -420 });
  const b = L.fishLog(clone(l), { ...W, type: "sale", count: 50, price: 1, date: "2026-12-18" }, { now: at + 60000, tz: 0 });
  out.push(`INFO C text typed 22:30 Phoenix, Sale 50 dated 2026-12-18: dashboard (Phoenix) ${a.result.ok ? "saved" : a.result.error} · phone on UTC ${b.result.ok ? "saved" : b.result.error}`); }
// (D) made rows with text
const D0 = (() => { const l = mk([{ id: "t", name: "T", livestock: [{ name: "Otto", count: 3 }] }], []);
  runIn(l, L.fishLog, { tank: "t", what: "Guppy", type: "added", count: 5, date: "2026-12-01" });
  runIn(l, L.fishTankUpdate, { tank: "t", changes: { livestock: tankOf(l, "t").livestock.map((x) => (x.name === "Guppy" ? { ...x, count: "lots" } : x)) } }); return l; })();
const GW = { tank: "t", what: "Guppy" }; const gid = P(D0.log[0].description).id;
const gu = (g) => r2(g, "Guppy");
say("D1 made row (Added 5 on 12-01), 'lots' today: Sale 9 dated 12-10 (5 then)", gu(go(D0, L.fishLog, { ...GW, type: "sale", count: 9, price: 1, date: "2026-12-10" })), "Only 5 Guppy On 2026-12-10");
say("D2 Sale 9 today", gu(go(D0, L.fishLog, { ...GW, type: "sale", count: 9, price: 1 })), "lots");
g = go(D0, L.fishLog, { ...GW, type: "count", count: 10 }); const cid = lastId(g.lists);
g2 = go(go(g.lists, L.fishLogRemove, { id: cid }).lists, L.fishLogRemove, { id: gid });
say("D3 Count 10, delete it, delete the Added 5", cnt(g2.lists, "Guppy"), "lots");
say("D4 Edit Entry: the Added 5 → 2", gu(go(D0, L.fishEdit, { id: gid, changes: { count: 2 } })), "lots");
say("D5 Edit Entry: the Added 5 to tank U? (no U) → date 2026-11-01", gu(go(D0, L.fishEdit, { id: gid, changes: { date: "2026-11-01" } })), "lots");
g = go(D0, L.fishLogRemove, { id: gid });
say("D6 delete the Added 5 (row stays 'lots'), then Count 4", r2(go(g.lists, L.fishLog, { ...GW, type: "count", count: 4 }), "Guppy"), 4);
say("D7 delete the Added 5, then Edit Tank removes Guppy", J((tankOf(go(g.lists, L.fishTankUpdate, { tank: "t", changes: { livestock: [{ name: "Otto", count: 3 }] } }).lists, "t").livestock || []).map((x) => x.name)), J(["Otto"]));
// two devices: made row given text on one side, its Added deleted on the other side later
{ const l = mk([{ id: "t", name: "T", livestock: [{ name: "Otto", count: 3 }] }], []);
  runIn(l, L.fishLog, { tank: "t", what: "Guppy", type: "added", count: 5, date: "2026-12-01" });
  const phone = clone(l), ha = clone(l); let b = S.baseOf(phone); const id = P(l.log[0].description).id;
  runIn(phone, L.fishTankUpdate, { tank: "t", changes: { livestock: tankOf(phone, "t").livestock.map((x) => (x.name === "Guppy" ? { ...x, count: "lots" } : x)) } });
  runIn(ha, L.fishLogRemove, { id });
  const s = sync(phone, ha, b);
  say("D8 two devices: phone 'lots' on made Guppy, dashboard deletes its Added 5 later", `${J(cnt(phone, "Guppy"))} | ${J(cnt(ha, "Guppy"))}`, '"lots" | "lots"', `notes ${J(s.recount.notes)}`); }
{ const l = mk([{ id: "t", name: "T", livestock: [{ name: "Otto", count: 3 }] }], []);
  runIn(l, L.fishLog, { tank: "t", what: "Guppy", type: "added", count: 5, date: "2026-12-01" });
  const phone = clone(l), ha = clone(l); let b = S.baseOf(phone); const id = P(l.log[0].description).id;
  runIn(ha, L.fishTankUpdate, { tank: "t", changes: { livestock: tankOf(ha, "t").livestock.map((x) => (x.name === "Guppy" ? { ...x, count: "lots" } : x)) } });
  runIn(phone, L.fishLogRemove, { id });
  const s = sync(phone, ha, b);
  say("D9 two devices: dashboard 'lots' on made Guppy, phone deletes its Added 5 later", `${J(cnt(phone, "Guppy"))} | ${J(cnt(ha, "Guppy"))}`, '"lots" | "lots"', `notes ${J(s.recount.notes)}`); }
{ const l = mk([{ id: "t", name: "T", livestock: [{ name: "Otto", count: 3 }] }], []);
  runIn(l, L.fishLog, { tank: "t", what: "Guppy", type: "added", count: 5, date: "2026-12-01" });
  const phone = clone(l), ha = clone(l); let b = S.baseOf(phone); const id = P(l.log[0].description).id;
  runIn(phone, L.fishTankUpdate, { tank: "t", changes: { livestock: tankOf(phone, "t").livestock.map((x) => (x.name === "Guppy" ? { ...x, count: "lots" } : x)) } });
  runIn(phone, L.fishLogRemove, { id }); runIn(ha, L.fishLog, { tank: "t", what: "Otto", type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("D10 two devices: phone 'lots' and deletes the Added 5 (row stays), dashboard Loss 1 Otto later", `${J(cnt(phone, "Guppy"))} | ${J(cnt(ha, "Guppy"))}`, '"lots" | "lots"', `notes ${J(s.recount.notes)}`); }
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r7-text" + (process.env.TAG || "") + ".txt"), out.join("\n") + "\n");
