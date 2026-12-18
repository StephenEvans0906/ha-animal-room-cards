const FL = require(require("path").resolve(process.env.REPO || ".", "app/www/fishlogic.js"));
const SY = require(require("path").resolve(process.env.REPO || ".", "app/www/sync.js"));
function applyOps(L, ops, st) {
  for (const o of ops) {
    if (o.op === "add") L[o.list].push({ uid: "n" + st.p + st.n++, summary: o.summary, status: "needs_action", description: o.description });
    else if (o.op === "remove") L[o.list] = L[o.list].filter((x) => x.uid !== o.uid);
    else { const it = L[o.list].find((x) => x.uid === o.uid); if (!it) throw new Error("op points at a missing item"); it.description = o.description; }
  }
}
const P = (s) => JSON.parse(s);
function mk(tanks = [{ id: "a", name: "A", livestock: [] }, { id: "b", name: "B", livestock: [] }], t0 = 1797300000000) {
  const L = { tanks: tanks.map((t) => ({ uid: "t" + t.id, summary: t.name, status: "needs_action", description: JSON.stringify(t) })), log: [], supplies: [], deleted: [] };
  return side(L, t0, "x");
}
function side(L, now, p) {
  const st = { n: 1, p };
  const x = { L, st, now };
  x.go = (f, args) => { const r = f(x.L, args, { now: (x.now += 1000), tz: -420 }); if (r.result.ok) applyOps(x.L, r.ops, st); return r.result; };
  x.tk = (id) => P(x.L.tanks.find((i) => P(i.description).id === id).description);
  x.set = (id, t) => { x.L.tanks.find((i) => P(i.description).id === id).description = JSON.stringify(t); };
  x.cnt = (id, nm) => { const r = x.tk(id).livestock.find((r) => r.name === nm); return r ? r.count : "none"; };
  x.rows = (id) => x.tk(id).livestock.map((r) => `${r.name}=${r.count}`).join(", ");
  x.log = (o) => x.go(FL.fishLog, o);
  x.ent = (id) => P(x.L.log.find((i) => P(i.description).id === id).description);
  // Edit Tank as the card builds it: specs [{orig, name, count}] (orig "" = new row); then hand Counts like the card
  x.etank = (tid, specs, other = {}) => {
    const raw = x.tk(tid), prevLs = raw.livestock || [];
    const ls = specs.map((s) => {
      const was = s.orig || "";
      const prev = was ? prevLs.find((r) => r.name === was || r.name.toLowerCase() === was.toLowerCase()) : null;
      const keep = prev ? (({ renamedFrom, fresh, ...k }) => k)(prev) : {};
      return { ...keep, name: s.name, count: s.count, ...(was && was !== s.name ? { renamedFrom: was } : {}), ...(!was ? { fresh: true } : {}) };
    });
    const was = new Map(prevLs.map((r) => [r.name, r.count == null ? null : +r.count]));
    const counted = [];
    for (const r of ls) { if (r.count == null) continue; const prior = r.renamedFrom ? r.renamedFrom : r.fresh ? null : r.name;
      if (prior && was.has(prior)) { if (was.get(prior) !== r.count) counted.push({ name: r.name, count: r.count, from: was.get(prior) }); } else counted.push({ name: r.name, count: r.count, from: null }); }
    const res = x.go(FL.fishTankUpdate, { tank: tid, changes: { livestock: ls, ...other } });
    if (!res.ok) return res;
    for (const c of counted) x.log({ tank: tid, type: "count", what: c.name, count: c.count, extra: { hand: true } });
    return res;
  };
  x.fork = (p2, dt = 0) => { x.base = SY.baseOf(x.L); const y = side(JSON.parse(JSON.stringify(x.L)), x.now + dt, p2); y.base = x.base; return y; };
  x.rowsNow = () => { const rows = [], gone = {}, goneAt = {}; for (const it of x.L.tanks) { const t = P(it.description); for (const row of t.livestock || []) if (row && row.base) rows.push({ tank: t.id, row }); if (Array.isArray(t.gone) && t.gone.length) gone[t.id] = t.gone; if (t.goneAt && typeof t.goneAt === "object") goneAt[t.id] = t.goneAt; } return { rows, gone, goneAt }; };
  return x;
}
// sync with the real sync.js planSync (base: the lists at the last sync or fork), then the phone's fish_recount
let U = 1;
function applyPlan(L, ops) { for (const o of ops) { if (o.op === "add") L[o.list].push({ uid: "s" + U++, summary: o.summary, status: o.status || "needs_action", description: o.description });
  else if (o.op === "remove") L[o.list] = L[o.list].filter((x) => x.uid !== o.uid);
  else { const it = L[o.list].find((x) => x.uid === o.uid); it.description = o.description; if (o.rename) it.summary = o.rename; } } }
function sync(phone, ha) {
  const pre = phone.rowsNow();
  const plan = SY.planSync({ phone: phone.L, ha: ha.L, base: phone.base || null, now: Math.max(phone.now, ha.now) });
  applyPlan(phone.L, plan.phoneOps); applyPlan(ha.L, plan.haOps);
  const r = phone.go(FL.fishRecount, pre);
  // the follow-up sync: the recounted phone records go to HA
  const plan2 = SY.planSync({ phone: phone.L, ha: ha.L, base: SY.baseOf(ha.L), now: Math.max(phone.now, ha.now) });
  applyPlan(ha.L, plan2.haOps); applyPlan(phone.L, plan2.phoneOps);
  phone.base = ha.base = SY.baseOf(phone.L);
  r.plan = plan; return r;
}
module.exports = { FL, mk, sync, P };
