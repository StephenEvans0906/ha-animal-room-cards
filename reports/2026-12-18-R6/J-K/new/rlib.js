// Helpers for the R3 regression scripts. Code from REPO (default /root/w/c2-J) and REPO_OLD (default /root/w/c2-J-main).
process.env.TZ = "America/Phoenix";
const path = require("path");
const REPO = process.env.REPO || process.env.REPO_NEW || "/root/w/c2-J";
const REPO_OLD = process.env.REPO_OLD || "/root/w/c2-J-main";
const L = require(path.join(REPO, "app/www/fishlogic.js"));
const S = require(path.join(REPO, "app/www/sync.js"));
const ST = require(path.join(REPO, "app/www/store.js"));
const OL = require(path.join(REPO_OLD, "app/www/fishlogic.js"));
const J = JSON.stringify, P = JSON.parse, TZ = -420;
let uidN = 0;
const item = (d, summary) => ({ uid: `u${++uidN}`, summary: summary != null ? summary : d.name || d.id, status: "needs_action", description: J(d) });
const clone = (x) => P(J(x));
function apply(lists, ops) {
  for (const o of ops) {
    if (o.op === "add") lists[o.list].push({ uid: `u${++uidN}`, summary: o.summary, status: o.status || "needs_action", description: o.description });
    else if (o.op === "remove") lists[o.list] = lists[o.list].filter((x) => x.uid !== o.uid);
    else { const it = lists[o.list].find((x) => x.uid === o.uid); it.description = o.description; if (o.rename != null) it.summary = o.rename; }
  }
  return lists;
}
// old-style entry (no fx, no rid): as an old build or the pre-Dec-16 voice script wrote it
let eN = 0;
const ent = (tankId, type, what, count, date, extra = {}) => ({ id: `e${++eN}`, tankId, type, what, count, date, sortKey: L.sortKeyFor(date, Date.parse(date + "T12:00:00-07:00"), TZ), ts: Date.parse(date + "T12:00:00-07:00") + eN, updated: 1, v: 1, ...extra });
const mk = (tanks, log) => ({ tanks: tanks.map((t) => item(t)), log: log.map((e) => item(e, `${e.date} · ${e.type} · ${e.what} · ${e.count}`)), supplies: [], deleted: [] });
const tankOf = (lists, id) => P(lists.tanks.find((x) => P(x.description).id === id).description);
const rows = (lists, id) => (tankOf(lists, id).livestock || []).map((x) => `${x.name} ${J(x.count)}`).join(", ");
const res = (r) => (r.result.ok ? r.result.summary + (r.result.note ? ` | note: ${r.result.note}` : "") + (r.result.kept ? ` | kept: ${r.result.kept}` : "") : `REFUSED ${r.result.error}`);
let NOW = Date.parse("2026-12-18T09:00:00-07:00");
const tick = () => (NOW += 1000);
// run fn on a copy; returns {lists, r}
const go = (lists, fn, args) => { const l = clone(lists); const r = fn(l, args, { now: tick(), tz: TZ }); if (r.result.ok) apply(l, r.ops); return { lists: l, r }; };
const idOf = (lists, pred) => lists.log.map((x) => P(x.description)).find(pred).id;
module.exports = { L, S, ST, OL, J, P, TZ, REPO, REPO_OLD, item, clone, apply, ent, mk, tankOf, rows, res, go, idOf, tick, get NOW() { return NOW; } };
// a sync as the app does it: planSync, both sides applied, the phone's fish_recount with its rows from before, a follow-up sync
const rowsNow = (lists) => {
  const rws = [], gone = {};
  for (const it of lists.tanks) { const t = P(it.description); for (const row of t.livestock || []) if (row && typeof row === "object" && row.base) rws.push({ tank: t.id, row }); if (Array.isArray(t.gone) && t.gone.length) gone[t.id] = t.gone; }
  return { rows: rws, gone };
};
function syncOnce(phone, ha, base, now) { const plan = S.planSync({ phone, ha, base, now }); apply(phone, plan.phoneOps); apply(ha, plan.haOps); return { plan, base: S.baseOf(phone) }; }
function sync(phone, ha, base) {
  const now = tick(), before = rowsNow(phone);
  let s = syncOnce(phone, ha, base, now);
  const rc = L.fishRecount(phone, before, { now: now + 1, tz: TZ });
  if (rc.result.ok) apply(phone, rc.ops);
  if (rc.result.changed.length) s = syncOnce(phone, ha, s.base, now + 2);
  return { base: s.base, recount: rc.result };
}
// run in place
const runIn = (lists, fn, args) => { const r = fn(lists, args, { now: tick(), tz: TZ }); if (r.result.ok) apply(lists, r.ops); return r; };
Object.assign(module.exports, { sync, syncOnce, rowsNow, runIn });
