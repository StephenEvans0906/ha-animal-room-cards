// Duet round 7 repros for commit 0e154fe (stable row ids). Put this file in test/ and run: node test/duet-round7-repros.js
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
const mk = (livestock = [], log = []) => side({ tanks: [{ uid: "ta", summary: "A", status: "needs_action", description: JSON.stringify({ id: "a", name: "A", livestock }) }],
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

// 1 (DATA): old data, each device touches a different old row, the phone's tank record is newer
{ const ph = mk([{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }]); const ha = ph.fork("h", 0);
  ha.log({ type: "loss", what: "Neon", count: 2 });                       // dashboard
  ph.now = ha.now + 5000; ph.log({ type: "loss", what: "Guppy", count: 1 }); // phone, later
  const r = sync(ph, ha); want("1 two old rows, phone newer", ph.rows(), "Neon 8, Guppy 4"); console.log("    toast:", JSON.stringify(r.notes)); }
// 2 (DATA): phone swaps two old rows' names; the dashboard logs on one of them later and its tank record wins
{ const ph = mk([{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }]); const ha = ph.fork("h", 0);
  etank(ph, [{ orig: "Neon", name: "Guppy", count: 10 }, { orig: "Guppy", name: "Neon", count: 5 }]);
  ha.now = ph.now + 5000; ha.log({ type: "loss", what: "Guppy", count: 1 });
  sync(ph, ha); want("2 swap lost in a sync", ph.rows(), "Guppy 10, Neon 4"); }
// 3 (DATA): names with no a-z or 0-9 share one stable id ("r-a-")
{ const ph = mk(); const ha = ph.fork("h", 0); ph.log({ type: "added", what: "ネオン", count: 6 }); ha.now += 3000; ha.log({ type: "added", what: "グッピー", count: 4 });
  sync(ph, ha); want("3a two new kinds on two devices (order aside)", ph.rows().split(", ").sort().join(", "), "グッピー 4, ネオン 6"); }
{ const ph = mk([{ name: "ネオン", count: 10 }, { name: "グッピー", count: 5 }]); const ha = ph.fork("h", 0);
  ha.log({ type: "loss", what: "グッピー", count: 2 }); ph.now += 3000; ph.log({ type: "loss", what: "ネオン", count: 1 });
  sync(ph, ha); want("3b two old rows on two devices", ph.rows(), "ネオン 9, グッピー 3"); }
// 4 (DATA): after a removal, the stable id is gone, so a row voice makes again gets a time id that differs per device
{ const ph = mk([{ name: "Neon", count: 10 }]); ph.log({ type: "loss", what: "Neon", count: 1 }); etank(ph, []);
  voice(ph, { type: "added", what: "Neon", count: 6 }); const ha = ph.fork("h", 0);
  ph.log({ type: "loss", what: "Neon", count: 1 }); ha.now += 3000; ha.log({ type: "sale", what: "Neon", count: 2 });
  sync(ph, ha); want("4 re-made row touched on two devices", ph.rows(), "Neon 3"); }
// 5 (DATA): Edit Tank renames Neon to Neon Prime and Tetra to Neon in one save; the card logs hand Counts for both
{ const ph = mk([{ name: "Neon", count: 10 }, { name: "Tetra", count: 4 }]); ph.log({ type: "loss", what: "Neon", count: 1 }); const ha = ph.fork("h", 0);
  ha.log({ type: "loss", what: "Tetra", count: 1 });                        // dashboard, before the rename
  ph.now = ha.now + 5000; const e = etank(ph, [{ orig: "Neon", name: "Neon Prime", count: 9 }, { orig: "Tetra", name: "Neon", count: 4 }]);
  console.log("    hand Counts the card logs:", JSON.stringify(e.counted));
  sync(ph, ha); want("5 rename chain, other device's Loss", ph.rows(), "Neon Prime 9, Neon 3"); }
// 6 (DATA): an old row whose entries don't add up (baseline frozen); phone deletes an old entry, dashboard logs a Sale later
{ const d = (k) => FL.localDate(1797300000000 - k * 86400000, -420), ts = (k) => 1797300000000 - k * 86400000;
  const ph = mk([{ name: "Neon", count: 4 }], [{ id: "oC", type: "count", what: "Neon", count: 10, date: d(10), ts: ts(10) }, { id: "oS", type: "sale", what: "Neon", count: 3, date: d(5), ts: ts(5) }]);
  const ha = ph.fork("h", 0); ph.go(FL.fishLogRemove, { id: "oS" });         // phone: Neon 7
  ha.now = ph.now + 5000; ha.log({ type: "sale", what: "Neon", count: 1 });   // dashboard: Neon 3
  sync(ph, ha); want("6 frozen old row, delete + Sale", ph.rows(), "Neon 6"); }
// 7 (DATA): phone removes Neon; Home Assistant adds 3 Neon by voice afterwards; the sync re-applies the removal
{ const ph = mk([{ name: "Neon", count: 10 }]); const ha = ph.fork("h", 0); etank(ph, []);
  ha.now = ph.now + 60000; const v = voice(ha, { type: "added", what: "Neon", count: 3 });
  sync(ph, ha); want("7 newer voice Added after a removal", ph.rows(), "Neon 3"); console.log("    voice entry still in the log, on no row:", ph.L.log.some((i) => P(i.description).id === v)); }
{ const ph = mk([{ name: "Neon", count: 10 }]); const ha = ph.fork("h", 0); etank(ph, []);
  ha.now = ph.now + 60000; etank(ha, [{ orig: "Neon", name: "Neon", count: 12 }]);
  const r = sync(ph, ha); want("7b newer Edit Tank number after a removal", ph.rows(), "Neon 12"); console.log("    toast:", JSON.stringify(r.notes)); }
// 8 (CONFUSING): after a removal, the same kind made again on two devices gives two rows
{ const ph = mk(); ph.log({ type: "added", what: "Neon", count: 5, as_new: true }); etank(ph, []); const ha = ph.fork("h", 0);
  ph.log({ type: "added", what: "Neon", count: 6 }); ha.now += 3000; ha.log({ type: "added", what: "Neon", count: 4 });
  const r = sync(ph, ha); want("8 re-made kind on two devices (round 9: two rows by design, total 10)", ph.rows(), "Neon 4, Neon 2 6"); console.log("    toast:", JSON.stringify(r.notes)); }
