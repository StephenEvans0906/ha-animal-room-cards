// Fish Room script logic, ported from the Home Assistant scripts so the app works offline.
//   script.fish_log          -> fishLog(lists, args, opts)
//   script.fish_tank_update  -> fishTankUpdate(lists, args, opts)
// Each function is pure: it reads the lists ({tanks, log, supplies, deleted}, items shaped like HA todo
// items {uid, summary, status, description}) and returns {result, ops}. `result` is what the HA script
// returns ({ok, summary, ...} or {ok:false, error}); `ops` are the todo list changes to make, in order:
//   {op:"add", list, summary, description}
//   {op:"update", list, uid, description, rename?}
//   {op:"remove", list, uid}
// The Store applies ops to the phone copy; the sync step can send the same ops to Home Assistant.
// Keep this in step with the HA scripts: same field names, summaries, matching and stamping (AGENTS.md).
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.FishLogic = api;
})(typeof self !== "undefined" ? self : this, function () {
  const DATA_VERSION = 1;
  const LABEL = {
    wc: "Water Change", test: "Test", loss: "Loss", birth: "Birth", filter: "Filter Clean", dose: "Dose",
    sale: "Sale", count: "Count", added: "Added", note: "Note", trim: "Trim", molt: "Molt", berried: "Berried",
    expense: "Expense", feed: "Fed",
  };
  const LIST_OF = { "todo.fish_tanks": "tanks", "todo.fish_log": "log", "todo.fish_supplies": "supplies", "todo.fish_deleted": "deleted" };

  const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  const parse = (s) => { try { const v = JSON.parse(s); return isObj(v) ? v : null; } catch (e) { return null; } };
  const str = (x) => (x == null ? "" : String(x));
  const given = (x) => x !== undefined && x !== null && x !== ""; // Jinja: "is defined and not in [none, '']"
  const toInt = (x) => { const n = Math.trunc(Number(x)); return Number.isFinite(n) ? n : 0; }; // Jinja | int
  const toFloat = (x) => { const n = Number(x); return Number.isFinite(n) ? n : 0; }; // Jinja | float
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Jinja | title: words split at spaces, hyphens and brackets (not underscores); first letter up, rest down
  const title = (s) => s.split(/([-\s({\[<]+)/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join("");
  // Python '%g': 6 significant digits, no trailing zeros
  const fmtG = (n) => {
    if (n === 0) return "0";
    const e = Math.floor(Math.log10(Math.abs(n)));
    if (e < -4 || e >= 6) {
      const [m, x] = n.toExponential(5).split("e");
      const ex = Number(x);
      return `${m.replace(/\.?0+$/, "")}e${ex < 0 ? "-" : "+"}${String(Math.abs(ex)).padStart(2, "0")}`;
    }
    return String(Number(n.toPrecision(6)));
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const pad = (n) => String(n).padStart(2, "0");
  const localDate = (ms) => { const t = new Date(ms); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; };
  // ms since local midnight of `ms`, added to local midnight of `date`: keeps same-day entries in time order
  const sortKeyFor = (date, ms) => {
    const [y, m, d] = date.split("-").map(Number);
    const t = new Date(ms);
    const since = ms - new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime();
    return new Date(y, m - 1, d).getTime() + since;
  };
  const items = (lists, name) => (lists && Array.isArray(lists[name]) ? lists[name] : []);
  const stamp = (rec, ms) => ({ ...rec, updated: ms, v: rec.v || DATA_VERSION });

  // ---------- script.fish_log ----------
  function fishLog(lists, args = {}, opts = {}) {
    const now = opts.now != null ? opts.now : Date.now();
    const a = args || {};
    const d = a.date ? str(a.date) : localDate(now);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return { result: { ok: false, error: `Date must be YYYY-MM-DD, not ${d}` }, ops: [] };
    const ev = str(a.type === undefined ? "note" : a.type).toLowerCase().trim();
    const tq = str(a.tank).toLowerCase().trim();
    const tankItems = items(lists, "tanks");
    const tanks = tankItems.map((it) => parse(it.description)).filter(Boolean);

    let match = [];
    if (tq) {
      const exactRe = new RegExp(`^${reEsc(tq)}$`, "i");
      const exact = tanks.filter((t) => t.id === tq).concat(tanks.filter((t) => exactRe.test(str(t.name))));
      match = exact.length ? exact.slice(0, 1) : tanks.filter((t) => str(t.name).toLowerCase().includes(tq));
    }
    if (tq && match.length !== 1) {
      const error = match.length === 0 ? `No tank matches ${a.tank}` : `More than one tank matches ${a.tank}: ${match.map((t) => t.name).join(", ")}`;
      return { result: { ok: false, error }, ops: [] };
    }
    const t = match[0] || null;

    const logIds = new Set(items(lists, "log").map((it) => (parse(it.description) || {}).id));
    let id = `app-${now}`;
    for (let i = 2; logIds.has(id); i++) id = `app-${now}-${i}`;

    let e = { id, tankId: t ? t.id : null, type: ev, date: d, sortKey: sortKeyFor(d, now), ts: now, source: "app", updated: now, v: DATA_VERSION };
    if (a.what) e.what = a.what;
    if (given(a.count)) e.count = toInt(a.count);
    if (given(a.pct)) e.pct = toInt(a.pct);
    if (given(a.price)) e.price = toFloat(a.price);
    if (a.buyer) e.buyer = a.buyer;
    if (ev === "sale" || ev === "expense") e.cat = a.cat ? a.cat : "Other";
    if (a.note) e.note = a.note;
    if (isObj(a.extra)) {
      const extra = {};
      for (const [k, v] of Object.entries(a.extra)) if (v !== null && v !== undefined) extra[k] = v; // no nulls (sync contract)
      e = { ...extra, ...e }; // core fields win
    }

    let summary = `${d} · ${t ? t.name : "General"} · ${LABEL[ev] || title(ev)}`;
    if (a.what) summary += ` · ${a.what}`;
    if (a.count) summary += ` · ${toInt(a.count)}`;
    if (a.pct) summary += ` · ${toInt(a.pct)}%`;
    if (given(a.price)) summary += ` · $${fmtG(toFloat(a.price))}`;
    if (a.detail) summary += a.detail;

    const ops = [];
    const changesTank = t && ((["sale", "loss", "added", "count", "birth"].includes(ev) && given(a.count) && a.count !== 0) || ev === "filter");
    if (changesTank) {
      let titem = null;
      for (const it of tankItems) if ((parse(it.description) || {}).id === t.id) titem = it;
      const nt = applyToTank(t, ev, str(a.what).toLowerCase().trim(), given(a.count) ? toInt(a.count) : 0, d, a.what, a.as_new === true);
      if (titem && !same(nt, t)) ops.push({ op: "update", list: "tanks", uid: titem.uid, description: JSON.stringify(stamp(nt, now)) });
    }
    ops.push({ op: "add", list: "log", summary, description: JSON.stringify(e) });
    return { result: { ok: true, summary, tank: t ? t.name : "General", id }, ops };
  }

  // The tank side effects of a log entry: livestock counts, or filter "last cleaned" dates.
  // asNew: "what" is not one of the tank's animals, so no existing row is touched.
  function applyToTank(t, ev, wq, n, d, what, asNew) {
    const ls = Array.isArray(t.livestock) ? t.livestock : [];
    const eq = Array.isArray(t.equipmentList) ? t.equipmentList : [];
    if (ev === "filter") {
      const hit = eq.filter((x) => {
        const nm = str(x.name).toLowerCase();
        return wq && (nm.includes(wq) || wq.includes(nm) || (x.kind != null && wq.includes(str(x.kind))));
      }).map((x) => x.name);
      const out = eq.map((x) => ((hit.length ? hit.includes(x.name) : ["canister", "sponge", "hob"].includes(x.kind)) ? { ...x, last: d } : x));
      return { ...t, equipmentList: out };
    }
    let i = -1;
    if (!asNew) {
      // the exact name first, then the looser match that spoken / typed-by-hand names need
      ls.forEach((x, k) => { if (i < 0 && wq && str(x.name).toLowerCase().trim() === wq) i = k; });
      ls.forEach((x, k) => {
        const xl = str(x.name).toLowerCase();
        if (i < 0 && wq && (xl.includes(wq) || wq.includes(xl) || wq.includes(xl.split(" (")[0]))) i = k;
      });
      if (i < 0 && ls.length === 1 && ev !== "added") i = 0;
    }
    const out = ls.map((x, k) => {
      if (k !== i) return x;
      let c = x.count === undefined ? null : x.count;
      if (ev === "count") c = n;
      else if (c !== null) c = Math.max(0, c + (ev === "added" || ev === "birth" ? n : -n));
      else if (ev === "added") c = n;
      return { ...x, count: c };
    });
    if (i < 0 && (ev === "added" || ev === "count") && what) out.push({ name: what, count: n });
    return { ...t, livestock: out };
  }

  // ---------- script.fish_tank_update ----------
  function fishTankUpdate(lists, args = {}, opts = {}) {
    const now = opts.now != null ? opts.now : Date.now();
    const a = args || {};
    const ch = isObj(a.changes) ? a.changes : {};
    const nm = str(a.tank).trim();
    const tankItems = items(lists, "tanks");

    if (a.add) {
      if (nm === "" || tankItems.some((i) => i.summary === nm)) return { result: { ok: false, error: nm === "" ? "Give the tank a name" : `${nm} already exists` }, ops: [] };
      const base = nm.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
      const ids = tankItems.map((i) => (parse(i.description) || {}).id);
      const newId = ids.includes(base) ? `${base}-${Math.floor(now / 1000)}` : base;
      const rec = { group: "Fish", wcDays: 30, order: 50, ...ch, id: newId, name: nm, updated: now, v: DATA_VERSION };
      return { result: { ok: true, summary: `Added ${nm}` }, ops: [{ op: "add", list: "tanks", summary: nm, description: JSON.stringify(rec) }] };
    }

    const ex = [], pre = [];
    if (nm) for (const i of tankItems) {
      const d = parse(i.description) || {};
      if (str(i.summary).toLowerCase() === nm.toLowerCase() || d.id === nm) ex.push(i);
      else if (str(i.summary).toLowerCase().includes(nm.toLowerCase())) pre.push(i);
    }
    const match = ex.length ? ex : pre;
    if (match.length !== 1) {
      const error = match.length === 0 ? `No tank matches ${nm}` : `More than one tank matches ${nm}: ${match.map((i) => i.summary).join(", ")}`;
      return { result: { ok: false, error }, ops: [] };
    }
    const it = match[0];
    const old = parse(it.description) || {};
    const newname = str(ch.name || it.summary).trim();
    const merged = { ...old, ...ch, id: old.id, name: newname, updated: now, v: DATA_VERSION };
    return {
      result: { ok: true, summary: `Updated ${newname}: ${Object.keys(ch).join(", ")}` },
      ops: [{ op: "update", list: "tanks", uid: it.uid, rename: newname, description: JSON.stringify(merged) }],
    };
  }

  // ---------- deletes (sync contract: every delete leaves a marker) ----------
  function removeRecord(lists, list, uid, opts = {}) {
    const now = opts.now != null ? opts.now : Date.now();
    const it = items(lists, list).find((x) => x.uid === uid);
    if (!it) return { result: { ok: false, error: "That item is already gone" }, ops: [] };
    const ops = [{ op: "remove", list, uid }];
    const id = (parse(it.description) || {}).id;
    if (id && list !== "deleted") ops.push({ op: "add", list: "deleted", summary: String(id), description: JSON.stringify({ id: String(id), list, deleted: now, summary: it.summary, v: DATA_VERSION }) });
    return { result: { ok: true, summary: `Deleted ${it.summary}` }, ops };
  }

  const SCRIPTS = { fish_log: fishLog, fish_tank_update: fishTankUpdate };

  // Run a ported script against the phone Store: work out the changes, save them, return the script's result.
  // A failed save returns {ok:false, error} and leaves the phone data as it was.
  async function runScript(store, service, data, opts = {}) {
    const fn = SCRIPTS[service];
    if (!fn) return { ok: false, error: `The app can't run ${service} yet` };
    const { result, ops } = fn(store.lists, data, opts);
    if (!result.ok || !ops.length) return result;
    try { await store.applyOps(ops); } catch (e) { return { ok: false, error: `Couldn't save on this phone: ${e && e.message ? e.message : e}` }; }
    return result;
  }

  return { fishLog, fishTankUpdate, removeRecord, runScript, applyToTank, sortKeyFor, localDate, fmtG, stamp, SCRIPTS, LIST_OF, LABEL, DATA_VERSION };
});
