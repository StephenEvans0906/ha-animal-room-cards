// ZR2 copy: SEEDS=1 prints every failing seed to stderr.
// Duet item A: random model check of the two-way sync (app/www/sync.js + store.js) against a fake Home Assistant.
// Run from the repo root:  NODE_PATH=./node_modules node reports/2026-12-18-A/duet-A.js [sessionsPerScenario] [onlyScenario] [onlySeed]
// No livestock rules: tanks (add/edit/archive), log and supplies (add/edit/delete) and deletion markers.
const path = require("path");
const ROOT = process.env.SIPHON_ROOT || process.cwd();
const S = require(path.join(ROOT, "app/www/sync.js"));
const { Store } = require(path.join(ROOT, "app/www/store.js"));
const J = JSON.stringify;
const clone = (x) => JSON.parse(J(x));

// ---------- seeded random ----------
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- fake Home Assistant (test38 pattern), with cut-off syncs ----------
// failAt: the Nth todo service call fails. failMode "before": nothing applied; "after": applied, but the reply is lost.
function fakeHA() {
  const E = S.ENTITY, ha = { lists: {}, calls: 0, failAt: null, failMode: "before", n: 0 };
  for (const eid of Object.values(E)) ha.lists[eid] = [];
  ha.conn = {
    async call(m) {
      if (m.type === "todo/item/list") return { items: clone(ha.lists[m.entity_id]) };
      if (m.type === "call_service" && m.domain === "todo") {
        ha.calls++;
        const fail = ha.failAt != null && ha.calls >= ha.failAt;
        if (fail && ha.failMode === "before") throw new Error("Connection lost");
        const L = ha.lists[m.target.entity_id], d = m.service_data;
        const find = (ref) => { const i = L.findIndex((x) => x.uid === ref); if (i < 0) throw new Error("Unable to find to-do list item"); return i; };
        if (m.service === "add_item") L.push({ uid: `ha-${++ha.n}`, summary: d.item, status: "needs_action", description: d.description });
        else if (m.service === "update_item") { const i = find(d.item); L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) }; }
        else if (m.service === "remove_item") { for (const r of d.item) L.splice(find(r), 1); }
        if (fail) throw new Error("Connection lost");
        return null;
      }
      throw new Error(`Unknown command ${m.type}`);
    },
  };
  ha.view = () => Object.fromEntries(Object.entries(E).map(([n, eid]) => [n, ha.lists[eid]]));
  return ha;
}

// ---------- a phone backend that can be killed on the Nth write (optionally leaving a torn file) ----------
class Killed extends Error {}
function killableBackend(files, R) {
  const b = { kind: "memory", files, budget: Infinity, torn: false,
    async read(n) { return Object.prototype.hasOwnProperty.call(files, n) ? files[n] : null; },
    async write(n, t) {
      if (b.dead) throw new Killed("phone already stopped");
      if (b.budget-- <= 0) { if (b.torn && t.length > 2) files[n] = t.slice(0, Math.floor(R() * t.length)); b.dead = true; throw new Killed("phone killed mid-save"); }
      files[n] = t;
    } };
  return b;
}

const idOf = (it) => { try { const d = JSON.parse(it.description); return d && d.id ? String(d.id) : null; } catch (e) { return null; } };
const dataOf = (it) => { try { return JSON.parse(it.description); } catch (e) { return {}; } };
const canonRec = (it) => S.canon(it);

const SCEN = {
  basic: { skew: 0, cut: 0, kill: 0, big: 0 },
  skew: { skew: 600000, cut: 0, kill: 0, big: 0 },
  cutoff: { skew: 0, cut: 0.5, kill: 0, big: 0 },
  kill: { skew: 0, cut: 0, kill: 0.25, big: 0 },
  review: { skew: 0, cut: 0, kill: 0, big: 0.06 },
  combined: { skew: 600000, cut: 0.35, kill: 0.15, big: 0.04 },
};

async function session(scName, seed) {
  const C = SCEN[scName], R = rng(seed), pick = (a) => a[Math.floor(R() * a.length)];
  const out = { scName, seed, viol: [], notes: [], syncs: 0, reviews: 0, conflicts: 0 };
  const bad = (kind, msg) => out.viol.push({ kind, msg });
  let real = 1765000000000;
  const skewP = C.skew ? Math.round((R() * 2 - 1) * C.skew) : 0, skewH = C.skew ? Math.round((R() * 2 - 1) * C.skew) : 0;
  const clockP = () => real + skewP, clockH = () => real + skewH;
  const ha = fakeHA(), files = {}, backend = killableBackend(files, R);
  let store = await new Store(backend).load();
  const reload = async () => { backend.budget = Infinity; backend.dead = false; store = await new Store(backend).load(); };
  // ledger: id -> [{t, side, kind: "put"|"del", item, stamp, marker}]
  const L = new Map(); const ev = (id, e) => { if (!L.has(id)) L.set(id, []); L.get(id).push({ t: real, ...e }); };
  const lostMarker = new Set(), silent = new Set(), wiped = new Map(); let wipedList = null; const trace = []; const T = (m) => { if (process.env.TRACE) trace.push(`${real-1765000000000} ${m}`); };
  let nId = 0;
  const newRec = (list, side) => {
    const id = `${side[0]}${++nId}`, stamp = side === "phone" ? clockP() : clockH();
    if (list === "tanks") return { summary: `Tank ${nId}`, status: "needs_action", description: J({ id, name: `Tank ${nId}`, gallons: 10 + nId, updated: stamp, v: 1 }) };
    if (list === "log") return { summary: `Note ${nId}`, status: "needs_action", description: J({ id, tankId: "t0", type: pick(["wc", "feed", "note", "dose"]), date: "2026-12-18", note: `n${nId}`, updated: stamp, v: 1 }) };
    return { summary: `Supply ${nId}`, status: R() < 0.2 ? "completed" : "needs_action", description: J({ id, name: `Supply ${nId}`, qty: 1 + (nId % 5), updated: stamp, v: 1 }) };
  };
  const editOf = (list, it, side) => {
    const d = dataOf(it), stamp = side === "phone" ? clockP() : clockH();
    d.updated = stamp; d.v = 1; d.rev = (d.rev || 0) + 1; d.by = side;
    let status = it.status, summary = it.summary;
    if (list === "tanks" && R() < 0.3) { d.archived = !d.archived; status = d.archived ? "completed" : "needs_action"; }
    else if (list === "supplies" && R() < 0.3) status = status === "completed" ? "needs_action" : "completed";
    if (R() < 0.4) summary = `${summary.split(" #")[0]} #${d.rev}`;
    return { summary, status, description: J(d) };
  };
  const marker = (list, id, stamp) => ({ summary: id, status: "needs_action", description: J({ id, list, deleted: stamp, summary: id, v: 1 }) });
  const killMaybe = () => { if (C.kill && R() < C.kill) { backend.budget = Math.floor(R() * 6); backend.torn = R() < 0.5; return true; } backend.budget = Infinity; return false; };

  // ---- one phone save that may be killed. Returns true if saved; checks it saved all-or-nothing ----
  const noUid = (lists) => J(Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, v.map(({ uid, ...r }) => r)])));
  async function phoneSave(ops) {
    const before = noUid(store.lists);
    // what the save would give (dry run on a copy)
    const dry = await new Store(killableBackend({}, R)).load();
    for (const n of Object.keys(dry.lists)) dry.lists[n] = clone(store.lists[n]);
    await dry.applyOps(ops);
    const after = noUid(dry.lists);
    killMaybe();
    try { await store.applyOps(ops); backend.budget = Infinity; return true; }
    catch (e) {
      if (!(e instanceof Killed)) throw e;
      await reload(); // what the next start of the app sees
      const now = noUid(store.lists);
      if (now === before) return false;
      if (now === after) { out.notes.push("kill-after-save-stands"); return "after"; }
      bad("torn-save", `a save cut off by a kill left neither the old nor the new lists (${ops.map((o) => o.op + ":" + o.list).join(",")})`);
      return false;
    }
  }

  // ---- user actions ----
  async function phoneAction() {
    const list = pick(["tanks", "log", "log", "supplies"]);
    const have = store.lists[list].filter((x) => idOf(x));
    const r = R();
    if (!have.length || r < 0.35) {
      const it = newRec(list, "phone");
      if (wipedList === list) for (const w of wiped.values()) if (w.list === list) w.addedFirst = true;
      if (await phoneSave([{ op: "add", list, ...it }])) ev(idOf(it), { side: "phone", kind: "put", item: it, stamp: dataOf(it).updated });
      return;
    }
    const it = pick(have), id = idOf(it);
    if (list === "tanks" || r < 0.7) {
      const n = editOf(list, it, "phone");
      const ok = await phoneSave([{ op: "update", list, uid: it.uid, rename: n.summary, description: n.description, status: n.status }]);
      if (ok) ev(id, { side: "phone", kind: "put", item: n, stamp: dataOf(n).updated });
      return;
    }
    await phoneDelete(list, it);
  }
  async function phoneDelete(list, it) {
    const id = idOf(it), stamp = clockP();
    // the card: remove_item, then the deletion marker (two separate saves)
    const ok1 = await phoneSave([{ op: "remove", list, uid: it.uid }]);
    if (!ok1) return false;
    ev(id, { side: "phone", kind: "del", stamp, marker: false });
    const ok2 = await phoneSave([{ op: "add", list: "deleted", ...marker(list, id, stamp) }]);
    if (ok2) L.get(id)[L.get(id).length - 1].marker = true; else lostMarker.add(id);
    return true;
  }
  const H = (list) => ha.lists[S.ENTITY[list]];
  function haAction() {
    const list = pick(["tanks", "log", "log", "supplies"]);
    const have = H(list).filter((x) => idOf(x));
    const r = R();
    if (!have.length || r < 0.35) {
      const it = newRec(list, "ha");
      H(list).push({ uid: `ha-${++ha.n}`, ...it }); // the HA card's add_item+update for status
      ev(idOf(it), { side: "ha", kind: "put", item: it, stamp: dataOf(it).updated });
      return;
    }
    const it = pick(have), id = idOf(it);
    if (list === "tanks" || r < 0.7) {
      const n = editOf(list, it, "ha");
      Object.assign(it, n);
      ev(id, { side: "ha", kind: "put", item: n, stamp: dataOf(n).updated });
      return;
    }
    haDelete(list, it);
  }
  function haDelete(list, it) {
    const id = idOf(it), stamp = clockH();
    H(list).splice(H(list).indexOf(it), 1);
    H("deleted").push({ uid: `ha-${++ha.n}`, ...marker(list, id, stamp) });
    ev(id, { side: "ha", kind: "del", stamp, marker: true });
  }

  // ---- a sync. clean: no failures. Returns the result (or null when it was cut off / killed) ----
  let pendingCheck = null; // a silent wipe that the next sync must not apply without review
  async function sync({ clean = false, approveP = 0.85 } = {}) {
    out.syncs++;
    ha.calls = 0; ha.failAt = null;
    if (!clean && C.cut && R() < C.cut) { ha.failAt = 1 + Math.floor(R() * 8); ha.failMode = R() < 0.5 ? "before" : "after"; }
    if (!clean) killMaybe(); else backend.budget = Infinity;
    const haBefore = J(ha.view()), phBefore = J(store.lists);
    let r;
    try { r = await S.runSync({ conn: ha.conn, store, review: true, now: clockP() }); }
    catch (e) { ha.failAt = null; if (e instanceof Killed) await reload(); else if (!/Connection lost/.test(e.message)) throw e; return null; }
    ha.failAt = null;
    T(`sync ${r.status} toHA=${r.plan?r.plan.haOps.map(o=>o.op+':'+o.list+':'+(o.summary||o.rename||o.uid)).join(','):''} toPh=${r.plan?r.plan.phoneOps.map(o=>o.op+':'+o.list+':'+(o.summary||o.rename||o.uid)).join(','):''}`);
    if (r.status === "review") {
      out.reviews++;
      if (J(ha.view()) !== haBefore || J(store.lists) !== phBefore) bad("review-changed-data", "a sync that stopped for review changed data");
      if (pendingCheck) { pendingCheck = null; out.wipesCaught = (out.wipesCaught || 0) + 1; } // caught
      if (!clean && R() > approveP) return r; // the person tapped "Not now"
      // sometimes something changes between showing the plan and the OK: the old OK must not apply the new plan
      if (!clean && R() < 0.25) {
        haAction();
        const ph2 = J(store.lists), ha2 = J(ha.view());
        try {
          const r2 = await S.runSync({ conn: ha.conn, store, review: false, approved: r.sig, now: clockP() });
          out.staleOk = (out.staleOk || 0) + 1; if (r2.status === "review") out.staleOkReshown = (out.staleOkReshown || 0) + 1;
          if (r2.status === "done" && r2.plan && (r2.plan.haOps.length || r2.plan.phoneOps.length)) {
            if (S.needsReview(r2.plan, JSON.parse(ph2), JSON.parse(ha2))) bad("stale-ok-applied", "an OK for an older plan applied a different risky plan");
          }
          return r2;
        } catch (e) { if (e instanceof Killed) await reload(); else if (!/Connection lost/.test(e.message)) throw e; return null; }
      }
      backend.budget = Infinity;
      try { r = await S.runSync({ conn: ha.conn, store, review: false, approved: r.sig, now: clockP() }); T(`approved -> ${r.status}`); }
      catch (e) { if (e instanceof Killed) await reload(); else if (!/Connection lost/.test(e.message)) throw e; return null; }
      return r;
    }
    if (r.status === "done" && wipedList && r.plan && r.plan.haOps.some((o) => o.op === "remove" && !o.marked && o.list === wipedList)) bad("phone-wipe:HA-removal-without-review", `${r.plan.haOps.filter((o) => o.op === "remove" && !o.marked).length} HA ${wipedList} removed with no review`);
    if (r.status === "done") wipedList = null;
    if (pendingCheck) {
      const rm = r.plan.phoneOps.filter((o) => o.op === "remove" && o.list === pendingCheck.list && !o.marked).length;
      if (rm >= 6) bad("wipe-not-reviewed", `${rm} silent removals applied without review`);
      pendingCheck = null;
    }
    if (r.plan) out.conflicts += r.plan.counts.conflicts;
    return r;
  }

  // ---- special events (big deletions and wipes) ----
  async function bigEvent() {
    const k = R();
    if (k < 0.35) { // phone deletes 6-10 log entries in a row
      const have = store.lists.log.filter((x) => idOf(x)).slice(0, 6 + Math.floor(R() * 5));
      for (const it of have) { if (!(await phoneDelete("log", it))) break; real += 1000; }
    } else if (k < 0.6) { // HA card deletes 6-10
      for (const it of H("log").filter((x) => idOf(x)).slice(0, 6 + Math.floor(R() * 5))) { haDelete("log", it); real += 1000; }
    } else if (k < 0.8) { // the HA log list is emptied outside the card (no markers)
      const gone = H("log").filter((x) => idOf(x));
      if (gone.length >= 6) { pendingCheck = { list: "log" }; out.bigWipes = (out.bigWipes || 0) + 1; }
      for (const it of gone) { ev(idOf(it), { side: "ha", kind: "del", stamp: clockH(), marker: false }); silent.add(idOf(it)); }
      ha.lists[S.ENTITY.log] = []; T(`wiped HA log ${gone.length}`);
    } else { // phone storage for one list lost right after a clean sync (not a delete: must come back)
      const r = await settle(2);
      if (!r) return;
      const list = pick(["tanks", "log", "supplies", "deleted"]);
      if (list !== "deleted") for (const it of store.lists[list]) { const id = idOf(it); if (id) wiped.set(id, { list, addedFirst: false }); }
      wipedList = list;
      delete files[`${list}.json`]; delete files[`${list}.json.new`];
      await reload();
      out.notes.push(`wiped-phone-${list}`); T(`wiped phone ${list}`);
    }
  }

  async function settle(n) {
    let last = null;
    for (let i = 0; i < n; i++) last = await sync({ clean: true });
    return last;
  }

  // ---- the session ----
  // start: a few records on each side, first sync (it asks first), approved
  for (let i = 0; i < 4; i++) { await phoneAction(); real += 5000; haAction(); real += 5000; }
  const steps = 40 + Math.floor(R() * 60);
  for (let s = 0; s < steps; s++) {
    real += 1000 + Math.floor(R() * 180000);
    const r = R();
    if (C.big && r < C.big) await bigEvent();
    else if (r < 0.37) await phoneAction();
    else if (r < 0.74) haAction();
    else await sync();
  }
  real += 60000;
  // ---- two clean syncs: both sides must then be identical ----
  const r1 = await sync({ clean: true }); real += 1000;
  const r2 = await sync({ clean: true }); real += 1000;
  const diff = S.differences(store.lists, ha.view());
  if (diff.length) bad("not-identical-after-2", diff.join(", "));
  const r3 = await S.runSync({ conn: ha.conn, store, review: true, now: clockP() });
  if (r3.plan && (r3.plan.haOps.length || r3.plan.phoneOps.length)) bad("third-sync-not-noop", `${r3.plan.haOps.length} to HA, ${r3.plan.phoneOps.length} to phone`);
  // ---- duplicates ----
  for (const [side, lists] of [["phone", store.lists], ["ha", ha.view()]]) for (const list of ["tanks", "log", "supplies"]) {
    const ids = lists[list].map(idOf); const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
    if (dup.length) bad("duplicate", `${side} ${list}: ${[...new Set(dup)].join(",")}`);
    const uids = lists[list].map((x) => x.uid); if (new Set(uids).size !== uids.length) bad("duplicate-uid", `${side} ${list}`);
  }
  // ---- presence and content against the ledger ----
  const final = {}; for (const list of ["tanks", "log", "supplies"]) for (const it of store.lists[list]) final[idOf(it)] = it;
  const haIds = new Set(); for (const list of ["tanks", "log", "supplies"]) for (const it of H(list)) haIds.add(idOf(it));
  const markerIds = new Set([...store.lists.deleted, ...H("deleted")].map((x) => dataOf(x).id));
  out.records = L.size;
  for (const [id, evs] of L) {
    const last = evs[evs.length - 1], lastPut = [...evs].reverse().find((e) => e.kind === "put");
    const want = last.kind === "put", have = !!final[id];
    // was the real-time order the same as the stamp order? (skew)
    const stampOrdered = evs.every((e, i) => i === 0 || e.stamp > evs[i - 1].stamp);
    const delCause = evs.some((e) => e.kind === "del" && !e.marker) ? (evs.some((e) => e.kind === "del" && silent.has(id) && !e.marker) ? "silent-wipe" : "lost-marker") : null;
    const cause = delCause || (!stampOrdered ? "skew" : null);
    let gap = 0; for (let i = 1; i < evs.length; i++) if (evs[i].stamp <= evs[i - 1].stamp) gap = Math.round((evs[i].t - evs[i - 1].t) / 1000);
    if (cause === "skew" && ((want && !have) || (!want && have) || (want && have && canonRec(final[id]) !== canonRec(lastPut.item)))) { out.skewGaps = out.skewGaps || []; out.skewGaps.push({ gap, clockDiff: Math.round(Math.abs(skewP - skewH) / 1000) }); }
    if (want && !have) {
      if (wiped.has(id)) bad(wiped.get(id).addedFirst ? "phone-wipe-then-add:HA-copy-deleted" : "phone-wipe:HA-copy-deleted", `${id} lost when the phone's ${wiped.get(id).list} storage was lost`);
      else if (!evs.some((e) => e.kind === "del")) bad("vanished-never-deleted", `${id} gone with no delete anywhere`);
      else bad(cause ? `edit-after-delete-lost:${cause}` : "edit-after-delete-lost", `${id} edited after its delete but gone`);
    } else if (!want && have) {
      bad(cause ? `delete-lost:${cause}` : "delete-lost", `${id} deleted last but still there`);
    } else if (want && have && canonRec(final[id]) !== canonRec(lastPut.item)) {
      bad(cause ? `not-latest-edit:${cause}` : "not-latest-edit", `${id} doesn't hold its latest edit`);
    }
    if (!have && !wiped.has(id) && !markerIds.has(id) && !evs.some((e) => e.kind === "del" && !e.marker)) bad("gone-without-marker", id);
  }
  if (process.env.TRACE) { for (const v of out.viol) { const id = v.msg.split(" ")[0]; if (L.has(id)) out[`ledger:${id}`] = L.get(id).map((e) => `${e.side}:${e.kind}${e.kind==="del"?(e.marker?"+mk":"-mk"):""}@real${e.t-1765000000000}/stamp${e.stamp-1765000000000}`); } out.trace = trace; }
  return out;
}

(async () => {
  const N = Number(process.argv[2] || 1000), only = process.argv[3], onlySeed = process.argv[4] ? Number(process.argv[4]) : null;
  const report = {};
  for (const sc of Object.keys(SCEN)) {
    if (only && only !== sc) continue;
    const agg = { sessions: 0, clean: 0, syncs: 0, reviews: 0, records: 0, conflicts: 0, kinds: {}, firstSeed: {} };
    const t0 = Date.now();
    for (let i = 0; i < N; i++) {
      const seed = onlySeed != null ? onlySeed : (Object.keys(SCEN).indexOf(sc) + 1) * 100000 + i;
      let o;
      try { o = await session(sc, seed); }
      catch (e) { o = { viol: [{ kind: "crash", msg: e.stack.split("\n").slice(0, 3).join(" | ") }], syncs: 0, reviews: 0, records: 0, conflicts: 0 }; }
      if (o.skewGaps) for (const g of o.skewGaps) { agg.maxGap = Math.max(agg.maxGap || 0, g.gap); if (g.gap > g.clockDiff) agg.gapOverDiff = (agg.gapOverDiff || 0) + 1; agg.skewRecs = (agg.skewRecs || 0) + 1; }
      for (const k of ["staleOk", "staleOkReshown", "bigWipes", "wipesCaught"]) agg[k] = (agg[k] || 0) + (o[k] || 0);
      agg.sessions++; agg.syncs += o.syncs; agg.reviews += o.reviews; agg.records += o.records || 0; agg.conflicts += o.conflicts;
      if (!o.viol.length) agg.clean++;
      const seen = new Set();
      for (const v of o.viol) { if (seen.has(v.kind)) continue; seen.add(v.kind); if (process.env.SEEDS) console.error(`SEED ${sc} ${seed} ${v.kind} ${v.msg}`); agg.kinds[v.kind] = (agg.kinds[v.kind] || 0) + 1; if (!agg.firstSeed[v.kind]) agg.firstSeed[v.kind] = `${seed} ${v.msg}`; }
      if (onlySeed != null) { console.log(J(o, null, 1)); break; }
    }
    agg.secs = Math.round((Date.now() - t0) / 1000);
    report[sc] = agg;
    console.log(`\n== ${sc}: ${agg.clean}/${agg.sessions} sessions clean (${agg.syncs} syncs, ${agg.reviews} reviews, ${agg.records} records, ${agg.conflicts} two-sided edits, ${agg.secs}s)`);
    if (agg.staleOk || agg.bigWipes) console.log(`   OK pressed after the plan changed: ${agg.staleOk}, shown again: ${agg.staleOkReshown}; HA log emptied (6+): ${agg.bigWipes}, stopped for review before applying: ${agg.wipesCaught}`);
    if (agg.skewRecs) console.log(`   skew records: ${agg.skewRecs}; longest real gap between the two events ${agg.maxGap}s; gaps longer than the clock difference: ${agg.gapOverDiff || 0}`);
    for (const [k, n] of Object.entries(agg.kinds).sort((a, b) => b[1] - a[1])) console.log(`   ${k}: ${n} sessions  e.g. seed ${agg.firstSeed[k]}`);
  }
  process.exit(0);
})();
