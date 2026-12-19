// R9: base.textHist (every text period counts). Single device: lots → Count → lots → Count → lots, entries placed into each
// period and between, edits / backdates / moves between periods; a rename keeps textHist. Two devices: text typed again
// on one or both sides at different times (days apart), each winner, through the real sync.js + the app's recount.
// Run: node r9-texthist.js   (REPO env)
const R = require("./lib9.js");
const { L, S, J, P, ent, mk, clone, tankOf, apply, syncOnce, before } = R;
const out = [];
const say = (label, got, want) => out.push(`${J(got) === J(want) ? "OK   " : "WRONG"} ${label}: ${J(got)}${J(got) === J(want) ? "" : `   (want ${J(want)})`}`);
const at = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00-07:00`);
let NOW = at("2026-12-01");
const runAt = (l, fn, args, now) => { const r = fn(l, args, { now, tz: R.TZ }); if (r.result.ok) apply(l, r.ops); return r; };
const row = (l, nm = "Cherry Shrimp") => (tankOf(l, "t").livestock || []).find((x) => x.name === nm);
const cnt = (l, nm) => { const r = row(l, nm); return r ? r.count : "(no row)"; };
const res = (l, r, nm) => (r.result.ok ? cnt(l, nm) : r.result.error);
const lastId = (l) => P(l.log[l.log.length - 1].description).id;
const CS = { tank: "t", what: "Cherry Shrimp" };
const setText = (l, now, nm = "Cherry Shrimp") => runAt(l, L.fishTankUpdate, { tank: "t", changes: { livestock: tankOf(l, "t").livestock.map((x) => (x.name === nm ? { ...x, count: "lots" } : { ...x })) } }, now);
const try_ = (l, fn, args, now, nm) => { const c = clone(l); return res(c, runAt(c, fn, args, now), nm); };
function syncAt(phone, ha, base, now) { const b4 = before(phone); let s = syncOnce(phone, ha, base, now); const rc = L.fishRecount(phone, b4, { now: now + 1, tz: R.TZ }); if (rc.result.ok) apply(phone, rc.ops); if (rc.result.changed.length) s = syncOnce(phone, ha, s.base, now + 2); return s.base; }
// Base: history text. Old Added 20 (2025-01-01), Loss 3 (2025-02-01); "lots"; Neon 5.
const B0 = () => mk([{ id: "t", name: "T", livestock: [{ name: "Cherry Shrimp", count: "lots" }, { name: "Neon", count: 5 }] }, { id: "u", name: "U", livestock: [] }],
  [ent("t", "added", "Cherry Shrimp", 20, "2025-01-01"), ent("t", "loss", "Cherry Shrimp", 3, "2025-02-01"), ent("t", "added", "Neon", 5, "2025-01-01")]);
// ---- A: one device, three text periods.
// P1: history text (from 2025-02-01). Sale 30 2026-03-01 (P1). Count 40 dated 2026-06-01 (logged Dec 1). 
// P2: lots typed Dec 3. Sale 50 dated Dec 4 (P2). Count 10 dated Dec 6 (logged Dec 7).
// P3: lots typed Dec 9. Sale 60 dated Dec 10 (P3).
{
  const l = B0();
  const sP1 = (runAt(l, L.fishLog, { ...CS, type: "sale", count: 30, price: 1, date: "2026-03-01" }, at("2026-12-01", 8)), lastId(l));
  runAt(l, L.fishLog, { ...CS, type: "count", count: 40, date: "2026-06-01" }, at("2026-12-01", 9)); const c1 = lastId(l);
  out.push(`A setup: Sale 30 (2026-03-01) in P1, Count 40 (06-01): ${J(cnt(l))}`);
  setText(l, at("2026-12-03"));
  const sP2 = (runAt(l, L.fishLog, { ...CS, type: "sale", count: 50, price: 1, date: "2026-12-04" }, at("2026-12-04")), lastId(l));
  runAt(l, L.fishLog, { ...CS, type: "count", count: 10, date: "2026-12-06" }, at("2026-12-07")); const c2 = lastId(l);
  out.push(`A lots Dec 3, Sale 50 (Dec 4), Count 10 (Dec 6, logged Dec 7): ${J(cnt(l))}`);
  setText(l, at("2026-12-09"));
  const r60 = runAt(l, L.fishLog, { ...CS, type: "sale", count: 60, price: 1, date: "2026-12-10" }, at("2026-12-10")); const sP3 = lastId(l);
  out.push(`A lots Dec 9, Sale 60 (Dec 10): ${r60.result.ok ? "saved" : r60.result.error} · ${J(cnt(l))} · base ${J(row(l).base)}`);
  const N = at("2026-12-12");
  say("A1 edit P1 Sale 30 → 31", try_(l, L.fishEdit, { id: sP1, changes: { count: 31 } }, N), "lots");
  say("A2 edit P2 Sale 50 → 51", try_(l, L.fishEdit, { id: sP2, changes: { count: 51 } }, N), "lots");
  say("A3 edit P3 Sale 60 → 61", try_(l, L.fishEdit, { id: sP3, changes: { count: 61 } }, N), "lots");
  say("A4 new Sale 80 dated 2026-04-01 (P1)", try_(l, L.fishLog, { ...CS, type: "sale", count: 80, price: 1, date: "2026-04-01" }, N), "lots");
  say("A5 new Sale 80 dated Dec 5 (P2)", try_(l, L.fishLog, { ...CS, type: "sale", count: 80, price: 1, date: "2026-12-05" }, N), "lots");
  say("A6 new Sale 80 dated Dec 11 (P3)", try_(l, L.fishLog, { ...CS, type: "sale", count: 80, price: 1, date: "2026-12-11" }, N), "lots");
  // between periods: after Count 40 (06-01) and before Dec 3 the number was 40 (Sale 50 / 60 came later)
  say("A7 new Sale 41 dated 2026-07-01 (between P1 and P2: 40 then)", try_(l, L.fishLog, { ...CS, type: "sale", count: 41, price: 1, date: "2026-07-01" }, N), "Only 40 Cherry Shrimp On 2026-07-01");
  say("A8 new Sale 40 dated 2026-07-01 (between, enough)", try_(l, L.fishLog, { ...CS, type: "sale", count: 40, price: 1, date: "2026-07-01" }, N), "lots");
  say("A9 new Sale 11 dated Dec 7 (between P2 and P3: Count 10 then)", try_(l, L.fishLog, { ...CS, type: "sale", count: 11, price: 1, date: "2026-12-07" }, N), "Only 10 Cherry Shrimp On 2026-12-07");
  say("A10 new Sale 11 dated Dec 6 logged after the Count (Count's day, after it)", try_(l, L.fishLog, { ...CS, type: "sale", count: 11, price: 1, date: "2026-12-06" }, N), "Only 10 Cherry Shrimp On 2026-12-06");
  say("A11 move P1 Sale 30 to 2026-07-01 (between: 40 then)", try_(l, L.fishEdit, { id: sP1, changes: { date: "2026-07-01" } }, N), "lots");
  say("A12 P2 Sale 50 backdated to 2026-07-01 (between: 40 then)", try_(l, L.fishEdit, { id: sP2, changes: { date: "2026-07-01" } }, N), "Only 40 Cherry Shrimp On 2026-07-01");
  say("A13 P2 Sale 50 moved to Dec 10 (P3)", try_(l, L.fishEdit, { id: sP2, changes: { date: "2026-12-10" } }, N), "lots");
  say("A14 P3 Sale 60 backdated to 2026-04-01 (P1)", try_(l, L.fishEdit, { id: sP3, changes: { date: "2026-04-01" } }, N), "lots");
  say("A15 P3 Sale 60 backdated to Dec 7 (between: 10)", try_(l, L.fishEdit, { id: sP3, changes: { date: "2026-12-07" } }, N), "Only 10 Cherry Shrimp On 2026-12-07");
  say("A16 P1 Sale 30 → Dec 4 (P2)", try_(l, L.fishEdit, { id: sP1, changes: { date: "2026-12-04" } }, N), "lots");
  say("A17 new Sale 18 dated 2025-01-31 (before P1: 20)", try_(l, L.fishLog, { ...CS, type: "sale", count: 21, price: 1, date: "2025-01-31" }, N), "Only 20 Cherry Shrimp On 2025-01-31");
  { const c = clone(l); runAt(c, L.fishLogRemove, { id: c2 }, N); say("A18 delete Count 10 (P2 runs on into P3), then Sale 80 dated Dec 7", try_(c, L.fishLog, { ...CS, type: "sale", count: 80, price: 1, date: "2026-12-07" }, N + 1), "lots"); }
  { const c = clone(l); const r = runAt(c, L.fishMove, { from: "t", to: "u", what: "Cherry Shrimp", count: 70, date: "2026-12-05" }, N); say("A19 Move 70 dated Dec 5 (P2)", r.result.ok ? `${J(cnt(c))} / U ${J((tankOf(c, "u").livestock || [])[0] && tankOf(c, "u").livestock[0].count)}` : r.result.error, '"lots" / U 70'); }
  // a fourth Count, then lots again: the earlier periods still hold
  { const c = clone(l); runAt(c, L.fishLog, { ...CS, type: "count", count: 5, date: "2026-12-11" }, N); setText(c, N + 3600e3); say("A20 Count 5 + lots a 4th time, then edit P1 Sale 30 → 31", try_(c, L.fishEdit, { id: sP1, changes: { count: 31 } }, N + 7200e3), "lots");
    say("A21   and the base keeps 3 earlier starts", (row(c).base.textHist || []).length, 3); }
  // rename keeps textHist
  { const c = clone(l); runAt(c, L.fishTankUpdate, { tank: "t", changes: { livestock: tankOf(c, "t").livestock.map((x) => (x.name === "Cherry Shrimp" ? { ...x, name: "Red Cherry", renamedFrom: "Cherry Shrimp" } : { ...x })) } }, N);
    say("A22 rename Cherry Shrimp → Red Cherry: textHist kept", J(row(c, "Red Cherry").base.textHist), J(row(l).base.textHist));
    say("A23   then edit P1 Sale 30 → 31", try_(c, L.fishEdit, { id: sP1, changes: { count: 31 } }, N + 1000, "Red Cherry"), "lots");
    say("A24   then edit P2 Sale 50 → 51", try_(c, L.fishEdit, { id: sP2, changes: { count: 51 } }, N + 1000, "Red Cherry"), "lots"); }
  // rename + lots again in the same save
  { const c = clone(l); runAt(c, L.fishLog, { ...CS, type: "count", count: 5, date: "2026-12-11" }, N);
    runAt(c, L.fishTankUpdate, { tank: "t", changes: { livestock: tankOf(c, "t").livestock.map((x) => (x.name === "Cherry Shrimp" ? { ...x, name: "Red Cherry", renamedFrom: "Cherry Shrimp", count: "lots" } : { ...x })) } }, N + 1000);
    say("A25 Count 5, then rename + lots in one save: edit P1 Sale 30 → 31", try_(c, L.fishEdit, { id: sP1, changes: { count: 31 } }, N + 2000, "Red Cherry"), "lots"); }
}
// ---- B: two devices. Synced at: Sale 30 (03-01, P1), Count 40 (06-01) logged Dec 1. 
// Then: one side types lots again (Dec 3 or Dec 5), the other side does other things; each winner.
function startB() {
  const l = B0();
  runAt(l, L.fishLog, { ...CS, type: "sale", count: 30, price: 1, date: "2026-03-01" }, at("2026-12-01", 8)); const s1 = lastId(l);
  runAt(l, L.fishLog, { ...CS, type: "count", count: 40, date: "2026-06-01" }, at("2026-12-01", 9));
  const s = { phone: clone(l), ha: clone(l) }; return { s, b: S.baseOf(s.phone), s1 };
}
const neon = (l, now) => runAt(l, L.fishLog, { tank: "t", what: "Neon", type: "loss", count: 1 }, now); // touches the tank record
const both = (s, f) => `${f(s.phone)} | ${f(s.ha)}`;
for (const [who, other] of [["phone", "ha"], ["ha", "phone"]]) {
  for (const winner of [who, other]) {
    const { s, b, s1 } = startB();
    setText(s[who], at("2026-12-03"));
    neon(s[who === winner ? who : other], at("2026-12-04")); // the winner's record is the newer one
    syncAt(s.phone, s.ha, b, at("2026-12-04", 12));
    say(`B1 ${who} types lots again (Dec 3), ${winner} record wins: shows`, both(s, (l) => J(cnt(l))), '"lots" | "lots"');
    out.push(`      textHist after the sync: ${both(s, (l) => J(row(l).base.textHist || null))} · textAt ${both(s, (l) => J(row(l).base.textAt))}`);
    for (const side of ["phone", "ha"]) say(`B1   then ${side} edits P1 Sale 30 → 31`, try_(s[side], L.fishEdit, { id: s1, changes: { count: 31 } }, at("2026-12-05")), "lots");
  }
}
// both sides type text again, days apart, with a Count between on the later side; each winner
for (const winner of ["phone", "ha"]) {
  const { s, b, s1 } = startB();
  setText(s.phone, at("2026-12-03"));
  const r45 = runAt(s.phone, L.fishLog, { ...CS, type: "sale", count: 45, price: 1, date: "2026-12-04" }, at("2026-12-04")); const s45 = lastId(s.phone);
  runAt(s.ha, L.fishLog, { ...CS, type: "count", count: 12, date: "2026-12-06" }, at("2026-12-06"));
  setText(s.ha, at("2026-12-08"));
  const r70 = runAt(s.ha, L.fishLog, { ...CS, type: "sale", count: 70, price: 1, date: "2026-12-09" }, at("2026-12-09")); const s70 = lastId(s.ha);
  neon(s[winner], at("2026-12-10"));
  syncAt(s.phone, s.ha, b, at("2026-12-10", 12));
  out.push(`B2 phone lots Dec 3 + Sale 45 (Dec 4, ${r45.result.ok ? "saved" : r45.result.error}); ha Count 12 (Dec 6), lots Dec 8, Sale 70 (Dec 9, ${r70.result.ok ? "saved" : r70.result.error}); ${winner} record wins: shows ${both(s, (l) => J(cnt(l)))} · textAt/textHist ${both(s, (l) => J([row(l).base.textAt, row(l).base.textHist]))}`);
  for (const side of ["phone", "ha"]) {
    say(`B2   ${winner} wins; ${side} edits P1 Sale 30 → 31`, try_(s[side], L.fishEdit, { id: s1, changes: { count: 31 } }, at("2026-12-11")), "lots");
    say(`B2   ${winner} wins; ${side} edits phone's Sale 45 (Dec 4, phone's period) → 46`, try_(s[side], L.fishEdit, { id: s45, changes: { count: 46 } }, at("2026-12-11")), "lots");
    say(`B2   ${winner} wins; ${side} edits ha's Sale 70 (Dec 9, ha's period) → 71`, try_(s[side], L.fishEdit, { id: s70, changes: { count: 71 } }, at("2026-12-11")), "lots");
  }
}
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r9-texthist.txt"), out.join("\n") + "\n");
