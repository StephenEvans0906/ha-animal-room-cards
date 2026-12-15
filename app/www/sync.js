// Two-way sync between the phone Store and Home Assistant's fish todo lists (AGENTS.md "Sync contract").
// Records are matched by the `id` inside each item's JSON description; HA and the phone have their own uids.
// Rules:
//   - Deletes: a marker in either `deleted` list removes that record on both sides, unless the record was
//     edited after the delete (its `updated` is newer). Markers are copied both ways.
//   - A record on one side only: new there -> copied to the other side. If it was there at the last sync and
//     the other side dropped it without a marker, the drop wins, unless this side edited it since.
//   - On both sides but different: the side that changed since the last sync wins; if both changed, the newer
//     `updated` wins (a tie goes to Home Assistant).
// The planner is pure; runSync() fetches, plans, writes both sides, verifies, and returns what happened.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.FishSync = api;
})(typeof self !== "undefined" ? self : this, function () {
  const LISTS = ["tanks", "log", "supplies"];
  const ENTITY = { tanks: "todo.fish_tanks", log: "todo.fish_log", supplies: "todo.fish_supplies", deleted: "todo.fish_deleted" };
  const STATE_FILE = "sync-state.json";
  const SNAPSHOT_FILE = "before-last-sync.json";

  const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  const parse = (s) => { try { const v = JSON.parse(s); return isObj(v) ? v : null; } catch (e) { return null; } };
  const sortKeys = (x) => (Array.isArray(x) ? x.map(sortKeys) : isObj(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sortKeys(x[k])])) : x);
  const status = (it) => (it.status === "completed" ? "completed" : "needs_action");
  // what counts as "the same record": name, done-ness and the description's content (key order ignored)
  const canon = (it) => { const d = parse(it.description); return JSON.stringify([it.summary, status(it), d ? sortKeys(d) : String(it.description == null ? "" : it.description)]); };
  const idOf = (it) => { const d = parse(it.description); return d && d.id != null && d.id !== "" ? String(d.id) : null; };
  const updatedOf = (it) => { const d = parse(it.description); return d && typeof d.updated === "number" ? d.updated : 0; };

  function index(items, side, list, notes) {
    const m = new Map();
    let noId = 0, dup = 0;
    for (const it of items || []) {
      const id = idOf(it);
      if (!id) { noId++; continue; }
      if (m.has(id)) { dup++; continue; }
      m.set(id, it);
    }
    if (noId) notes.push(`${noId} ${list} item${noId === 1 ? "" : "s"} in ${side} without an id (left alone)`);
    if (dup) notes.push(`${dup} duplicate ${list} item${dup === 1 ? "" : "s"} in ${side} (left alone)`);
    return m;
  }
  function markers(items) {
    const m = new Map();
    for (const it of items || []) {
      const d = parse(it.description);
      if (!d || !d.id || !LISTS.includes(d.list)) continue;
      const k = `${d.list}:${d.id}`;
      if (!m.has(k)) m.set(k, { item: it, deleted: typeof d.deleted === "number" ? d.deleted : 0 });
    }
    return m;
  }

  // phone, ha: {tanks, log, supplies, deleted} item arrays. base: {lists: {name: {id: canon}}} from the last sync, or null.
  const PRUNE_AFTER = 180 * 864e5; // deletion records older than this, for records gone on both sides, are dropped
  function planSync({ phone, ha, base, now = Date.now() }) {
    const haOps = [], phoneOps = [], notes = [];
    const n = () => ({ add: 0, update: 0, remove: 0 });
    const counts = { toHA: n(), toPhone: n(), conflicts: 0, markers: 0, byList: { toHA: {}, toPhone: {} } };
    const per = (c, list) => { const k = c === counts.toHA ? "toHA" : "toPhone"; return (counts.byList[k][list] = counts.byList[k][list] || n()); };
    const B = base && base.lists ? base.lists : null;
    const pm = markers(phone.deleted), hm = markers(ha.deleted);
    const all = new Map();
    for (const [k, v] of pm) all.set(k, v);
    for (const [k, v] of hm) if (!all.has(k) || v.deleted > all.get(k).deleted) all.set(k, v);
    // old deletion records whose record is gone everywhere: remove on both sides instead of copying
    const idsOf = (lists, list) => new Set((lists[list] || []).map(idOf).filter(Boolean));
    const present = Object.fromEntries(LISTS.map((l) => [l, new Set([...idsOf(phone, l), ...idsOf(ha, l)])]));
    const pruned = new Set();
    for (const [k, v] of all) {
      const i = k.indexOf(":"), list = k.slice(0, i), id = k.slice(i + 1);
      if (v.deleted && now - v.deleted > PRUNE_AFTER && !present[list].has(id)) pruned.add(k);
    }
    for (const k of pruned) {
      if (pm.has(k)) phoneOps.push({ op: "remove", list: "deleted", uid: pm.get(k).item.uid });
      if (hm.has(k)) haOps.push({ op: "remove", list: "deleted", uid: hm.get(k).item.uid });
      all.delete(k); pm.delete(k); hm.delete(k);
    }
    counts.pruned = pruned.size;
    for (const [k, v] of pm) if (!hm.has(k)) { haOps.push({ op: "add", list: "deleted", summary: v.item.summary, description: v.item.description }); counts.markers++; }
    for (const [k, v] of hm) if (!pm.has(k)) { phoneOps.push({ op: "add", list: "deleted", summary: v.item.summary, description: v.item.description }); counts.markers++; }

    const copy = (ops, c, list, from, to) => {
      if (to) { ops.push({ op: "update", list, uid: to.uid, rename: from.summary, description: from.description, status: status(from) }); c.update++; per(c, list).update++; }
      else { ops.push({ op: "add", list, summary: from.summary, description: from.description, status: status(from) }); c.add++; per(c, list).add++; }
    };
    const drop = (ops, c, list, it) => { ops.push({ op: "remove", list, uid: it.uid }); c.remove++; per(c, list).remove++; };

    for (const list of LISTS) {
      const P = index(phone[list], "the phone", list, notes), H = index(ha[list], "Home Assistant", list, notes);
      const b = B && B[list] ? B[list] : null;
      for (const id of new Set([...P.keys(), ...H.keys()])) {
        let p = P.get(id) || null, h = H.get(id) || null;
        const was = b ? b[id] : undefined;
        const mk = all.get(`${list}:${id}`);
        const dead = (it) => mk && updatedOf(it) <= mk.deleted;
        if (p && dead(p)) { drop(phoneOps, counts.toPhone, list, p); p = null; }
        if (h && dead(h)) { drop(haOps, counts.toHA, list, h); h = null; }
        if (!p && !h) continue;
        if (p && !h) {
          if (was !== undefined && canon(p) === was) drop(phoneOps, counts.toPhone, list, p); // HA dropped it, phone didn't touch it
          else copy(haOps, counts.toHA, list, p, null); // new on the phone (or edited here after HA dropped it)
          continue;
        }
        if (h && !p) {
          if (was !== undefined && canon(h) === was) drop(haOps, counts.toHA, list, h);
          else copy(phoneOps, counts.toPhone, list, h, null);
          continue;
        }
        const cp = canon(p), ch = canon(h);
        if (cp === ch) continue;
        const pChanged = was === undefined || cp !== was, hChanged = was === undefined || ch !== was;
        let phoneWins;
        if (pChanged && !hChanged) phoneWins = true;
        else if (hChanged && !pChanged) phoneWins = false;
        else { counts.conflicts++; phoneWins = updatedOf(p) > updatedOf(h); }
        if (phoneWins) copy(haOps, counts.toHA, list, p, h); else copy(phoneOps, counts.toPhone, list, h, p);
      }
    }
    return { haOps, phoneOps, counts, notes };
  }

  // A sync that would delete a lot waits for the person to look at it first.
  function needsReview(plan, phone, ha) {
    for (const list of LISTS) {
      const pr = plan.phoneOps.filter((o) => o.op === "remove" && o.list === list).length;
      const hr = plan.haOps.filter((o) => o.op === "remove" && o.list === list).length;
      if (pr > Math.max(5, 0.2 * (phone[list] || []).length) || hr > Math.max(5, 0.2 * (ha[list] || []).length)) return true;
    }
    return false;
  }

  const baseOf = (lists) => {
    const out = {};
    for (const list of LISTS) { out[list] = {}; for (const it of lists[list] || []) { const id = idOf(it); if (id && !(id in out[list])) out[list][id] = canon(it); } }
    return { lists: out };
  };
  // Lists that still differ after a sync (should be none): ["2 log", ...]
  const keysOfMarkers = (items) => { const o = {}; for (const k of markers(items).keys()) o[k] = "1"; return o; };
  function differences(phone, ha) {
    const out = [];
    for (const list of [...LISTS, "deleted"]) {
      const pa = list === "deleted" ? keysOfMarkers(phone.deleted) : baseOf(phone).lists[list];
      const hb = list === "deleted" ? keysOfMarkers(ha.deleted) : baseOf(ha).lists[list];
      let n = 0;
      for (const id of new Set([...Object.keys(pa), ...Object.keys(hb)])) if (pa[id] !== hb[id]) n++;
      if (n) out.push(`${n} ${list}`);
    }
    return out;
  }

  async function fetchHA(conn) {
    const out = {};
    for (const [name, eid] of Object.entries(ENTITY)) {
      let r;
      try { r = await conn.call({ type: "todo/item/list", entity_id: eid }); }
      catch (e) { throw new Error(`Couldn't read ${eid} in Home Assistant: ${e.message}`); }
      out[name] = ((r && r.items) || []).map((x) => ({ uid: x.uid, summary: x.summary, status: x.status, description: x.description }));
    }
    return out;
  }

  // Write planned changes to Home Assistant, one list call at a time.
  async function applyHA(conn, ops) {
    const svc = (service, list, data) => conn.call({ type: "call_service", domain: "todo", service, target: { entity_id: ENTITY[list] }, service_data: data });
    const removes = {};
    for (const o of ops) {
      if (o.op === "remove") { (removes[o.list] = removes[o.list] || []).push(o.uid); continue; }
      if (o.op === "add") await svc("add_item", o.list, { item: o.summary, ...(o.description != null ? { description: o.description } : {}) });
      else await svc("update_item", o.list, { item: o.uid, rename: o.summary, ...(o.description != null ? { description: o.description } : {}), status: o.status });
    }
    for (const [list, uids] of Object.entries(removes)) await svc("remove_item", list, { item: uids });
  }

  // Everything one sync does. `lock(fn)` runs fn with the card's writes paused (LocalHass run).
  // Returns {status: "done"|"review", plan, counts, left}.
  async function runSync({ conn, store, lock = (fn) => fn(), review = true, now = Date.now() }) {
    const st = parse((await store.backend.read(STATE_FILE)) || "") || {};
    let ha = await fetchHA(conn);
    return lock(async () => {
      const plan = planSync({ phone: store.lists, ha, base: st.base || null, now });
      const first = !st.base;
      const nothing = !plan.haOps.length && !plan.phoneOps.length;
      if (review && !nothing && (first || needsReview(plan, store.lists, ha))) return { status: "review", first, plan, counts: plan.counts, ha };
      if (!nothing) {
        await store.backend.write(SNAPSHOT_FILE, JSON.stringify({ at: now, phone: store.lists, ha }));
        await applyHA(conn, plan.haOps);
        if (plan.phoneOps.length) await store.applyOps(plan.phoneOps);
        ha = await fetchHA(conn);
        // HA's add_item can't set "completed": fix status on anything just added
        const fix = [];
        for (const list of LISTS) {
          const P = index(store.lists[list], "", list, []), H = index(ha[list], "", list, []);
          for (const [id, h] of H) { const p = P.get(id); if (p && status(p) !== status(h)) fix.push({ op: "update", list, uid: h.uid, rename: p.summary, description: p.description, status: status(p) }); }
        }
        if (fix.length) { await applyHA(conn, fix); ha = await fetchHA(conn); }
      }
      const left = differences(store.lists, ha);
      const newState = { base: baseOf(store.lists), lastSync: now, lastCounts: plan.counts, left };
      if (!left.length) await store.backend.write(STATE_FILE, JSON.stringify(newState));
      else await store.backend.write(STATE_FILE, JSON.stringify({ ...st, lastTry: now, left }));
      return { status: "done", plan, counts: plan.counts, left, ha, changedPhone: plan.phoneOps.length > 0 };
    });
  }

  // "2 log entries added, 1 tank changed" for one direction (byList = counts.byList.toHA or .toPhone)
  const NOUN = { tanks: ["tank", "tanks"], log: ["log entry", "log entries"], supplies: ["supply", "supplies"] };
  function describeLists(byList) {
    const bits = [];
    for (const list of LISTS) {
      const c = byList[list]; if (!c) continue;
      for (const [k, word] of [["add", "added"], ["update", "changed"], ["remove", "removed"]]) if (c[k]) bits.push(`${c[k]} ${NOUN[list][c[k] === 1 ? 0 : 1]} ${word}`);
    }
    return bits.join(", ");
  }
  // "2 added, 1 changed" style summary of one direction
  function describe(c) {
    const bits = [];
    if (c.add) bits.push(`${c.add} added`);
    if (c.update) bits.push(`${c.update} changed`);
    if (c.remove) bits.push(`${c.remove} removed`);
    return bits.join(", ");
  }

  return { planSync, needsReview, runSync, fetchHA, applyHA, differences, baseOf, canon, describe, describeLists, LISTS, ENTITY, STATE_FILE, SNAPSHOT_FILE };
});
