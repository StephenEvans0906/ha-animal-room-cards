// Sync stress test: random edits and deletes on both sides, syncs that fail part-way, app restarts; the result is
// checked against what the rules say should happen, and a second sync must find nothing to do.
const R = require("path").join(__dirname, "..") + "/";
const S = require(R + "app/www/sync.js");
const { Store, memoryBackend } = require(R + "app/www/store.js");
const J = JSON.stringify, clone = (x) => JSON.parse(J(x));
let seed = Number(process.argv[2] || 7);
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const LISTS = ["tanks", "log", "supplies"];
let uidN = 0;
function fakeHA() {
  const ha = { lists: {}, calls: 0, failAfter: null };
  for (const eid of Object.values(S.ENTITY)) ha.lists[eid] = [];
  ha.conn = { async call(m) {
    if (m.type === "todo/item/list") return { items: clone(ha.lists[m.entity_id]) };
    if (m.type === "call_service") {
      ha.calls++;
      if (ha.failAfter != null && ha.calls > ha.failAfter) throw new Error("Connection lost");
      const L = ha.lists[m.target.entity_id], d = m.service_data;
      if (m.service === "add_item") { L.push({ uid: `ha-${++uidN}`, summary: d.item, status: "needs_action", description: d.description }); return null; }
      const find = (ref) => { const i = L.findIndex((x) => x.uid === ref || x.summary === ref); if (i < 0) throw new Error("Unable to find item " + ref); return i; };
      if (m.service === "update_item") { const i = find(d.item); L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) }; return null; }
      if (m.service === "remove_item") { for (const r of d.item) L.splice(find(r), 1); return null; }
    }
    throw new Error("unknown " + m.type);
  } };
  ha.view = () => Object.fromEntries(Object.entries(S.ENTITY).map(([n, e]) => [n, ha.lists[e]]));
  return ha;
}
(async () => {
  const runs = Number(process.argv[3] || 150); let checked = 0;
  for (let run = 0; run < runs; run++) {
    globalThis.hist = {}; const files = {}; const st = await new Store(memoryBackend(files)).load(); const ha = fakeHA();
    let clock = 1000, idN = 0;
    const truth = {}; // key list:id -> {content, status} or null (expected state after next sync)
    const hl = (list) => ha.lists[S.ENTITY[list]];
    const sides = {
      phone: {
        get: (list) => st.lists[list],
        add: (list, s, d) => st.applyOps([{ op: "add", list, summary: s, description: J(d) }]),
        upd: (list, it, s, d, status) => st.applyOps([{ op: "update", list, uid: it.uid, rename: s, description: J(d), status }]),
        del: (list, it) => st.applyOps([{ op: "remove", list, uid: it.uid }]),
      },
      ha: {
        get: hl,
        add: async (list, s, d) => { hl(list).push({ uid: `h${++uidN}`, summary: s, status: "needs_action", description: J(d) }); },
        upd: async (list, it, s, d, status) => { const L = hl(list), i = L.findIndex((x) => x.uid === it.uid); L[i] = { ...L[i], summary: s, description: J(d), status: status || L[i].status }; },
        del: async (list, it) => { const L = hl(list); L.splice(L.findIndex((x) => x.uid === it.uid), 1); },
      },
    };
    const rounds = 1 + Math.floor(rnd() * 5);
    for (let round = 0; round < rounds; round++) {
      // per-record actions this round
      const acts = {}; // key -> {phone: act, ha: act}
      const act = (side, key, a) => { (acts[key] = acts[key] || {})[side] = a; };
      const n = Math.floor(rnd() * 12);
      for (let k = 0; k < n; k++) {
        const side = pick(["phone", "ha"]), list = pick(LISTS), X = sides[side];
        const items = X.get(list);
        const r = rnd();
        const tie = rnd() < 0.1; const t = tie ? clock : ++clock;
        if (r < 0.3 || !items.length) {
          const id = `r${++idN}`; const d = { id, n: 0, updated: t, v: 1 };
          await X.add(list, `S ${id}`, d); act(side, `${list}:${id}`, { k: "edit", t, s: `S ${id}`, d, status: "needs_action" });
        } else {
          const it = pick(items), d0 = JSON.parse(it.description), key = `${list}:${d0.id}`;
          const prev = acts[key] && acts[key][side];
          if (prev && prev.k !== "edit") continue;
          if (r < 0.65) {
            // (a tank's changed settings are stamped in `fat`, as fishlogic does: the sync joins tanks by these stamps)
            const d = { ...d0, n: d0.n + 1, updated: t, [side]: t, ...(list === "tanks" ? { fat: { ...(d0.fat || {}), n: t, [side]: t } } : {}) }; const s = `S ${d0.id} ${side}${t}`; const status = rnd() < 0.2 ? "completed" : it.status;
            await X.upd(list, it, s, d, status); act(side, key, { k: "edit", t, s, d, status });
          } else if (r < 0.75) { // status only (no updated bump)
            const status = it.status === "completed" ? "needs_action" : "completed";
            await X.upd(list, it, it.summary, d0, status); act(side, key, { k: "edit", t: d0.updated, s: it.summary, d: d0, status });
          } else if (r < 0.9) { // delete with marker
            await X.del(list, it);
            const md = { id: d0.id, list, deleted: t, summary: it.summary, v: 1 };
            if (side === "phone") await st.applyOps([{ op: "add", list: "deleted", summary: `del ${d0.id}`, description: J(md) }]);
            else ha.lists[S.ENTITY.deleted].push({ uid: `h${++uidN}`, summary: `del ${d0.id}`, status: "needs_action", description: J(md) });
            act(side, key, { k: "mark", t, wasNew: prev && truth[key] === undefined });
          } else if (side === "ha") { await X.del(list, it); act(side, key, { k: "gone", wasNew: prev && truth[key] === undefined }); }
        }
      }
      // oracle
      for (const [key, a] of Object.entries(acts)) {
        const cur = truth[key]; const same = (e) => e && e.k === "edit" && cur && J([e.s, e.status, e.d]) === J([cur.s, cur.status, cur.d]);
        if (same(a.phone)) delete a.phone; if (same(a.ha)) delete a.ha;
        const p = a.phone, h = a.ha; if (!p && !h) continue;
        const val = (e) => ({ s: e.s, d: e.d, status: e.status });
        const one = (x, other) => { // x acted; `other` didn't
          if (x.k === "edit") return val(x);
          return null; // deleted either way (untouched other side follows)
        };
        let out;
        if (p && !h) out = one(p); else if (h && !p) out = one(h);
        else {
          if (p.k === "edit" && h.k === "edit") {
            out = J([p.s, p.status, p.d]) === J([h.s, h.status, h.d]) ? val(p) : (p.s === h.s && J(p.d) === J(h.d)) ? { ...val(p), status: "completed" } : (p.t > h.t ? val(p) : val(h));
            // a tank changed on both sides: each setting from the side whose stamp (`fat`) changed it since the last sync, the
            // newer stamp when both did (a change back to the old value is still a change); stamps joined (sync.js mergeTankFields)
            if (key.startsWith("tanks:") && cur && !(J([p.s, p.status, p.d]) === J([h.s, h.status, h.d]) || (p.s === h.s && J(p.d) === J(h.d)))) {
              const lose = out.d === p.d && out.s === p.s ? h : p, d = { ...out.d };
              const wf = out.d.fat || {}, lf = lose.d.fat || {}, bf = cur.d.fat || {};
              for (const k of new Set([...Object.keys(out.d), ...Object.keys(lose.d)])) {
                if (["updated", "id", "v", "fat"].includes(k)) continue;
                const wc = wf[k] !== bf[k], lc = lf[k] !== bf[k];
                if (lc && (!wc || (lf[k] !== undefined && (wf[k] === undefined || lf[k] > wf[k])))) { if (lose.d[k] === undefined) delete d[k]; else d[k] = lose.d[k]; }
              }
              const fk = [...new Set([...Object.keys(wf), ...Object.keys(lf)])];
              if (fk.length) d.fat = Object.fromEntries(fk.map((k) => [k, Math.max(wf[k] || 0, lf[k] || 0)]));
              out = { ...out, d };
            }
            // a log entry or supply changed on both sides: the newer record, with each field (and the name)
            // only the other side changed since the last sync taken from it (sync.js mergeRecFields)
            else if (!key.startsWith("tanks:") && cur && !(J([p.s, p.status, p.d]) === J([h.s, h.status, h.d]) || (p.s === h.s && J(p.d) === J(h.d)))) {
              const lose = out.d === p.d && out.s === p.s ? h : p, d = { ...out.d };
              for (const k of new Set([...Object.keys(out.d), ...Object.keys(lose.d)])) {
                if (["updated", "id", "v"].includes(k)) continue;
                if (J(out.d[k]) === J(cur.d[k]) && J(lose.d[k]) !== J(cur.d[k])) { if (lose.d[k] === undefined) delete d[k]; else d[k] = lose.d[k]; }
              }
              const s2 = out.s === cur.s && lose.s !== cur.s ? lose.s : out.s;
              out = { s: s2, d, status: out.status };
            }
          }
          else if (p.k === "edit") out = h.k === "gone" ? val(p) : (p.t > h.t ? val(p) : null);
          else if (h.k === "edit") out = p.k === "gone" ? val(h) : (h.t > p.t ? val(h) : null);
          else out = null;
        }
        // record never existed on the other side and was deleted before syncing: just gone
        truth[key] = out; (globalThis.hist = globalThis.hist || {})[key] = (globalThis.hist[key] || []).concat([{ round, p, h, fail: null }]);
      }
      // also older markers can kill: handled since markers only made at delete time with t > record.updated... (edits after use newer t)
      const fail = rnd() < 0.35;
      if (fail) {
        ha.calls = 0; ha.failAfter = Math.floor(rnd() * 6);
        try { await S.runSync({ conn: ha.conn, store: st, review: false, now: clock }); } catch (e) { /* expected sometimes */ }
        ha.failAfter = null;
        if (rnd() < 0.5) { // app restarted after the failure
          const st2 = await new Store(memoryBackend(files)).load(); st.lists = st2.lists;
        }
      }
      const r1 = await S.runSync({ conn: ha.conn, store: st, review: false, now: clock });
      if (process.env.TR && run === +process.env.TR) console.log("round", round, "fail", fail, "r1 status", r1.status, "haOps", J(r1.plan.haOps).slice(0, 700), "phoneOps", J(r1.plan.phoneOps).slice(0, 500));
      const bad = (msg) => { const k = (msg.match(/(tanks|log|supplies):r\d+/) || [])[0]; if (k) console.log(J(globalThis.hist[k]), "failedSync:", fail); console.log(`seed ${process.argv[2]} run ${run} round ${round}: ${msg}`); process.exitCode = 1; };
      if (r1.left.length) bad("left " + r1.left);
      const r2 = await S.runSync({ conn: ha.conn, store: st, review: false, now: clock });
      if (r2.plan.haOps.length || r2.plan.phoneOps.length) bad("second sync not a no-op: " + J(r2.plan.haOps.concat(r2.plan.phoneOps)).slice(0, 300));
      // compare with oracle, both sides
      for (const [sideName, get] of [["phone", (l) => st.lists[l]], ["ha", hl]]) {
        const seen = {};
        for (const list of LISTS) for (const it of get(list)) {
          const d = JSON.parse(it.description), key = `${list}:${d.id}`;
          if (seen[key]) bad(`${sideName} duplicate ${key}`); seen[key] = 1;
          const exp = truth[key];
          if (!exp) bad(`${sideName} has ${key} but expected deleted`);
          else if (J([exp.s, exp.status, exp.d]) !== J([it.summary, it.status, d])) bad(`${sideName} ${key} differs: got ${J([it.summary, it.status, d])} want ${J([exp.s, exp.status, exp.d])}`);
        }
        for (const [key, exp] of Object.entries(truth)) if (exp && !seen[key]) bad(`${sideName} lost ${key}`);
      }
      checked++;
      if (process.exitCode) return;
    }
  }
  console.log(`test42 ok (${checked} random sync rounds)`);
})();
