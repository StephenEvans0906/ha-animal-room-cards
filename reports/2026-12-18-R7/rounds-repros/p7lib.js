const FL = require(process.env.REPO + "/app/www/fishlogic.js");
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
    const gone = [...was.keys()].filter((n) => !ls.some((r) => r.name === n));
    const counted = [];
    for (const r of ls) { if (r.count == null) continue; if (was.has(r.name)) { if (was.get(r.name) !== r.count) counted.push({ name: r.name, count: r.count, from: was.get(r.name) }); } else if (!gone.some((n) => was.get(n) === r.count)) counted.push({ name: r.name, count: r.count, from: null }); }
    const res = x.go(FL.fishTankUpdate, { tank: tid, changes: { livestock: ls, ...other } });
    if (!res.ok) return res;
    for (const c of counted) x.log({ tank: tid, type: "count", what: c.name, count: c.count, extra: { hand: true } });
    return res;
  };
  x.fork = (p2, dt = 0) => side(JSON.parse(JSON.stringify(x.L)), x.now + dt, p2);
  x.rowsNow = () => { const rows = [], gone = {}; for (const it of x.L.tanks) { const t = P(it.description); for (const row of t.livestock || []) if (row && row.base) rows.push({ tank: t.id, row }); if (Array.isArray(t.gone) && t.gone.length) gone[t.id] = t.gone; } return { rows, gone }; };
  return x;
}
// sync as sync.js: records matched by id, newer `updated` wins (tie: HA); deletion markers both ways
function sync(phone, ha) {
  const pre = phone.rowsNow();
  const upd = (it) => { const d = P(it.description); return typeof d.updated === "number" ? d.updated : 0; };
  const out = {};
  for (const list of ["tanks", "log", "supplies", "deleted"]) {
    const m = new Map();
    for (const it of ha.L[list]) m.set(P(it.description).id, it);
    for (const it of phone.L[list]) { const id = P(it.description).id, h = m.get(id); if (!h || upd(it) > upd(h)) m.set(id, it); }
    out[list] = [...m.values()].map((i) => ({ ...i }));
  }
  const dead = new Map(out.deleted.map((i) => [P(i.description).id, P(i.description).deleted]));
  out.log = out.log.filter((i) => !(dead.has(P(i.description).id) && upd(i) <= dead.get(P(i.description).id)));
  phone.L = JSON.parse(JSON.stringify(out)); ha.L = JSON.parse(JSON.stringify(out));
  phone.now = ha.now = Math.max(phone.now, ha.now);
  const r = phone.go(FL.fishRecount, pre);
  ha.L = JSON.parse(JSON.stringify(phone.L));
  return r;
}
module.exports = { FL, mk, sync, P };
