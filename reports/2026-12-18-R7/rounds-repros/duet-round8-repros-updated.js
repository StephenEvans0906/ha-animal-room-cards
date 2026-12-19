// Duet round 8 repros for commit 23b7851. Put this file in test/ and run: node test/duet-round8-repros.js
// Each line prints got and want; "BAD" marks a finding. voice() stands in for script.fish_log: an entry with no rid or row,
// and a plain row it makes or bumps. sync() is sync.js as test71's two(): records matched by id, newer `updated` wins
// (tie: Home Assistant), deletion markers both ways, then fish_recount on the phone with its pre-sync {rows, gone}.
const FL = require("../app/www/fishlogic.js");
const SY = require("../app/www/sync.js");
const P = (s) => JSON.parse(s);
const want = (k, got, w) => console.log(`${got === w ? "ok " : "BAD"} ${k}: got ${JSON.stringify(got)} | want ${JSON.stringify(w)}`);
function applyOps(L, ops, st) { for (const o of ops) { if (o.op === "add") L[o.list].push({ uid: st.p + st.n++, summary: o.summary, status: "needs_action", description: o.description }); else if (o.op === "remove") L[o.list] = L[o.list].filter((x) => x.uid !== o.uid); else { const it = L[o.list].find((x) => x.uid === o.uid); it.description = o.description; } } }
function side(L, now, p) {
  const st = { n: 1, p }, x = { L, now };
  x.go = (f, args) => { const r = f(x.L, args, { now: (x.now += 1000), tz: -420 }); if (r.result.ok) applyOps(x.L, r.ops, st); return r.result; };
  x.tk = () => P(x.L.tanks.find((i) => P(i.description).id === "a").description);
  x.set = (t) => { x.L.tanks.find((i) => P(i.description).id === "a").description = JSON.stringify(t); };
  x.rows = () => x.tk().livestock.map((r) => `${r.name} ${r.count}`).join(", ");
  x.log = (o) => x.go(FL.fishLog, { tank: "a", ...o });
  x.fork = (p2, dt) => { x.base = SY.baseOf(x.L); const y = side(P(JSON.stringify(x.L)), x.now + dt, p2); y.base = x.base; return y; };
  x.pre = () => { const t = x.tk(); return { rows: t.livestock.filter((r) => r.base).map((row) => ({ tank: "a", row })), gone: Array.isArray(t.gone) ? { a: t.gone } : {}, goneAt: t.goneAt ? { a: t.goneAt } : {} }; };
  return x;
}
const mk = (livestock = [], log = [], tank = {}) => side({ tanks: [{ uid: "ta", summary: "A", status: "needs_action", description: JSON.stringify({ id: "a", name: "A", livestock, ...tank }) }],
  log: log.map((e, k) => ({ uid: "o" + k, summary: "old", status: "needs_action", description: JSON.stringify({ tankId: "a", ...e }) })), supplies: [], deleted: [] }, 1797300000000, "x");
// round 9: the real sync.js planSync (base: the lists at the fork or the last sync, so joinGone runs when a tank changed
// on both sides), then fish_recount on the phone with its pre-sync {rows, gone, goneAt}, then the follow-up sync
let U = 1;
const applyPlan = (L, ops) => { for (const o of ops) { if (o.op === "add") L[o.list].push({ uid: "s" + U++, summary: o.summary, status: o.status || "needs_action", description: o.description });
  else if (o.op === "remove") L[o.list] = L[o.list].filter((i) => i.uid !== o.uid);
  else { const it = L[o.list].find((i) => i.uid === o.uid); it.description = o.description; if (o.rename) it.summary = o.rename; } } };
function sync(ph, ha) {
  const pre = ph.pre(); ph.now = ha.now = Math.max(ph.now, ha.now);
  const plan = SY.planSync({ phone: ph.L, ha: ha.L, base: ph.base || null, now: ph.now });
  applyPlan(ph.L, plan.phoneOps); applyPlan(ha.L, plan.haOps);
  const r = ph.go(FL.fishRecount, pre);
  const plan2 = SY.planSync({ phone: ph.L, ha: ha.L, base: SY.baseOf(ha.L), now: ph.now });
  applyPlan(ha.L, plan2.haOps); applyPlan(ph.L, plan2.phoneOps); ph.base = ha.base = SY.baseOf(ph.L); return r;
}
const voice = (x, o) => { const id = "ha-" + (x.now += 7); x.L.log.push({ uid: "v" + id, summary: "voice", status: "needs_action", description: JSON.stringify({ id, tankId: "a", ...o, date: FL.localDate(x.now, -420), ts: x.now, source: "ha", updated: x.now }) });
  const t = x.tk(); let r = t.livestock.find((r) => r.name.toLowerCase() === o.what.toLowerCase());
  if (!r && o.type === "added") { r = { name: o.what, count: 0 }; t.livestock.push(r); }
  if (r) r.count = Math.max(0, r.count + (o.type === "loss" || o.type === "sale" ? -o.count : o.count)); t.updated = x.now; x.set(t); return id; };
// Edit Tank as the card saves it (cards/animal-room-cards.js ~1697-1701 and 1827-1845): rows found by data-orig, new rows
// fresh, then a hand Count for each row whose count differs from the count of the row that had its name when the form opened
const etank = (x, specs) => {
  const raw = x.tk(), prev = raw.livestock || [];
  const ls = specs.map((s) => { const p = s.orig ? prev.find((r) => r.name === s.orig) : null; const keep = p ? (({ renamedFrom, fresh, ...k }) => k)(p) : {};
    return { ...keep, name: s.name, count: s.count, ...(s.orig && s.orig !== s.name ? { renamedFrom: s.orig } : {}), ...(!s.orig ? { fresh: true } : {}) }; });
  const was = new Map(prev.map((r) => [r.name, r.count == null ? null : +r.count])), counted = [];
  for (const r of ls) { if (r.count == null) continue; const prior = r.renamedFrom ? r.renamedFrom : r.fresh ? null : r.name;
    if (prior && was.has(prior)) { if (was.get(prior) !== r.count) counted.push(r); } else counted.push(r); }
  const res = x.go(FL.fishTankUpdate, { tank: "a", changes: { livestock: ls } });
  for (const c of counted) x.log({ type: "count", what: c.name, count: c.count, extra: { hand: true } });
  return { res, counted: counted.map((c) => c.name) };
};
const d = (k) => FL.localDate(1797300000000 - k * 86400000, -420), ts = (k) => 1797300000000 - k * 86400000;
const frozen = () => mk([{ name: "Neon", count: 4 }], [{ id: "oC", type: "count", what: "Neon", count: 10, date: d(10), ts: ts(10) }, { id: "oS", type: "sale", what: "Neon", count: 3, date: d(5), ts: ts(5) }]);

// 1 (DATA): a Loss logged on the dashboard BEFORE the phone's removal keeps the removed row (step 1 counts any entry not in gone as "since")
{ const ph = mk([{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }]); const ha = ph.fork("h", 500);
  ha.log({ type: "loss", what: "Neon", count: 1 });                          // dashboard, first
  ph.now = ha.now + 60000; etank(ph, [{ orig: "Guppy", name: "Guppy", count: 5 }]); // phone removes Neon, later
  ha.now = ph.now + 60000; ha.go(FL.fishTankUpdate, { tank: "a", changes: { wcDays: 3 } }); // dashboard: water-change days, last
  const r = sync(ph, ha); want("1 removal after the Loss stands", ph.rows(), "Guppy 5"); console.log("    toast:", JSON.stringify(r.notes)); }
// 2 (DATA): one save removes Guppy and renames Neon to Guppy; Guppy's old voice entries move onto the renamed row
{ const x = mk([{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }]); voice(x, { type: "added", what: "Guppy", count: 2 });
  etank(x, [{ orig: "Neon", name: "Guppy", count: 10 }]); console.log("    after save:", x.rows(), "gone:", JSON.stringify(x.tk().gone));
  x.log({ type: "loss", what: "Guppy", count: 1 }); want("2 renamed row after a Loss 1", x.rows(), "Guppy 9"); }
// 2b (DATA): the same save on the phone, the dashboard's tank record wins: two rows share one id
{ const ph = mk([{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }]); const ha = ph.fork("h", 500);
  etank(ph, [{ orig: "Neon", name: "Guppy", count: 10 }]); ha.now = ph.now + 60000; ha.log({ type: "loss", what: "Neon", count: 1 });
  sync(ph, ha); want("2b after sync", ph.rows(), "Guppy 9"); console.log("    ids:", ph.tk().livestock.map((r) => r.base && r.base.rid).join(", ")); }
// 3 (DATA): -2 ids when the gone lists differ: the dashboard made and removed a Neon (-2), the phone made its own Neon (-2)
for (const win of ["dash", "phone"]) { const ph = mk([], [], { gone: ["r-a-neon"] }); const ha = ph.fork("h", 500);
  ha.log({ type: "added", what: "Neon", count: 4, as_new: true }); etank(ha, []);
  ph.log({ type: "added", what: "Neon", count: 6, as_new: true });
  const last = win === "dash" ? ha : ph; last.now = Math.max(ph.now, ha.now) + 60000; last.go(FL.fishTankUpdate, { tank: "a", changes: { wcDays: 3 } });
  const r = sync(ph, ha); want(`3 ${win} record newer: the phone's Neon`, ph.rows(), "Neon 6"); console.log("    toast:", JSON.stringify(r.notes)); }
// 4 (DATA): a frozen entry EDITED on the dashboard (not deleted); the phone's record wins
{ const ph = frozen(); const ha = ph.fork("h", 500); ha.go(FL.fishEdit, { id: "oS", changes: { count: 1 } }); // dashboard: Sale 3 -> 1, Neon 6
  ph.now = ha.now + 5000; ph.log({ type: "loss", what: "Neon", count: 1 });                                     // phone: Neon 3
  sync(ph, ha); want("4 edit of a frozen Sale + Loss", ph.rows(), "Neon 5"); }
{ const ph = frozen(); const ha = ph.fork("h", 500); ha.go(FL.fishEdit, { id: "oS", changes: { type: "added" } });
  ph.now = ha.now + 5000; ph.log({ type: "loss", what: "Neon", count: 1 }); sync(ph, ha); want("4b frozen Sale -> Added + Loss", ph.rows(), "Neon 9"); }
// 5 (DATA): a row frozen by the round-7 build has no eff, so step 5 skips it (round-7 finding 6 stays on that data)
{ const ph = frozen(); ph.log({ type: "loss", what: "Neon", count: 1 }); const t = ph.tk(); delete t.livestock[0].base.eff; ph.set(t);
  const ha = ph.fork("h", 500); ha.go(FL.fishLogRemove, { id: "oS" }); ph.now = ha.now + 5000; ph.log({ type: "loss", what: "Neon", count: 1 });
  sync(ph, ha); want("5 frozen without eff: delete + Loss (round-7 build only; not changed in round 9)", ph.rows(), "Neon 4"); }
// 6 (DATA): hash collisions: "🐠🐸" and "🐡🐙" share an id, so do "🦐🦀" and "🦑🧡"
{ const ph = mk(); const ha = ph.fork("h", 500); ph.log({ type: "added", what: "🐠🐸", count: 3, as_new: true }); ha.log({ type: "added", what: "🐡🐙", count: 2, as_new: true });
  sync(ph, ha); want("6a two new emoji kinds", ph.rows(), "🐡🐙 2, 🐠🐸 3"); }
{ const ph = mk([{ name: "🦐🦀", count: 10 }, { name: "🦑🧡", count: 5 }]); const ha = ph.fork("h", 500);
  ha.log({ type: "loss", what: "🦑🧡", count: 1 }); ph.now = ha.now + 5000; ph.log({ type: "loss", what: "🦐🦀", count: 1 });
  sync(ph, ha); want("6b two old emoji rows", ph.rows(), "🦐🦀 9, 🦑🧡 4"); }
// 7 (CONFUSING): changes the After Sync toast doesn't mention: a frozen delete coming out (step 5), a rename dropped as a duplicate
{ const ph = frozen(); ph.log({ type: "loss", what: "Neon", count: 1 }); const ha = ph.fork("h", 500); ha.go(FL.fishLogRemove, { id: "oS" });
  ph.now = ha.now + 5000; ph.log({ type: "loss", what: "Neon", count: 1 }); const b = ph.rows(); const r = sync(ph, ha);
  want("7a step 5 changed the number", `${b} -> ${ph.rows()}`, "Neon 2 -> Neon 5"); want("7a toast says it", (r.notes || []).length > 0, true); }
{ const ph = mk([{ name: "Neon", count: 10 }]); const ha = ph.fork("h", 500); etank(ph, [{ orig: "Neon", name: "Tetra", count: 10 }]);
  ha.now = ph.now + 5000; ha.log({ type: "added", what: "Tetra", count: 4, as_new: true }); const r = sync(ph, ha);
  want("7b phone's rename dropped", ph.rows(), "Neon 10, Tetra 4"); want("7b toast says it", (r.notes || []).length > 0, true); }
