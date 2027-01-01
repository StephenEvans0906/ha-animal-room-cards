// Two-way sync between the phone Store and Home Assistant's fish todo lists (AGENTS.md "Sync contract").
// Records are matched by the `id` inside each item's JSON description; HA and the phone have their own uids.
// Rules:
//   - Deletes: a marker in either `deleted` list removes that record on both sides, unless the record was
//     edited after the delete (its `updated` is newer). Markers are copied both ways; one the record outlived is removed.
//   - A record on one side only: new there -> copied to the other side. If it was there at the last sync and
//     the other side dropped it without a marker, the drop wins, unless this side edited it since.
//   - On both sides but different: the side that changed since the last sync wins; if both changed, the newer
//     `updated` wins (a tie goes to Home Assistant). A tank changed on both sides is joined (mergeTankFields, joinGone).
// The planner is pure; runSync() fetches, plans, writes both sides, verifies, and returns what happened.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.FishSync = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  const FS = () => (typeof module === "object" && module.exports ? require("./store.js") : root.FishStore);
  // Siphon's lists. make(cfg) gives the same engine for other lists (the Corkbark and Leaflitter apps: apps/shared/roomlink.js);
  // the default export is make(FISH), exactly as before.
  const FISH = {
    lists: ["tanks", "log", "supplies"],
    entity: { tanks: "todo.fish_tanks", log: "todo.fish_log", supplies: "todo.fish_supplies", deleted: "todo.fish_deleted" },
    item: { tanks: ["tank", "tanks"], log: ["log item", "log items"], supplies: ["supply", "supplies"] },
    noun: { tanks: ["tank", "tanks"], log: ["log entry", "log entries"], supplies: ["supply", "supplies"] },
    clean: (list, it) => FS().cleanItem(list, it), mergeTanks: "tanks", dedupe: true, appName: "Siphon", kind: {},
  };
  function make(cfg) {
  const LISTS = cfg.lists;
  const ENTITY = cfg.entity;
  // a deletion record names its list by the dashboard card's word for it (Leaflitter's "tanks" are the card's "bins")
  const KIND = cfg.kind || {};
  const kindOf = (list) => KIND[list] || list;
  const listOfKind = (k) => { for (const l of LISTS) if (kindOf(l) === k) return l; return null; };
  const STATE_FILE = "sync-state.json";
  const SNAPSHOT_FILE = "before-last-sync.json";
  const IMPORT_FILE = "before-import.json"; // the phone as it was before the last import (Undo Last Import); a sync never touches it
  const HA_COPY_FILE = "before-ha-change.json"; // Home Assistant's lists as they were before a sync that removed records there

  const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  // records are keyed by their id, which can be any text ("constructor", "__proto__"): only own keys count
  const has = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k);
  const getOwn = (o, k) => (has(o, k) ? o[k] : undefined);
  const parse = (s) => { try { const v = JSON.parse(s); return isObj(v) ? v : null; } catch (e) { return null; } };
  const sortKeys = (x) => (Array.isArray(x) ? x.map(sortKeys) : isObj(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sortKeys(x[k])])) : x);
  const status = (it) => (it.status === "completed" ? "completed" : "needs_action");
  // what counts as "the same record": name, done-ness and the description's content (key order ignored)
  const canon = (it) => { const d = parse(it.description); return JSON.stringify([it.summary, status(it), d ? sortKeys(d) : String(it.description == null ? "" : it.description)]); };
  const idOf = (it) => { const d = parse(it.description); return d && d.id != null && d.id !== "" ? String(d.id) : null; };
  const updatedOf = (it) => { const d = parse(it.description); return d && typeof d.updated === "number" ? d.updated : 0; };

  const named = (it) => typeof it.summary === "string" && it.summary.trim() !== "";
  // "1 tank" / "2 tanks", "1 log item" / "3 log items", "1 supply" / "2 supplies"
  const ITEM = cfg.item;
  const items = (n, list) => `${n} ${ITEM[list][n === 1 ? 0 : 1]}`;
  // skip: {list: Set(id)}; an item with an id but no name is added to it, so the plan leaves it alone on both sides
  // dups (Home Assistant only): {id: [every copy]} for ids held more than once, so the plan can keep one and remove the rest
  function index(items_, side, list, notes, skip, dups) {
    const m = new Map();
    let noId = 0, dup = 0, blank = 0;
    for (const it of items_ || []) {
      const id = idOf(it);
      if (!id) { noId++; continue; }
      if (!named(it)) { blank++; if (skip) (skip[list] = skip[list] || new Set()).add(id); continue; } // neither side can save an item with no name
      if (m.has(id)) { dup++; if (dups) (dups[id] = dups[id] || [m.get(id)]).push(it); continue; }
      m.set(id, it);
    }
    if (noId) notes.push(`${items(noId, list)} in ${side} without an id`);
    if (blank) notes.push(`${items(blank, list)} in ${side} with no name`);
    if (dup) notes.push(`${dup} duplicate ${ITEM[list][dup === 1 ? 0 : 1]} in ${side}${dups ? " (removed)" : ""}`);
    return m;
  }
  function markers(items) {
    const m = new Map();
    for (const it of items || []) {
      const d = parse(it.description);
      const dl = d && listOfKind(d.list);
      if (!d || !d.id || !dl) continue;
      const k = `${dl}:${d.id}`;
      // a record can be deleted, come back (edited elsewhere) and be deleted again: the newest marker counts
      const at = typeof d.deleted === "number" ? d.deleted : 0;
      if (!m.has(k) || at > m.get(k).deleted) m.set(k, { item: it, deleted: at });
    }
    return m;
  }

  // every deletion record per record ("list:id" -> [items]): two devices that deleted the same record each leave one
  function markersAll(items) {
    const m = new Map();
    for (const it of items || []) {
      const d = parse(it.description);
      const dl = d && listOfKind(d.list);
      if (!d || !d.id || !dl) continue;
      const k = `${dl}:${d.id}`;
      m.set(k, [...(m.get(k) || []), it]);
    }
    return m;
  }

  // phone, ha: {tanks, log, supplies, deleted} item arrays. base: {lists: {name: {id: canon}}} from the last sync, or null.
  const PRUNE_AFTER = 180 * 864e5; // deletion records older than this, for records gone on both sides, are dropped
  // the winning tank record with the losing one's removed livestock rows added (null when there's nothing to add)
  // A tank changed on both sides: the newer record wins, joined with what the other side knew about its livestock rows:
  // rows removed there stay removed (gone / goneAt); a row the winner has without a base gets the other side's (it was
  // touched there: an entry deleted or logged, so the winner's plain number is out of date; the recount after the sync
  // counts it again); a count typed as text there after the winner's text stays. Null when there's nothing to add.
  // Active plants with the same name (case and spaces ignored) become one: the older one is kept (earliest `added`, then
  // the smaller id), with the others' cells, tags and notes added, their names in `names` and their ids in `ids` (so trims
  // logged on them still count for it). The same rule as the card's mergePlants (cards/animal-room-cards.js).
  function mergePlants(list) {
    const o = (x) => x && typeof x === "object" && !Array.isArray(x), key = (n) => String(n == null ? "" : n).toLowerCase().replace(/\s+/g, "");
    const groups = new Map();
    for (const p of list) if (o(p) && !p.gone && key(p.name)) { const k = key(p.name); groups.set(k, [...(groups.get(k) || []), p]); }
    const drop = new Set(), repl = new Map(), merged = [];
    for (const g of groups.values()) {
      if (g.length < 2) continue;
      const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
      const ord = g.slice().sort((a, b) => cmp(String(a.added || "~"), String(b.added || "~")) || cmp(String(a.id), String(b.id)));
      const k0 = ord[0], uni = (f) => [...new Set(ord.flatMap(f))], arr = (v) => (Array.isArray(v) ? v : []);
      const m = { ...k0, cells: uni((p) => arr(p.cells)), tags: uni((p) => arr(p.tags)) };
      if (!m.plant) { const g = ord.find((p) => p.plant); if (g) m.plant = g.plant; } // (a Plant Guide link one of them has)
      const notes = uni((p) => (p.note ? [String(p.note)] : [])); if (notes.length) m.note = notes.join("; ");
      const names = uni((p) => [...arr(p.names).map(String), String(p.name)]).filter((n) => n !== String(k0.name)); if (names.length) m.names = names;
      const ids = uni((p) => [...arr(p.ids).map(String), ...(p === k0 ? [] : [String(p.id)])]); if (ids.length) m.ids = ids;
      const upd = Math.max(...ord.map((p) => (Number.isFinite(+p.upd) ? +p.upd : 0))); if (upd) m.upd = upd;
      repl.set(k0, m); for (const p of ord.slice(1)) drop.add(p);
      merged.push([String(k0.name), g.length]);
    }
    return { list: list.filter((p) => !drop.has(p)).map((p) => repl.get(p) || p), merged };
  }
  // Three-way join of one value: what only one side changed since the last sync (b) is kept; changed on both, objects are
  // joined key by key and lists of named things (gear) name by name; otherwise the winner's (w) stays.
  const same = (a, b) => JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
  // a list of named things (gear) or of things with an id (Away Dates trips, Automatic Doses versions) as a Map by that key
  // (null when an item has no such key, or two share one). byName keeps its name for the gear code below.
  const byKey = (a, key) => { if (!Array.isArray(a) || !a.every((x) => isObj(x) && (typeof x[key] === "string" || (key === "id" && typeof x[key] === "number")))) return null; const m = new Map(a.map((x) => [String(x[key]), x])); return m.size === a.length ? m : null; };
  const byName = (a) => byKey(a, "name");
  const keyOf = (w, l, b) => ["name", "id"].find((k) => byKey(w, k) && byKey(l, k) && byKey(b, k)) || null;
  function merge3(w, l, b) {
    if (same(w, l) || same(l, b)) return w;
    if (same(w, b)) return l;
    if (isObj(w) && isObj(l) && isObj(b)) {
      const o = {};
      for (const k of new Set([...Object.keys(w), ...Object.keys(l)])) { const v = merge3(w[k], l[k], b[k]); if (v !== undefined) o[k] = v; }
      return o;
    }
    // lists joined item by item: by name (gear), else by id (trips, automatic dose versions: two devices that each added a
    // trip or changed a pump line keep both, D1 #3 test2502)
    const key = keyOf(w, l, b);
    if (!key) return w;
    const W = byKey(w, key), Lm = byKey(l, key), Bm = byKey(b, key), kk = (x) => String(x[key]);
    const out = [];
    for (const x of w) {
      const y = Lm.get(kk(x)), bx = Bm.get(kk(x));
      if (!bx) out.push(x); // added here
      else if (!y) { if (!same(x, bx)) out.push(x); } // removed there: gone, unless changed here since
      else out.push(merge3(x, y, bx));
    }
    for (const y of l) if (!W.has(kk(y)) && !Bm.has(kk(y))) out.push(y); // added there
    return out;
  }
  // the record as it was at the last sync, from its canon: {summary, status, d} (null when it can't be read)
  const baseRec = (was) => { try { const c = JSON.parse(was); return Array.isArray(c) && isObj(c[2]) ? { summary: c[0], status: c[1], d: c[2] } : null; } catch (e) { return null; } };
  // A tank changed on both sides: every setting (name, schedule, food, doses, water values, gear and its cleaned dates,
  // notes, archived) is joined field by field, so a change made on one side isn't lost because the other side logged on
  // the tank later (which rewrites and stamps the whole record). A side changed a setting since the last sync when its
  // stamp differs from the last sync's (`fat`: when each field last changed, stamped by fishlogic and Home Assistant's
  // scripts; gear per piece: `fat["equipmentList:<name>"]`), so a change back to the old value still counts, or when its
  // value differs from the last sync's (a record saved without stamping: older scripts, other writers; such a change is
  // timed by that record's `updated`). This holds on every tank, stamped or not.
  // Changed on one side: that side's value; on both: the later change's (objects changed on both joined key by key, unless
  // the later side's object is the last sync's: then it was set back on purpose and stays). The joined record's stamp of a
  // setting is the time of the change that was kept (so an unstamped change timed by `updated` keeps that time, not the
  // other side's older stamp). With no copy of the last sync: the newer stamp of each setting.
  // Livestock, gone and plants are joinGone's.
  const JOINED = new Set(["livestock", "gone", "goneAt", "plants2", "updated", "id", "v", "fat"]);
  const GEAR = "equipmentList";
  const num = (x) => (Number.isFinite(x) ? x : undefined);
  function mergeTankFields(win, lose, br) {
    const w = parse(win.description), l = parse(lose.description);
    if (!w || !l) return win;
    const known = !!br, bd = br && isObj(br.d) ? br.d : {};
    const own = (o, k) => (isObj(o) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
    const wf = isObj(w.fat) ? w.fat : {}, lf = isObj(l.fat) ? l.fat : {}, bf = isObj(bd.fat) ? bd.fat : {};
    const wUpd = num(w.updated) || 0, lUpd = num(l.updated) || 0;
    // which side's value of one field to take, from the stamps (ws / ls / bs, undefined when none) and the values:
    // {side: "w" | "l", both: true when both sides changed it, t: when the kept change was made (undefined: not known)}
    // (wu / lu: when a change found by value was made, the record's `updated` unless known better)
    const pickSide = (ws, ls, bs, wv, lv, bv, wu = wUpd, lu = lUpd) => {
      ws = num(ws); ls = num(ls); bs = num(bs);
      if (!known) { const side = ls !== undefined && (ws === undefined || ls > ws) ? "l" : "w"; return { side, both: ws !== undefined && ls !== undefined, t: side === "l" ? ls : ws }; }
      // undefined: not changed (a stamp that went missing is no sign of a change: that side is judged by its value)
      const when = (s, v, upd) => (s !== undefined && s !== bs ? s : !same(v, bv) ? upd : undefined);
      const wt = when(ws, wv, wu), lt = when(ls, lv, lu);
      if (lt === undefined) return { side: "w", both: false, t: wt };
      if (wt === undefined) return { side: "l", both: false, t: lt };
      return lt > wt ? { side: "l", both: true, t: lt } : { side: "w", both: true, t: wt };
    };
    // one value: the side that changed it; changed on both, the later change's joined with the other's against the last sync
    // (only objects are joined: a plain value, or an object, the later side set back to the last sync's is its newest change)
    // (lists of things with an id, as Away Dates' `away` and `autoDoses`, are joined id by id: a list the last sync didn't
    // have counts as empty then, so trips both sides added are both kept)
    const idList = (a, b, bv) => Array.isArray(a) && Array.isArray(b) && byKey(a, "id") && byKey(b, "id") && (bv === undefined || byKey(bv, "id"));
    const one = (wv, lv, bv, p) => {
      const [a, b] = p.side === "l" ? [lv, wv] : [wv, lv];
      if (p.both && known && idList(a, b, bv) && !same(a, bv === undefined ? [] : bv)) return merge3(a, b, bv === undefined ? [] : bv);
      return p.both && known && isObj(a) && isObj(b) && isObj(bv) && !same(a, bv) ? merge3(a, b, bv) : a;
    };
    // the joined stamps: the newer of the two, except a stamped setting a side changed takes the time of the change kept
    // (a tank no one ever stamped stays unstamped)
    const fat = {}, kept = (k, p) => { if (p.t !== undefined && [wf[k], lf[k], bf[k]].some((x) => num(x) !== undefined)) fat[k] = p.t; };
    const gk = (n) => `${GEAR}:${n}`;
    const out = { ...w };
    for (const k of new Set([...Object.keys(w), ...Object.keys(l)])) {
      if (JOINED.has(k)) continue;
      const wv = own(w, k), lv = own(l, k), bv = own(bd, k), fs = [own(wf, k), own(lf, k), own(bf, k)], pk = pickSide(...fs, wv, lv, bv);
      let v;
      const Wm = k === GEAR ? byName(wv === undefined ? [] : wv) : null, Lm = Wm && byName(lv === undefined ? [] : lv), Bm = Lm && byName(bv === undefined ? [] : bv);
      const names = Bm ? [...new Set([...Wm.keys(), ...Lm.keys()])] : [];
      if (Bm) {
        // gear: each piece on its own, so a newer clean of one filter isn't lost to a later change of another
        // (a piece no one has stamped yet is judged by its value, since another piece moves the whole list's stamp; such a
        // change is timed by the side's list stamp when that moved, else by its `updated`)
        const res = new Map();
        for (const n of names) {
          const s = [own(wf, gk(n)), own(lf, gk(n)), own(bf, gk(n))], x = Wm.get(n), y = Lm.get(n), bx = Bm.get(n);
          const ps = s.some((t) => num(t) !== undefined), moved = (i, u) => (num(fs[i]) !== undefined && num(fs[i]) !== num(fs[2]) ? num(fs[i]) : u);
          const pp = ps || !known ? pickSide(...(ps ? s : fs), x, y, bx) : pickSide(undefined, undefined, undefined, x, y, bx, moved(0, wUpd), moved(1, lUpd));
          const piece = one(x, y, bx, pp);
          if (ps) kept(gk(n), pp);
          if (piece !== undefined) res.set(n, piece);
        }
        v = names.filter((n) => res.has(n)).map((n) => res.get(n));
        if (wv === undefined && lv === undefined) v = undefined;
      } else if (k === GEAR && pk.both && known && Array.isArray(wv) && Array.isArray(lv) && Array.isArray(bv)) {
        v = pk.side === "l" ? merge3(lv, wv, bv) : merge3(wv, lv, bv); // gear lists that can't be read by name: joined
      } else v = one(wv, lv, bv, pk);
      if (v === undefined) delete out[k]; else out[k] = v;
      if (known) kept(k, pk);
    }
    const sp = pickSide(own(wf, "name"), own(lf, "name"), own(bf, "name"), win.summary, lose.summary, br ? br.summary : undefined);
    const summary = one(win.summary, lose.summary, br ? br.summary : undefined, sp);
    const fk = [...new Set([...Object.keys(wf), ...Object.keys(lf), ...Object.keys(fat)])].filter((k) => Number.isFinite(wf[k]) || Number.isFinite(lf[k]) || has(fat, k));
    if (fk.length) out.fat = Object.fromEntries(fk.map((k) => [k, has(fat, k) ? fat[k] : Math.max(Number.isFinite(wf[k]) ? wf[k] : 0, Number.isFinite(lf[k]) ? lf[k] : 0)]));
    if (same(out, w) && summary === win.summary) return win;
    return { ...win, summary, description: JSON.stringify(out) };
  }
  // A log entry or supply changed on both sides since the last sync (br: its record then): the winner's record, with each
  // top-level field (and the name) that only the loser changed taken from the loser. A field both changed
  // keeps the winner's. Returns win itself when nothing is taken.
  function mergeRecFields(win, lose, br) {
    const w = parse(win.description), l = parse(lose.description);
    if (!w || !l || !br || !isObj(br.d)) return win;
    const bd = br.d, own = (o, k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
    const out = { ...w }; let took = false;
    for (const k of new Set([...Object.keys(w), ...Object.keys(l)])) {
      if (k === "id" || k === "updated" || k === "v") continue;
      const wv = own(w, k), lv = own(l, k), bv = own(bd, k);
      if (same(wv, bv) && !same(lv, bv)) { if (lv === undefined) delete out[k]; else out[k] = lv; took = true; }
    }
    const summary = win.summary === br.summary && lose.summary !== br.summary && typeof lose.summary === "string" ? lose.summary : win.summary;
    // (done / not done stays the winner's: a sync cut off part-way leaves an older last-sync copy, and the done state is
    // toggled back and forth without a stamp, so it can't be judged against it)
    if (!took && summary === win.summary) return win;
    return { ...win, summary, description: took ? JSON.stringify(out) : win.description };
  }
  // bd: the tank as it was at the last sync (null when not known). With it, a removal id the winner took out of `gone`
  // since then (a row kept because it was logged after its removal) isn't put back from the other side, and a row the
  // winner dropped since then (a row an entry made, whose last entry went) isn't "a row the other side added": otherwise
  // the two sides' recounts undo each other on every sync.
  function joinGone(win, lose, bd = null) {
    const w = parse(win.description), l = parse(lose.description);
    if (!w || !l) return null;
    const out = { ...w }; let changed = false;
    const bGone = isObj(bd) ? new Set((Array.isArray(bd.gone) ? bd.gone : []).map(String)) : null;
    if (Array.isArray(l.gone) && l.gone.length) {
      const wg = Array.isArray(w.gone) ? w.gone : [], add = l.gone.filter((x) => !wg.includes(x) && !(bGone && bGone.has(String(x))));
      if (add.length) {
        out.gone = [...wg, ...add];
        // (a removal brought over keeps its own time: the winner may still hold the time of an earlier removal of that row,
        // one that was undone since, and its recount would judge this removal by it and undo it again)
        const lAt = isObj(l.goneAt) ? l.goneAt : {};
        out.goneAt = { ...lAt, ...(isObj(w.goneAt) ? w.goneAt : {}) };
        for (const x of add) if (has(lAt, x)) out.goneAt[x] = lAt[x];
        changed = true;
      }
    }
    const obj = (x) => x && typeof x === "object" && !Array.isArray(x);
    if (Array.isArray(w.livestock) && Array.isArray(l.livestock)) {
      const ridOf = (x) => (obj(x) && obj(x.base) && x.base.rid ? String(x.base.rid) : null);
      // the id a row without a base will get (fishlogic stableRid: tank id + the name's letters and digits, else its code points)
      const stable = (name) => { const nk = String(name == null ? "" : name).trim().toLowerCase(), k = nk.replace(/[^\p{L}\p{N}]+/gu, ""); return `r-${w.id}-${k || `u${[...nk].filter((c) => c.trim()).map((c) => c.codePointAt(0).toString(36)).join(".")}`}`; };
      const wRids = new Set(w.livestock.map(ridOf).filter(Boolean));
      const bRids = isObj(bd) && Array.isArray(bd.livestock) ? new Set(bd.livestock.map(ridOf).filter(Boolean)) : null;
      // the same row: by its id when the winner's row has one; a row without one by name, unless the other side's row of that
      // name is a different row the winner has under another name (a rename or a swap there)
      out.livestock = w.livestock.map((x) => {
        if (!obj(x)) return x;
        const xr = ridOf(x);
        // (a row without a base is also the other side's row that has the id it would get, renamed there: the name comes too)
        const y = l.livestock.find((z) => obj(z) && obj(z.base) && (xr ? ridOf(z) === xr : z.name === x.name && !wRids.has(ridOf(z))))
          || (!xr && l.livestock.find((z) => obj(z) && obj(z.base) && ridOf(z) === stable(x.name) && z.name !== x.name && !w.livestock.some((v) => obj(v) && v.name === z.name)));
        if (!y) return x;
        let r = x;
        if (!obj(x.base)) { r = { ...x, ...(y.name !== x.name ? { name: y.name } : {}), base: y.base }; changed = true; }
        // the same row renamed there (and not here), the new name free: the rename stays
        else if (y.name !== x.name && Array.isArray(y.base.names) && y.base.names.includes(x.name) && !(Array.isArray(x.base.names) && x.base.names.includes(y.name)) && !w.livestock.some((v) => obj(v) && v.name === y.name)) {
          r = { ...x, name: y.name, base: { ...x.base, names: [...new Set([...(Array.isArray(x.base.names) ? x.base.names : []), ...y.base.names])].filter((nm) => nm !== y.name) } }; changed = true;
        }
        // text counts: the latest text wins, and every time either side set text is kept (textHist), so no text period is lost
        if (obj(r.base) && (typeof y.base.text === "string" || Array.isArray(y.base.textHist))) {
          const starts = (b) => [...(Array.isArray(b.textHist) ? b.textHist : []), ...(Number(b.textAt) > 0 ? [Number(b.textAt)] : [])].map(Number);
          const yat = Number(y.base.textAt) || 0, rat = Number(r.base.textAt) || 0, newer = typeof y.base.text === "string" && yat > rat;
          const all = [...new Set([...starts(r.base), ...starts(y.base)])].sort((p, q) => p - q), at = newer ? yat : rat;
          const hist = all.filter((v) => v !== at);
          const nb = { ...r.base, ...(newer ? { text: y.base.text, textAt: yat } : {}), ...(hist.length ? { textHist: hist } : {}) };
          if (JSON.stringify(nb) !== JSON.stringify(r.base)) { r = { ...r, ...(newer ? { count: y.base.text } : {}), base: nb }; changed = true; }
        }
        return r;
      });
      // a row the other side added (it has an id the winner doesn't know, wasn't removed here, and its name is free): kept
      // (a row added in Edit Tank with no number logs nothing, so nothing else would bring it back)
      const gone = new Set((Array.isArray(out.gone) ? out.gone : []).map(String));
      for (const y of l.livestock) {
        const yr = ridOf(y);
        // (a winner's row that is itself removed (its id in gone) doesn't hold its name: the recount takes it out)
        if (!yr || wRids.has(yr) || gone.has(yr) || (bRids && bRids.has(yr)) || out.livestock.some((x) => obj(x) && ((x.name === y.name && !gone.has(ridOf(x) || stable(x.name))) || ridOf(x) === yr || (!ridOf(x) && stable(x.name) === yr)))) continue;
        out.livestock = out.livestock.concat([y]); changed = true;
      }
    }
    // plants (plants2): joined per plant id, the newer `upd` (ms, set on every change: add, edit, remove, restore) wins,
    // whichever side's tank record won (a tie, or no `upd`, keeps the winner's); plants only the other side has are added
    // (a plant removed there is kept with its `gone` date, so it still shows as Removed). Then active plants with the same
    // name (case and spaces ignored: both devices added it, or both read the old Plants note) become one (mergePlants).
    // An empty list made on purpose (Start Empty) is kept when the winner has no list at all.
    const lp = Array.isArray(l.plants2) ? l.plants2 : null, wpl = Array.isArray(w.plants2) ? w.plants2 : null;
    if (lp && !lp.length && !wpl) { out.plants2 = []; changed = true; }
    else if (lp && lp.length) {
      const wp = wpl || [], updOf = (x) => (Number.isFinite(+x.upd) ? +x.upd : 0);
      const theirs = new Map(lp.filter((y) => obj(y) && y.id != null).map((y) => [String(y.id), y]));
      const seen = new Set(), arr = (v) => (Array.isArray(v) ? v : []), uniq = (l) => [...new Set(l.map(String))];
      // two versions of one plant (k gives the id): the newer `upd` wins (a tie keeps k), with both versions' merged
      // `ids` and past `names` kept (a stale copy from before a merge can't undo it). When the older one holds a merge
      // the newer doesn't know (ids it lacks), the merged-in cells are kept too.
      const fold = (k, o) => {
        const nw = updOf(o) > updOf(k) ? o : k, ol = nw === k ? o : k, r = { ...nw, id: k.id };
        const ids = uniq([...arr(k.ids), ...arr(o.ids), o.id]).filter((i) => i !== String(k.id));
        if (ids.length) r.ids = ids; else delete r.ids;
        const names = uniq([...arr(k.names), ...arr(o.names), k.name, o.name].filter((n) => n != null && n !== "")).filter((n) => n !== String(r.name));
        if (names.length) r.names = names; else delete r.names;
        const nIds = new Set(arr(nw.ids).map(String));
        if (arr(ol.ids).some((i) => !nIds.has(String(i)))) r.cells = uniq([...arr(nw.cells), ...arr(ol.cells)]);
        // a Plant Guide link (`plant`) the newer copy never saw (no key at all: edited on a build or device without it) is
        // kept; one taken off is `plant: null`, so the newer unlink still wins
        if (!("plant" in nw) && ol.plant) r.plant = ol.plant;
        return r;
      };
      let next = wp.map((x) => {
        if (!obj(x) || x.id == null) return x;
        const id = String(x.id), y = theirs.get(id); seen.add(id);
        return y && obj(y) ? fold(x, y) : x;
      });
      for (const y of lp) if (obj(y) && y.id != null && !seen.has(String(y.id))) { seen.add(String(y.id)); next.push(y); }
      // a plant merged into another (its id in that one's `ids`) stays merged: it is the same plant, so an edit made on
      // that copy since (newer `upd`: a rename, a removal, a new cell) goes onto the kept plant instead of being dropped
      const keptOf = new Map();
      next.forEach((x, i) => { if (obj(x) && x.id != null) for (const a of arr(x.ids).map(String)) if (a !== String(x.id) && !keptOf.has(a)) keptOf.set(a, i); });
      const dropAt = new Set();
      next.forEach((x, i) => { if (!obj(x) || x.id == null || !keptOf.has(String(x.id))) return; const j = keptOf.get(String(x.id)); if (j === i || dropAt.has(j)) return; next[j] = fold(next[j], x); dropAt.add(i); });
      next = mergePlants(next.filter((x, i) => !dropAt.has(i))).list;
      if (JSON.stringify(next) !== JSON.stringify(wp) || !wpl) { out.plants2 = next; changed = true; }
    }
    return changed ? { ...win, description: JSON.stringify(out) } : null;
  }
  // lostLists: lists whose phone files went missing: the last sync's memory of them is ignored, so their records are
  //   copied back from Home Assistant instead of being read as "deleted on the phone".
  // phoneWins: base is Home Assistant as it is now, and the phone is what's right (after an import or restore): phone
  //   differences are pushed, Home Assistant's own records are removed (with deletion records), and its old deletion
  //   records for records the phone has are dropped.
  // skipIds: {list: Set(id)} records from Home Assistant that couldn't be used: left alone on both sides.
  // uncleaned: {list: {id: canon}} Home Assistant's records as they came, before cleaning (so "differs only by cleaning" isn't a conflict).
  // markAt: the time on deletion records a phone-wins plan makes (the import's time, so the same plan looks the same each
  // time it is worked out and the OK given to it goes through)
  // keepHA (with phoneWins, after a restore): nothing is removed from Home Assistant: a record it has that the phone
  //   doesn't (logged on another device after the backup was made) is copied to the phone instead (Duet E16 #3)
  function planSync({ phone, ha, base, now = Date.now(), lostLists = null, phoneWins: phoneRules = false, keepHA = false, skipIds = null, markAt = null, uncleaned = null }) {
    const haOps = [], phoneOps = [], notes = [];
    const n = () => ({ add: 0, update: 0, remove: 0 });
    const counts = { toHA: n(), toPhone: n(), conflicts: 0, markers: 0, byList: { toHA: {}, toPhone: {} } };
    if (phoneRules && keepHA) counts.kept = 0;
    const per = (c, list) => { const k = c === counts.toHA ? "toHA" : "toPhone"; return (counts.byList[k][list] = counts.byList[k][list] || n()); };
    const B = base && base.lists ? base.lists : null;
    // records that can't be used (from the caller) plus those with an id but no name: left alone on both sides
    const skip = {}; for (const l of LISTS) skip[l] = new Set(skipIds && skipIds[l] ? skipIds[l] : []);
    const BM = base && isObj(base.markers) ? base.markers : null; // deletion records known at the last sync
    const pm = markers(phone.deleted), hm = markers(ha.deleted);
    const pmAll = markersAll(phone.deleted), hmAll = markersAll(ha.deleted);
    if (phoneRules) {
      // Home Assistant's own deletion records for things the phone has again must not delete them (every one of them:
      // two devices that deleted it each left one)
      const onPhone = new Set(); for (const l of LISTS) for (const it of phone[l] || []) { const id = idOf(it); if (id) onPhone.add(`${l}:${id}`); }
      for (const [k, v] of [...hm]) if (onPhone.has(k) && !(pm.has(k) && pm.get(k).deleted >= v.deleted)) { for (const it of hmAll.get(k) || [v.item]) haOps.push({ op: "remove", list: "deleted", uid: it.uid, marked: true }); hm.delete(k); hmAll.delete(k); }
    }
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
      for (const it of pmAll.get(k) || []) phoneOps.push({ op: "remove", list: "deleted", uid: it.uid });
      for (const it of hmAll.get(k) || []) haOps.push({ op: "remove", list: "deleted", uid: it.uid });
      all.delete(k); pm.delete(k); hm.delete(k);
    }
    counts.pruned = pruned.size;
    // deletion records the record outlived (it was edited after the delete, so it stays): removed on both sides instead of
    // copied, so a device that gets the record late can't read it as "deleted since my last sync" and delete the newer edit
    const outlived = new Set();

    const copy = (ops, c, list, from, to) => {
      if (to) { ops.push({ op: "update", list, uid: to.uid, rename: from.summary, description: from.description, status: status(from) }); c.update++; per(c, list).update++; }
      else { ops.push({ op: "add", list, summary: from.summary, description: from.description, status: status(from) }); c.add++; per(c, list).add++; }
    };
    // marked: a deletion record asked for it; not marked: the record just isn't on the other side any more
    const drop = (ops, c, list, it, marked) => { ops.push({ op: "remove", list, uid: it.uid, marked: !!marked }); c.remove++; per(c, list).remove++; };
    // the phone wins and removes a record from Home Assistant: a deletion record goes to both sides with it
    const markGone = (list, id, it) => {
      const description = JSON.stringify({ id, list: kindOf(list), deleted: markAt != null ? markAt : now, summary: it.summary, v: 1 });
      haOps.push({ op: "add", list: "deleted", summary: String(id), description }); phoneOps.push({ op: "add", list: "deleted", summary: String(id), description }); counts.markers++;
    };

    for (const list of LISTS) {
      const hDups = Object.create(null);
      const P = index(phone[list], "the phone", list, notes, skip), H = index(ha[list], "Home Assistant", list, notes, skip, hDups);
      // a record Home Assistant holds twice under one id (an add whose reply was lost and was made again, or a sync cut off
      // between its adds and its removes): the copy the phone holds is kept (else the newest), the others are removed
      for (const [id, its] of Object.entries(hDups)) {
        if (skip[list].has(id)) continue;
        const pc = P.has(id) ? canon(P.get(id)) : null;
        const keep = its.find((x) => canon(x) === pc) || its.reduce((a, x) => (updatedOf(x) > updatedOf(a) ? x : a));
        H.set(id, keep);
        for (const x of its) if (x !== keep) { haOps.push({ op: "remove", list, uid: x.uid, marked: true, dup: true }); counts.dups = (counts.dups || 0) + 1; }
      }
      const b = B && B[list] && !(lostLists && lostLists.has(list)) ? B[list] : null;
      for (const id of new Set([...P.keys(), ...H.keys()])) {
        if (skip[list].has(id)) continue;
        let p = P.get(id) || null, h = H.get(id) || null;
        const was = b ? getOwn(b, id) : undefined;
        const mk = all.get(`${list}:${id}`);
        // A marker deletes a record unless the record was edited after the delete. Clocks on the two sides can
        // disagree, so a marker made since the last sync also deletes a record that hasn't changed since then.
        const mkNew = mk && BM && !(getOwn(BM, `${list}:${id}`) >= mk.deleted);
        const dead = (it) => mk && (updatedOf(it) <= mk.deleted || (mkNew && was !== undefined && canon(it) === was));
        if (p && dead(p)) { drop(phoneOps, counts.toPhone, list, p, true); p = null; }
        if (h && dead(h)) { drop(haOps, counts.toHA, list, h, true); h = null; }
        if (!p && !h) continue;
        if (p && !h) {
          if (was !== undefined && canon(p) === was) drop(phoneOps, counts.toPhone, list, p); // HA dropped it, phone didn't touch it
          else { copy(haOps, counts.toHA, list, p, null); if (mk) outlived.add(`${list}:${id}`); } // new on the phone (or edited here after HA dropped it)
          continue;
        }
        if (h && !p) {
          if (phoneRules && keepHA) { copy(phoneOps, counts.toPhone, list, h, null); counts.kept = (counts.kept || 0) + 1; }
          else if (was !== undefined && canon(h) === was) { drop(haOps, counts.toHA, list, h, phoneRules); if (phoneRules) markGone(list, id, h); }
          else { copy(phoneOps, counts.toPhone, list, h, null); if (mk) outlived.add(`${list}:${id}`); }
          continue;
        }
        if (mk) outlived.add(`${list}:${id}`);
        const cp = canon(p), ch = canon(h);
        if (cp === ch) continue;
        const pChanged = was === undefined || cp !== was, hChanged = was === undefined || ch !== was;
        let phoneWins;
        if (pChanged && !hChanged) phoneWins = true;
        else if (hChanged && !pChanged) phoneWins = false;
        // same record changed the same way on both sides, only done/not done differs: an add to HA that was cut off before its
        // "done" could be set (add_item can't set it), so the done side is the real one
        else if (p.summary === h.summary && p.description === h.description) phoneWins = status(p) === "completed";
        else {
          // a record Home Assistant holds exactly as the phone does, differing only by what cleaning changed, is no conflict
          if (!(uncleaned && uncleaned[list] && getOwn(uncleaned[list], id) === cp)) counts.conflicts++;
          phoneWins = updatedOf(p) > updatedOf(h);
        }
        // a tank changed on both sides: the newer record wins, but livestock rows removed on either side stay removed
        // (gone / goneAt are joined; the app's recount after the sync applies them)
        // (and the settings each side changed are joined three-way against the last sync: mergeTankFields)
        if (list === cfg.mergeTanks && pChanged && hChanged) {
          const win = phoneWins ? p : h, lose = phoneWins ? h : p, br = was !== undefined ? baseRec(was) : null;
          const f = mergeTankFields(win, lose, br);
          const m = joinGone(f, lose, br ? br.d : null) || (f !== win ? f : null);
          if (m) {
            const cm = canon(m);
            if (cm !== ch) copy(haOps, counts.toHA, list, m, h);
            if (cm !== cp) copy(phoneOps, counts.toPhone, list, m, p);
            continue;
          }
        } else if (Array.isArray(cfg.mergeFields) && cfg.mergeFields.includes(list) && pChanged && hChanged) {
          // other apps' records (Leaflitter's bins, log entries and supplies): every field joined three-way against the
          // last sync the same way, so one device's Edit Bin isn't lost to another's later note (Duet D1 #4)
          const win = phoneWins ? p : h, lose = phoneWins ? h : p, br = was !== undefined ? baseRec(was) : null;
          const m = mergeTankFields(win, lose, br);
          if (m !== win) {
            const cm = canon(m);
            if (cm !== ch) copy(haOps, counts.toHA, list, m, h);
            if (cm !== cp) copy(phoneOps, counts.toPhone, list, m, p);
            continue;
          }
        }
        // a log entry or supply changed on both sides: the newer record wins, with each field only the other side changed since
        // the last sync kept (a Health case closed on one phone and noted on another stays closed, with the note: D1 #3 test2502).
        // Siphon only (the apps without mergeTanks keep the newer record whole, as before)
        // (not when only done / not done differs: that was decided above)
        if (cfg.mergeTanks && list !== cfg.mergeTanks && pChanged && hChanged && was !== undefined && !(p.summary === h.summary && p.description === h.description)) {
          const win = phoneWins ? p : h, lose = phoneWins ? h : p, m = mergeRecFields(win, lose, baseRec(was));
          if (m !== win) {
            const cm = canon(m);
            if (cm !== ch) copy(haOps, counts.toHA, list, m, h);
            if (cm !== cp) copy(phoneOps, counts.toPhone, list, m, p);
            continue;
          }
        }
        if (phoneWins) copy(haOps, counts.toHA, list, p, h); else copy(phoneOps, counts.toPhone, list, h, p);
      }
    }
    for (const k of outlived) {
      for (const it of pmAll.get(k) || []) phoneOps.push({ op: "remove", list: "deleted", uid: it.uid });
      for (const it of hmAll.get(k) || []) haOps.push({ op: "remove", list: "deleted", uid: it.uid, marked: true });
    }
    // the others are copied across (a newer one for the same thing, deleted, came back, deleted again, too)
    for (const [k, v] of pm) if (!outlived.has(k) && (!hm.has(k) || hm.get(k).deleted < v.deleted)) { haOps.push({ op: "add", list: "deleted", summary: v.item.summary, description: v.item.description }); counts.markers++; }
    for (const [k, v] of hm) if (!outlived.has(k) && (!pm.has(k) || pm.get(k).deleted < v.deleted)) { phoneOps.push({ op: "add", list: "deleted", summary: v.item.summary, description: v.item.description }); counts.markers++; }
    return { haOps, phoneOps, counts, notes, cleaned: [], skip };
  }

  // A sync that would delete a lot waits for the person to look at it first. Records that vanished from one
  // side with no deletion record are the risky kind (a wiped or damaged list looks just like that), so they
  // get a tighter limit: more than 5, or 2 or more that make up over 20% of the list.
  function needsReview(plan, phone, ha) {
    const over = (ops, list, len) => {
      const rm = ops.filter((o) => o.op === "remove" && o.list === list);
      const silent = rm.filter((o) => !o.marked).length;
      return rm.length > Math.max(5, 0.2 * len) || silent > 5 || (silent >= 2 && silent > 0.2 * len);
    };
    for (const list of LISTS) if (over(plan.phoneOps, list, (phone[list] || []).length) || over(plan.haOps, list, (ha[list] || []).length)) return true;
    return false;
  }
  // what a review showed, so that OK applies that plan and not a different one
  // (the changes themselves, not just how many: a different plan with the same counts must be shown again)
  const hashOf = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
  const opsSig = (ops) => hashOf((ops || []).map((o) => [o.op, o.list, o.uid || "", o.summary || o.rename || "", o.description || "", o.status || ""].join("\u0001")).sort().join("\u0002"));
  const planSig = (plan) => JSON.stringify([plan.counts.byList, plan.counts.markers, plan.counts.conflicts, opsSig(plan.phoneOps), opsSig(plan.haOps)]);

  const baseOf = (lists) => {
    const out = {};
    for (const list of LISTS) { out[list] = Object.create(null); for (const it of lists[list] || []) { const id = idOf(it); if (id && named(it) && !has(out[list], id)) out[list][id] = canon(it); } }
    const mk = {}; for (const [k, v] of markers(lists.deleted)) mk[k] = v.deleted;
    return { lists: out, markers: mk };
  };
  // Home Assistant's lists (as planned from) with the planned writes made: what it holds after them, unless another device
  // saved meanwhile. An add can't set "done" in Home Assistant, so it is taken as not done (the next sync sets it).
  function afterOps(ha, ops) {
    const out = {};
    for (const n of [...LISTS, "deleted"]) out[n] = (ha[n] || []).slice();
    for (const o of ops) {
      const l = out[o.list]; if (!l) continue;
      if (o.op === "add") l.push({ uid: null, summary: o.summary, status: "needs_action", description: o.description });
      else if (o.op === "update") { const i = l.findIndex((x) => x.uid === o.uid); if (i >= 0) l[i] = { ...l[i], ...(o.rename != null ? { summary: o.rename } : {}), ...(o.description != null ? { description: o.description } : {}), ...(o.status ? { status: o.status } : {}) }; }
      else if (o.op === "remove") out[o.list] = l.filter((x) => x.uid !== o.uid);
    }
    return out;
  }
  // The copy of the last sync after a sync that wrote but may not have finished: each record the two sides agree on as
  // they agree now; a record they still differ on keeps its copy from before (prev), so the next sync sees what changed.
  function agreedBase(phone, ha, prev) {
    const p = baseOf(phone), h = baseOf(ha), pl = prev && isObj(prev.lists) ? prev.lists : {}, lists = {};
    for (const list of LISTS) {
      const o = (lists[list] = Object.create(null)), was = isObj(pl[list]) ? pl[list] : {};
      for (const id of new Set([...Object.keys(p.lists[list]), ...Object.keys(h.lists[list])])) {
        if (has(p.lists[list], id) && p.lists[list][id] === getOwn(h.lists[list], id)) o[id] = p.lists[list][id];
        else if (has(was, id)) o[id] = was[id];
      }
    }
    const markers_ = { ...(prev && isObj(prev.markers) ? prev.markers : {}) };
    for (const [k, v] of Object.entries(p.markers)) if (has(h.markers, k)) markers_[k] = Math.max(v, h.markers[k]);
    return { lists, markers: markers_ };
  }
  // Lists that still differ after a sync (should be none): ["2 log", ...]
  const keysOfMarkers = (items) => { const o = {}; for (const k of markers(items).keys()) o[k] = "1"; return o; };
  function differences(phone, ha, skipIds = null) {
    const out = [];
    for (const list of [...LISTS, "deleted"]) {
      const pa = list === "deleted" ? keysOfMarkers(phone.deleted) : baseOf(phone).lists[list];
      const hb = list === "deleted" ? keysOfMarkers(ha.deleted) : baseOf(ha).lists[list];
      let n = 0;
      for (const id of new Set([...Object.keys(pa), ...Object.keys(hb)])) if (getOwn(pa, id) !== getOwn(hb, id) && !(skipIds && skipIds[list] && skipIds[list].has(id))) n++;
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
      // an answer that isn't a list of items: Home Assistant was reached, but what it sent can't be used
      if (!isObj(r) || !Array.isArray(r.items) || r.items.some((x) => !isObj(x))) { const e = new Error(`Home Assistant sent lists ${cfg.appName} can't read`); e.code = "unreadable"; throw e; }
      out[name] = r.items.map((x) => ({ uid: x.uid, summary: x.summary, status: x.status, description: x.description }));
    }
    return out;
  }

  // Home Assistant's records as the phone may keep them: cleaned the way a backup import cleans them.
  // Records that can't be used (a log entry with no real date) are left out and their ids listed in skipIds.
  function cleanHA(ha) {
    const lists = { ...ha }, skipIds = {}, notes = [], cleaned = [], uncleaned = {};
    const cleanItem = cfg.clean || ((list, it) => ({ summary: it.summary, description: it.description, changed: false, bad: null }));
    for (const list of LISTS) {
      let bad = 0; const why = new Set(), fixedNames = []; skipIds[list] = new Set(); uncleaned[list] = Object.create(null);
      lists[list] = (ha[list] || []).filter(Boolean).map((it) => {
        const id = idOf(it);
        const c = cleanItem(list, it);
        if (c.bad && id) { bad++; why.add(c.bad); skipIds[list].add(id); return null; }
        if (c.changed && id) {
          fixedNames.push(String(c.summary || "").trim() || "(no name)");
          uncleaned[list][id] = canon(it);
          return { ...it, summary: c.summary, description: c.description };
        }
        return it;
      }).filter(Boolean);
      if (bad) notes.push(`${items(bad, list)} in Home Assistant skipped (${[...why].join(", ")})`);
      if (fixedNames.length) {
        const shown = fixedNames.slice(0, 3).map((x) => (x.length > 40 ? `${x.slice(0, 40)}…` : x)).join(", ") + (fixedNames.length > 3 ? ` and ${fixedNames.length - 3} more` : "");
        cleaned.push(`${items(fixedNames.length, list)} from Home Assistant (${shown}) had values ${cfg.appName} can't use (negative or odd numbers, long names); they were fixed on this phone`);
      }
    }
    return { lists, skipIds, notes, cleaned, uncleaned };
  }

  // Write planned changes to Home Assistant, one list call at a time.
  // done: the ops Home Assistant confirmed are pushed to it as they are (so a sync that fails midway knows what landed)
  async function applyHA(conn, ops, done = []) {
    const svc = (service, list, data) => conn.call({ type: "call_service", domain: "todo", service, target: { entity_id: ENTITY[list] }, service_data: data });
    const removes = {};
    for (const o of ops) {
      if (o.op === "remove") { (removes[o.list] = removes[o.list] || []).push(o); continue; }
      if (o.op === "add") await svc("add_item", o.list, { item: o.summary, ...(o.description != null ? { description: o.description } : {}) });
      else await svc("update_item", o.list, { item: o.uid, ...(o.rename != null ? { rename: o.rename } : {}), ...(o.description != null ? { description: o.description } : {}), status: o.status });
      done.push(o);
    }
    for (const [list, rm] of Object.entries(removes)) { await svc("remove_item", list, { item: rm.map((o) => o.uid) }); done.push(...rm); }
  }

  // Everything one sync does. `lock(fn)` runs fn with the card's writes paused (LocalHass run).
  // Returns {status: "done"|"review", plan, counts, left}.
  // stop(): checked once the lock is held; true means "don't touch anything" (the person signed out meanwhile).
  async function runSync({ conn, store, lock = (fn) => fn(), review = true, approved = null, stop = null, beforeWrite = null, now = Date.now() }) {
    let haRaw = await fetchHA(conn);
    return lock(async () => {
      if (stop && stop()) return { status: "stopped" };
      // read inside the lock: an import or restore that just ran has reset this
      const st = parse((await store.backend.read(STATE_FILE)) || "") || {};
      // plan from one read of Home Assistant
      const planFrom = (raw) => {
        let base = st.base || null;
        const clean = cleanHA(raw), ha = clean.lists;
        // after an import or restore the phone is what's right: Home Assistant as it is now is the starting point,
        // so whatever differs is the phone's change (and asks first)
        const phoneWins = !base && st.phoneWins === true;
        if (phoneWins) base = baseOf(ha);
        // a list that was there at the last sync but is missing on the phone (files gone, or damaged) is not
        // "the phone deleted it": forget the last sync for that list, so this one copies the records back and asks first.
        // A deletion record only counts when it is newer than the record it covers (an older one is a past life of it).
        const pmk = markers(store.lists.deleted);
        const lostLists = new Set();
        if (base && !phoneWins) {
          for (const l of LISTS) {
            const bl = (base.lists && base.lists[l]) || {};
            const onPhone = new Set((store.lists[l] || []).map(idOf).filter(Boolean));
            const stampOf = (c) => { try { const d = JSON.parse(c)[2]; return isObj(d) && typeof d.updated === "number" ? d.updated : 0; } catch (e) { return 0; } };
            const missing = Object.keys(bl).some((id) => !onPhone.has(id) && !(pmk.has(`${l}:${id}`) && pmk.get(`${l}:${id}`).deleted >= stampOf(bl[id])));
            if (missing && (!(store.lists[l] || []).length || (store.lost && store.lost[l]))) lostLists.add(l);
          }
        }
        const lost = lostLists.size > 0;
        const keepHA = phoneWins && st.keepHA === true;
        const plan = planSync({ phone: store.lists, ha, base, now, lostLists, phoneWins, keepHA, skipIds: clean.skipIds, uncleaned: clean.uncleaned, markAt: phoneWins ? Number(st.at) || 1 : null });
        plan.notes.push(...clean.notes); plan.cleaned = clean.cleaned;
        const first = !base || lost;
        const nothing = !plan.haOps.length && !plan.phoneOps.length;
        const risky = first || phoneWins || needsReview(plan, store.lists, ha);
        return { clean, ha, phoneWins, lost, plan, first, nothing, sig: planSig(plan), risky };
      };
      // review=false alone is for tests; the app passes what the person approved, and a plan that changed
      // since then is shown again instead of applied
      const mustAsk = (x) => !x.nothing && x.risky && (review || (approved != null && approved !== x.sig));
      const rawKey = (raw) => JSON.stringify(Object.keys(ENTITY).map((n) => (raw[n] || []).map((x) => [x.uid, x.summary, x.status, x.description])));
      // an app's own fix-up of the phone before planning (Leaflitter: a new bin named like another bin there is renamed,
      // since its log files entries by name); it returns what it did ({renamed: [[from, to]]}), said with the result
      let pre = null;
      if (cfg.beforePlan && st.base) { try { pre = await cfg.beforePlan({ store, ha: cleanHA(haRaw).lists, base: st.base }); } catch (e) { pre = null; } }
      let P = planFrom(haRaw);
      // Home Assistant is read again just before writing: another device that saved meanwhile (the dashboard, another
      // phone) would otherwise be overwritten by a plan made from the older read. A change means plan again.
      for (let i = 0; i < 3 && !P.nothing && !mustAsk(P); i++) {
        const again = await fetchHA(conn);
        if (rawKey(again) === rawKey(haRaw)) break;
        haRaw = again; P = planFrom(haRaw);
      }
      let { clean, ha } = P, agreed = null;
      const { phoneWins, lost, plan, first, nothing, sig } = P;
      if (mustAsk(P)) return { status: "review", first, lost, phoneWins, plan, counts: plan.counts, ha, sig, pre };
      if (!nothing) {
        // the caller can note what is owed (a recount) before anything is written: if this is cut off, it still knows
        if (beforeWrite) await beforeWrite(plan);
        // keep a copy of the phone from before a sync that changes or removes phone records (Restore uses it)
        if (plan.phoneOps.some((o) => o.op !== "add")) await store.backend.write(SNAPSHOT_FILE, JSON.stringify({ at: now, phone: store.lists, ha: haRaw }));
        // and of Home Assistant before a sync that removes its records
        if (plan.haOps.some((o) => o.op === "remove" && o.list !== "deleted")) await store.backend.write(HA_COPY_FILE, JSON.stringify({ at: now, ha: haRaw }));
        // Cut off while writing Home Assistant: a record Home Assistant now holds exactly as the phone does (a write it
        // confirmed) gets that as its copy of the last sync, so the next sync doesn't take the phone's value (now on both
        // sides) for a change made on the phone only, and miss Home Assistant's later change back to the old value. Not for a
        // record with a deletion record on either side, and no deletion record is taken as known: those depend on which side
        // has seen the delete. (Not saved before the phone's part on a sync that goes on: the chaos checks lost data that way.)
        const landed = [];
        const saveLanded = async () => {
          if (!landed.length || !st.base || phoneWins || lost) return;
          try {
            const H2 = afterOps(ha, landed), ag = agreedBase(store.lists, H2, st.base), mk = new Set([...markers(store.lists.deleted).keys(), ...markers(H2.deleted).keys()]);
            for (const list of LISTS) for (const id of Object.keys(ag.lists[list])) if (mk.has(`${list}:${id}`)) { if (has(st.base.lists && st.base.lists[list], id)) ag.lists[list][id] = st.base.lists[list][id]; else delete ag.lists[list][id]; }
            await store.backend.write(STATE_FILE, JSON.stringify({ ...st, base: { lists: ag.lists, markers: st.base.markers || {} }, lastTry: now, left: ["unfinished"] }));
          } catch (e2) { /* the old copy stays */ }
        };
        try { await applyHA(conn, plan.haOps, landed); } catch (e) { await saveLanded(); throw e; }
        if (plan.phoneOps.length) await store.applyOps(plan.phoneOps);
        // both sides are written: remember what they now agree on before reading Home Assistant back, so a sync cut off
        // here (or one another device saved during) still leaves the right copy of the last sync for those records
        agreed = agreedBase(store.lists, afterOps(ha, plan.haOps), st.base);
        await store.backend.write(STATE_FILE, JSON.stringify({ ...st, base: agreed, lastTry: now, left: ["unfinished"] }));
        haRaw = await fetchHA(conn);
        clean = cleanHA(haRaw); ha = clean.lists;
        // HA's add_item can't set "completed": fix status (only) on anything just added
        const fix = [];
        for (const list of LISTS) {
          const P = index(store.lists[list], "", list, [], null), H = index(ha[list], "", list, [], null);
          for (const [id, h] of H) { const p = P.get(id); if (p && status(p) !== status(h) && p.summary === h.summary && p.description === h.description) fix.push({ op: "update", list, uid: h.uid, status: status(p) }); }
        }
        if (fix.length) { await applyHA(conn, fix); haRaw = await fetchHA(conn); clean = cleanHA(haRaw); ha = clean.lists; }
      }
      const left = differences(store.lists, ha, plan.skip || clean.skipIds);
      const newState = { base: baseOf(store.lists), lastSync: now, lastCounts: plan.counts, left };
      let deduped = [];
      if (!left.length) {
        await store.backend.write(STATE_FILE, JSON.stringify(newState));
        if (store.lost && Object.keys(store.lost).length && typeof store.clearLost === "function") await store.clearLost();
        // both sides agree now: an order marked Arrived on two phones before they synced is one arrival, not two.
        // Removed on the phone after the sync's memory was saved, so the next sync removes them in Home Assistant too.
        if (cfg.dedupe) deduped = await dedupeOrders(store, now).catch(() => []);
      } else await store.backend.write(STATE_FILE, JSON.stringify({ ...st, ...(agreed ? { base: agreedBase(store.lists, ha, agreed) } : {}), lastTry: now, left }));
      return { status: "done", plan, counts: plan.counts, left, ha, changedPhone: plan.phoneOps.length > 0 || deduped.length > 0 || !!(pre && pre.renamed && pre.renamed.length), deduped, pre };
    });
  }

  // An order marked Arrived on two phones before they synced leaves two Added entries (and two Dead On Arrival losses)
  // with the same orderId. Keeps the earliest of each (date, then when it was logged, then id) and removes the rest on the
  // phone with a deletion record. Returns [{ what, count, type }] for each entry removed.
  async function dedupeOrders(store, now = Date.now()) {
    const groups = new Map();
    for (const it of store.lists.log || []) {
      const d = parse(it.description);
      if (!d || d.orderId == null || d.orderId === "" || d.move || !["added", "loss"].includes(d.type)) continue;
      const k = `${d.type}|${String(d.orderId)}`;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push({ it, d });
    }
    const ops = [], gone = [];
    const at = (d) => Number(d.ts) || Number(d.sortKey) || Number(d.updated) || 0;
    for (const g of groups.values()) {
      if (g.length < 2) continue;
      g.sort((a, b) => String(a.d.date || "").localeCompare(String(b.d.date || "")) || at(a.d) - at(b.d) || String(a.d.id).localeCompare(String(b.d.id)));
      for (const { it, d } of g.slice(1)) {
        ops.push({ op: "remove", list: "log", uid: it.uid });
        if (d.id != null && d.id !== "") ops.push({ op: "add", list: "deleted", summary: String(d.id), description: JSON.stringify({ id: String(d.id), list: "log", deleted: now, summary: it.summary, v: 1 }) });
        gone.push({ what: d.what || "", count: d.count, type: d.type });
      }
    }
    if (ops.length) await store.applyOps(ops);
    return gone;
  }

  // "2 log entries added, 1 tank changed" for one direction (byList = counts.byList.toHA or .toPhone)
  const NOUN = cfg.noun;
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

  return { planSync, needsReview, planSig, mergePlants, runSync, dedupeOrders, fetchHA, cleanHA, applyHA, differences, baseOf, canon, describe, describeLists, LISTS, ENTITY, STATE_FILE, SNAPSHOT_FILE, IMPORT_FILE, HA_COPY_FILE };
  }
  const api = make(FISH);
  api.make = make;
  return api;
});
