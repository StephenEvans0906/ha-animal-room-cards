// Shared harness for item K. Finds the code via REPO (default /root/w/c2-K). Writes nothing in the repo.
// "voice" = a model of Home Assistant's script.fish_log (Jinja). The Jinja source is not in the repo, so the model is
// built from the parts the fixtures prove: the entry fields and summary of fishLog, and the incremental tank change of
// tankEffect (the port's copy of the script's livestock/filter step). check-model.js proves it against all 22 recorded
// Jinja results. Two variants: withFx (the entry also carries fx {tank,row,to,from?,made?}, as AGENTS.md says a fish_log
// entry has) and without fx (as test71's own voice stand-ins are written).
process.env.TZ = "America/Phoenix";
const path = require("path");
const REPO = process.env.REPO || "/root/w/c2-K";
const L = require(path.join(REPO, "app/www/fishlogic.js"));
const S = require(path.join(REPO, "app/www/sync.js"));
const J = JSON.stringify, P = JSON.parse;
const TZ = -420;

function voice(lists, args, { now, withFx = true } = {}) {
  const a = args || {};
  const given = (x) => x !== undefined && x !== null && x !== "";
  const str = (x) => (x == null ? "" : String(x));
  const toInt = (x) => { const n = Math.trunc(Number(x)); return Number.isFinite(n) ? n : 0; };
  const toFloat = (x) => { const n = Number(x); return Number.isFinite(n) ? n : 0; };
  const d = a.date ? str(a.date) : L.localDate(now, TZ);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return { result: { ok: false, error: `Date must be YYYY-MM-DD, not ${d}` }, ops: [] };
  const ev = str(a.type === undefined ? "note" : a.type).toLowerCase().trim();
  const tanks = (lists.tanks || []).map((it) => P(it.description));
  let t = null;
  if (str(a.tank).trim()) {
    const m = L.pickTank(tanks.map((x) => ({ id: x.id, name: x.name, ref: x })), a.tank, true);
    if (m.length !== 1) return { result: { ok: false, error: m.length ? `More than one tank matches ${a.tank}: ${m.map((x) => x.name).join(", ")}` : `No tank matches ${a.tank}` }, ops: [] };
    t = m[0];
  }
  const ids = new Set((lists.log || []).map((it) => (P(it.description) || {}).id));
  let id = `ha-${now}`; for (let i = 2; ids.has(id); i++) id = `ha-${now}-${i}`;
  let e = { id, tankId: t ? t.id : null, type: ev, date: d, sortKey: L.sortKeyFor(d, now, TZ), ts: now, source: "ha", updated: now, v: 1 };
  if (a.what) e.what = a.what;
  if (given(a.count)) e.count = toInt(a.count);
  if (given(a.pct)) e.pct = toInt(a.pct);
  if (given(a.price)) e.price = toFloat(a.price);
  if (a.buyer) e.buyer = a.buyer;
  if (ev === "sale" || ev === "expense") e.cat = a.cat ? a.cat : "Other";
  if (a.note) e.note = a.note;
  if (a.extra && typeof a.extra === "object") { const x = {}; for (const [k, v] of Object.entries(a.extra)) if (v != null && k !== "fx") x[k] = v; e = { ...x, ...e }; }
  const title = (s) => s.split(/([-\s({\[<]+)/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join("");
  const mv = e.move === "out" ? "Moved Out" : e.move === "in" ? "Moved In" : "";
  let summary = `${d} · ${t ? t.name : "General"} · ${mv || L.LABEL[ev] || title(ev)}`;
  if (a.what) summary += ` · ${a.what}`;
  if (a.count || (ev === "count" && given(a.count))) summary += ` · ${toInt(a.count)}`;
  if (a.pct) summary += ` · ${toInt(a.pct)}%`;
  if (given(a.price)) summary += ` · $${L.fmtMoney(toFloat(a.price))}`;
  if (a.detail) summary += a.detail;
  const ops = [];
  if (withFx && ["sale", "loss", "added", "count", "birth", "filter"].includes(ev)) e.fx = t ? { tank: t.id } : {};
  const changes = t && ((["sale", "loss", "added", "count", "birth"].includes(ev) && given(a.count) && (a.count !== 0 || ev === "count")) || ev === "filter");
  let nt = null;
  if (changes) {
    const r = L.tankEffect(t, ev, str(a.what).toLowerCase().trim(), given(a.count) ? toInt(a.count) : 0, d, a.what, a.as_new === true, false);
    nt = r.tank;
    const ti = lists.tanks.find((it) => P(it.description).id === t.id);
    if (J(nt) !== J(t)) ops.push({ op: "update", list: "tanks", uid: ti.uid, description: J(L.stamp(nt, now)) });
    if (withFx && r.fx && J(nt) !== J(t)) e.fx = { ...r.fx, tank: t.id };
  }
  ops.push({ op: "add", list: "log", summary, description: J(e) });
  return { result: { ok: true, summary, changed: !!nt && J(nt) !== J(t), nt: nt && J(nt) !== J(t) ? nt : null, entry: e }, ops };
}

// ---- lists ----
let uidN = 0;
const item = (d, summary) => ({ uid: `u${++uidN}`, summary: summary != null ? summary : d.name || d.id, status: "needs_action", description: J(d) });
const mkLists = (tanks, log = []) => ({ tanks: tanks.map((t) => item(t)), log: log.map((e) => item(e, e.summary || "entry")), supplies: [], deleted: [] });
const clone = (x) => P(J(x));
function apply(lists, ops) {
  for (const o of ops) {
    if (o.op === "add") lists[o.list].push({ uid: `u${++uidN}`, summary: o.summary, status: o.status || "needs_action", description: o.description });
    else if (o.op === "remove") lists[o.list] = lists[o.list].filter((x) => x.uid !== o.uid);
    else { const it = lists[o.list].find((x) => x.uid === o.uid); if (!it) throw new Error("op points at a missing item"); it.description = o.description; if (o.rename != null) it.summary = o.rename; }
  }
  return lists;
}
// run a script and apply it; returns the result
const run = (lists, fn, args, now) => { const r = fn(lists, args, { now, tz: TZ }); if (r.result.ok) apply(lists, r.ops); return r.result; };
const say = (lists, args, now, withFx = true) => { const r = voice(lists, args, { now, withFx }); if (r.result.ok) apply(lists, r.ops); return r.result; };

// ---- a sync as the app does it: planSync (real sync.js), apply both sides, then the phone's fish_recount with the
// phone's rows from before the sync, then (if the recount changed anything) a second sync to push it ----
const rowsNow = (lists) => {
  const rows = [], gone = {}, goneAt = {};
  for (const it of lists.tanks) { const t = P(it.description); for (const row of t.livestock || []) if (row && typeof row === "object" && row.base) rows.push({ tank: t.id, row }); if (Array.isArray(t.gone) && t.gone.length) gone[t.id] = t.gone; if (t.goneAt) goneAt[t.id] = t.goneAt; }
  return { rows, gone, goneAt };
};
function syncOnce(phone, ha, base, now) {
  const plan = S.planSync({ phone, ha, base, now });
  apply(phone, plan.phoneOps); apply(ha, plan.haOps);
  return { plan, base: S.baseOf(phone) };
}
function sync(phone, ha, base, now) {
  const before = rowsNow(phone);
  let s = syncOnce(phone, ha, base, now);
  const rc = L.fishRecount(phone, before, { now: now + 1, tz: TZ });
  if (rc.result.ok) apply(phone, rc.ops);
  if (rc.result.changed.length) s = syncOnce(phone, ha, s.base, now + 2);
  return { base: s.base, recount: rc.result };
}
const tankOf = (lists, id) => P(lists.tanks.find((x) => P(x.description).id === id).description);
const rows = (lists, id) => (tankOf(lists, id).livestock || []).map((x) => `${x.name} ${x.count}`).join(", ");
const cnt = (lists, id, name) => { const r = (tankOf(lists, id).livestock || []).find((x) => x.name === name); return r ? r.count : "none"; };
const logOf = (lists) => lists.log.map((x) => P(x.description));

module.exports = { L, S, J, P, TZ, REPO, voice, say, run, item, mkLists, clone, apply, sync, syncOnce, rowsNow, tankOf, rows, cnt, logOf };
