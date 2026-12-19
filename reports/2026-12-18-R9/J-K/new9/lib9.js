// R9 helpers: rlib (new/rlib.js) plus a sync exactly as the app runs it (app.js:518-545): planSync, both sides applied,
// fish_recount with {rows, gone, goneAt} from the phone before the sync, then a follow-up sync if anything changed.
const R = require("../new/rlib.js");
const { L, S, J, P, apply, tick, clone, tankOf } = R;
const before = (lists) => {
  const rows = [], gone = {}, goneAt = {};
  for (const it of lists.tanks) { const t = P(it.description); for (const row of t.livestock || []) if (row && typeof row === "object" && row.base) rows.push({ tank: t.id, row }); if (Array.isArray(t.gone) && t.gone.length) gone[t.id] = t.gone; if (t.goneAt && typeof t.goneAt === "object") goneAt[t.id] = t.goneAt; }
  return { rows, gone, goneAt };
};
function syncOnce(phone, ha, base, now) { const plan = S.planSync({ phone, ha, base, now }); apply(phone, plan.phoneOps); apply(ha, plan.haOps); return { plan, base: S.baseOf(phone) }; }
function sync(phone, ha, base) {
  const now = tick(), b4 = before(phone);
  let s = syncOnce(phone, ha, base, now);
  const rc = L.fishRecount(phone, b4, { now: now + 1, tz: R.TZ });
  if (rc.result.ok) apply(phone, rc.ops);
  if (rc.result.changed.length) s = syncOnce(phone, ha, s.base, now + 2);
  return { base: s.base, recount: rc.result, notes: rc.result.notes };
}
const runIn = (lists, fn, args) => { const r = fn(lists, args, { now: tick(), tz: R.TZ }); if (r.result.ok) apply(lists, r.ops); return r; };
const rowsOf = (l, t = "t") => (tankOf(l, t).livestock || []).map((x) => `${x.name} ${J(x.count)}`).join(", ");
const goneOf = (l, t = "t") => { const tk = tankOf(l, t); return (tk.gone || []).filter((x) => String(x).startsWith("r-")).join(","); };
const lastId = (l) => P(l.log[l.log.length - 1].description).id;
// Edit Tank as the card sends it: rows with base kept, renamedFrom for a rename, fresh for a new row
const editTank = (l, fnRows, t = "t") => runIn(l, L.fishTankUpdate, { tank: t, changes: { livestock: fnRows(tankOf(l, t).livestock.map((x) => ({ ...x }))) } });
module.exports = { ...R, sync, syncOnce, before, runIn, rowsOf, goneOf, lastId, editTank };
