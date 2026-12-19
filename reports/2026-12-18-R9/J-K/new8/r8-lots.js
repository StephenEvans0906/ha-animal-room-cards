// R8: R7 blocker 2 ("lots" rows by history position), both sides of both boundaries, for logging, Edit Entry (count,
// date, type, what) and backdating, plus Move. fishlogic directly (the app and the dashboard card run the same code).
// Run: node r8-lots.js   (REPO env)
const R = require("../new/rlib.js");
const { L, J, P, ent, mk, go, tankOf } = R;
const out = [];
const cnt = (l, nm = "Cherry Shrimp", tid = "t") => { const r = (tankOf(l, tid).livestock || []).find((x) => x.name === nm); return r ? r.count : "(no row)"; };
const r2 = (g, nm, tid) => (g.r.result.ok ? cnt(g.lists, nm, tid) : g.r.result.error);
const say = (label, got, want) => out.push(`${J(got) === J(want) ? "OK   " : "WRONG"} ${label}: ${J(got)}${J(got) === J(want) ? "" : `   (want ${J(want)})`}`);
const lastId = (l) => P(l.log[l.log.length - 1].description).id;
const CS = { tank: "t", what: "Cherry Shrimp" };
// History text: Cherry Shrimp "lots", old Added 20 (2025-01-01), Loss 3 (2025-02-01): 20 until 2025-02-01, then 17 hidden.
const B0 = mk([{ id: "t", name: "T", livestock: [{ name: "Cherry Shrimp", count: "lots" }, { name: "Neon", count: 5 }] }, { id: "u", name: "U", livestock: [] }],
  [ent("t", "added", "Cherry Shrimp", 20, "2025-01-01"), ent("t", "loss", "Cherry Shrimp", 3, "2025-02-01"), ent("t", "added", "Neon", 5, "2025-01-01")]);
// first touch gives the base; show it
const t0 = go(B0, L.fishLog, { ...CS, type: "sale", count: 1, price: 1, date: "2025-06-01" });
const bs = (tankOf(t0.lists, "t").livestock || []).find((x) => x.name === "Cherry Shrimp").base;
out.push(`setup: base after first touch ${J(bs)} · text day ${L.localDate(Number(bs.textAt), R.TZ)}`);
// --- boundary 1, the day the text began (2025-02-01): new entries, no Count yet
say("1a Sale 30 dated 2025-01-31 (20 then)", r2(go(B0, L.fishLog, { ...CS, type: "sale", count: 30, price: 1, date: "2025-01-31" })), "Only 20 Cherry Shrimp On 2025-01-31");
say("1b Sale 20 dated 2025-01-31 (enough then)", r2(go(B0, L.fishLog, { ...CS, type: "sale", count: 20, price: 1, date: "2025-01-31" })), "lots");
say("1c Sale 30 dated 2025-02-01 (text day)", r2(go(B0, L.fishLog, { ...CS, type: "sale", count: 30, price: 1, date: "2025-02-01" })), "lots");
say("1d Loss 30 dated 2025-02-02", r2(go(B0, L.fishLog, { ...CS, type: "loss", count: 30, date: "2025-02-02" })), "lots");
let g = go(B0, L.fishMove, { from: "t", to: "u", what: "Cherry Shrimp", count: 30, date: "2025-01-31" });
say("1e Move 30 dated 2025-01-31", g.r.result.ok ? "saved" : g.r.result.error, "Only 20 Cherry Shrimp On 2025-01-31");
g = go(B0, L.fishMove, { from: "t", to: "u", what: "Cherry Shrimp", count: 30, date: "2025-02-01" });
say("1f Move 30 dated 2025-02-01", g.r.result.ok ? `${J(cnt(g.lists))} / U ${J(cnt(g.lists, "Cherry Shrimp", "u"))}` : g.r.result.error, '"lots" / U 30');
// --- the text period ended by a Count 40 dated 2026-06-01 (logged now, after the text). Entries: Sale 30 2026-03-01 (logged
// before the Count), Sale 5 2026-06-01 (logged before the Count, same day), Move 25 2026-04-01.
let a = go(B0, L.fishLog, { ...CS, type: "sale", count: 30, price: 60, date: "2026-03-01" }); const s1 = lastId(a.lists);
a = go(a.lists, L.fishLog, { ...CS, type: "sale", count: 5, price: 10, date: "2026-06-01" }); const s2 = lastId(a.lists);
a = go(a.lists, L.fishMove, { from: "t", to: "u", what: "Cherry Shrimp", count: 25, date: "2026-04-01" });
const mvOut = a.lists.log.map((x) => P(x.description)).find((d) => d.type === "loss" && d.date === "2026-04-01").id;
a = go(a.lists, L.fishLog, { ...CS, type: "count", count: 40, date: "2026-06-01" }); const cid = lastId(a.lists);
a = go(a.lists, L.fishLog, { ...CS, type: "sale", count: 2, price: 4, date: "2026-07-01" }); const s3 = lastId(a.lists);
const C = a.lists;
out.push(`period: Sale 30 (03-01), Move 25 (04-01), Sale 5 (06-01, logged before the Count), Count 40 (06-01), Sale 2 (07-01): shows ${J(cnt(C))}`);
// new entries around the Count
say("2a new Sale 50 dated 2026-05-31 (before the Count: no number)", r2(go(C, L.fishLog, { ...CS, type: "sale", count: 50, price: 1, date: "2026-05-31" })), 38);
say("2b new Sale 50 dated 2026-06-01 (logged after the Count, same day: after it)", r2(go(C, L.fishLog, { ...CS, type: "sale", count: 50, price: 1, date: "2026-06-01" })), "Only 40 Cherry Shrimp On 2026-06-01");
say("2c new Sale 40 dated 2026-06-01 (enough)", r2(go(C, L.fishLog, { ...CS, type: "sale", count: 40, price: 1, date: "2026-06-01" })), 0);
say("2d new Sale 50 dated 2026-06-02", r2(go(C, L.fishLog, { ...CS, type: "sale", count: 50, price: 1, date: "2026-06-02" })), "Only 40 Cherry Shrimp On 2026-06-02");
say("2e new Loss 50 dated 2025-02-01 (text day)", r2(go(C, L.fishLog, { ...CS, type: "loss", count: 50, date: "2025-02-01" })), 38);
say("2f new Loss 50 dated 2025-01-31 (before: 20)", r2(go(C, L.fishLog, { ...CS, type: "loss", count: 50, date: "2025-01-31" })), "Only 20 Cherry Shrimp On 2025-01-31");
g = go(C, L.fishMove, { from: "t", to: "u", what: "Cherry Shrimp", count: 50, date: "2026-05-31" });
say("2g new Move 50 dated 2026-05-31", g.r.result.ok ? `${J(cnt(g.lists))} / U ${J(cnt(g.lists, "Cherry Shrimp", "u"))}` : g.r.result.error, "38 / U 75");
g = go(C, L.fishMove, { from: "t", to: "u", what: "Cherry Shrimp", count: 50, date: "2026-06-02" });
say("2h new Move 50 dated 2026-06-02", g.r.result.ok ? "saved" : g.r.result.error, "Only 40 Cherry Shrimp On 2026-06-02");
// Edit Entry on entries of the text period
say("3a Edit Sale 30 (03-01) → 80", r2(go(C, L.fishEdit, { id: s1, changes: { count: 80 } })), 38);
say("3b Edit Sale 30 (03-01) date → 2026-05-31", r2(go(C, L.fishEdit, { id: s1, changes: { date: "2026-05-31" } })), 38);
say("3c Edit Sale 30 (03-01) date → 2025-02-01 (text day)", r2(go(C, L.fishEdit, { id: s1, changes: { date: "2025-02-01" } })), 38);
say("3d Edit Sale 30 (03-01) date → 2025-01-31 (20 then)", r2(go(C, L.fishEdit, { id: s1, changes: { date: "2025-01-31" } })), "Only 20 Cherry Shrimp On 2025-01-31");
say("3e Edit Sale 30 (03-01) date → 2026-06-01 (keeps its logging time: before the Count)", r2(go(C, L.fishEdit, { id: s1, changes: { date: "2026-06-01" } })), 38);
say("3f Edit Sale 30 (03-01) date → 2026-06-02 (after the Count: 40)", r2(go(C, L.fishEdit, { id: s1, changes: { date: "2026-06-02" } })), 8);
say("3g Edit Sale 30 (03-01) → 45, date 2026-06-02", r2(go(C, L.fishEdit, { id: s1, changes: { count: 45, date: "2026-06-02" } })), "Only 40 Cherry Shrimp On 2026-06-02");
say("3h Edit Sale 30 (03-01) type → Loss, count 99", r2(go(C, L.fishEdit, { id: s1, changes: { type: "loss", count: 99 } })), 38);
say("3i Edit Sale 5 (06-01, before the Count) → 90", r2(go(C, L.fishEdit, { id: s2, changes: { count: 90 } })), 38);
say("3j Edit Move-out Loss 25 (04-01) → 70", r2(go(C, L.fishEdit, { id: mvOut, changes: { count: 70 } })), 38);
// Edit Entry on the entry after the Count
say("4a Edit Sale 2 (07-01) → 41", r2(go(C, L.fishEdit, { id: s3, changes: { count: 41 } })), "Only 40 Cherry Shrimp On 2026-07-01");
say("4b Edit Sale 2 (07-01) → 40", r2(go(C, L.fishEdit, { id: s3, changes: { count: 40 } })), 0);
say("4c Edit Sale 2 (07-01) → 41, date → 2026-05-31 (into the text period)", r2(go(C, L.fishEdit, { id: s3, changes: { count: 41, date: "2026-05-31" } })), 40);
say("4d Edit Sale 2 (07-01) date → 2026-06-01 (logged after the Count: after it), count 41", r2(go(C, L.fishEdit, { id: s3, changes: { count: 41, date: "2026-06-01" } })), "Only 40 Cherry Shrimp On 2026-06-01");
// an entry from another row edited onto the lots row
const N = go(C, L.fishLog, { tank: "t", what: "Neon", type: "sale", count: 3, price: 1, date: "2026-03-05" }); const nid = lastId(N.lists);
say("5a Neon Sale 3 (03-05) edited to Cherry Shrimp, count 60", r2(go(N.lists, L.fishEdit, { id: nid, changes: { what: "Cherry Shrimp", count: 60 } })), 38);
const N2 = go(C, L.fishLog, { tank: "t", what: "Neon", type: "sale", count: 3, price: 1, date: "2026-08-05" }); const nid2 = lastId(N2.lists);
say("5b Neon Sale 3 (08-05) edited to Cherry Shrimp, count 60", r2(go(N2.lists, L.fishEdit, { id: nid2, changes: { what: "Cherry Shrimp", count: 60 } })), "Only 38 Cherry Shrimp On 2026-08-05");
// delete the Count: the text is back; everything dated since the text day has no number
const D = go(C, L.fishLogRemove, { id: cid });
say("6a delete the Count: shows", cnt(D.lists), "lots");
say("6b   then Sale 99 dated 2026-07-02", r2(go(D.lists, L.fishLog, { ...CS, type: "sale", count: 99, price: 1, date: "2026-07-02" })), "lots");
// two Counts after the text: the later-logged one dated earlier
const E = go(C, L.fishLog, { ...CS, type: "count", count: 12, date: "2026-03-15" });
out.push(`7  a second Count 12 dated 2026-03-15 (logged after the first): shows ${J(cnt(E.lists))}`);
say("7a   new Sale 13 dated 2026-04-02 (after Count 12 by date; the Move 25 on 04-01 then takes it to 0)", r2(go(E.lists, L.fishLog, { ...CS, type: "sale", count: 13, price: 1, date: "2026-04-02" })), "Only 0 Cherry Shrimp On 2026-04-02");
say("7b   new Sale 50 dated 2026-03-14 (before both)", r2(go(E.lists, L.fishLog, { ...CS, type: "sale", count: 50, price: 1, date: "2026-03-14" })), 38);
// a Count logged after the text but dated before the text day: the text period is empty
const F = go(B0, L.fishLog, { ...CS, type: "count", count: 9, date: "2025-01-15" });
out.push(`8  Count 9 dated 2025-01-15 (logged now): shows ${J(cnt(F.lists))}`);
say("8a   new Sale 30 dated 2025-03-01", r2(go(F.lists, L.fishLog, { ...CS, type: "sale", count: 30, price: 1, date: "2025-03-01" })), "Only 6 Cherry Shrimp On 2025-03-01");
// text typed a second time after a Count: the first text period
const G = go(C, L.fishTankUpdate, { tank: "t", changes: { livestock: tankOf(C, "t").livestock.map((x) => (x.name === "Cherry Shrimp" ? { ...x, count: "lots" } : x)) } });
out.push(`9  then Edit Tank 'lots' again today: shows ${J(cnt(G.lists))} · base ${J((tankOf(G.lists, "t").livestock || []).find((x) => x.name === "Cherry Shrimp").base)}`);
say("9a   Edit Sale 30 (03-01, first text period) → 31", r2(go(G.lists, L.fishEdit, { id: s1, changes: { count: 31 } })), "lots");
say("9b   Edit Sale 30 (03-01) date → 2026-03-02", r2(go(G.lists, L.fishEdit, { id: s1, changes: { date: "2026-03-02" } })), "lots");
say("9c   new Sale 30 dated 2026-03-10 (first text period)", r2(go(G.lists, L.fishLog, { ...CS, type: "sale", count: 30, price: 1, date: "2026-03-10" })), "lots");
say("9d   new Sale 50 dated 2026-08-01 (between the Count and the new text: 38)", r2(go(G.lists, L.fishLog, { ...CS, type: "sale", count: 50, price: 1, date: "2026-08-01" })), "Only 38 Cherry Shrimp On 2026-08-01");
say("9e   Edit Sale 2 (07-01, between) → 41", r2(go(G.lists, L.fishEdit, { id: s3, changes: { count: 41 } })), "Only 40 Cherry Shrimp On 2026-07-01");
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r8-lots" + (process.env.TAG || "") + ".txt"), out.join("\n") + "\n");
