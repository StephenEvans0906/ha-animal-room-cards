// Z3 sync chaos harness: two or three devices (phone, second phone, dashboard card) against one fake Home Assistant.
// Real code from REPO: app/www/sync.js (runSync), store.js (Store + journal), fishlogic.js (all fish scripts and
// fish_recount), localhass.js (the phone's stand-in for hass), and the dashboard card's own save path
// (FishRoomCard._fishRun / _fishRead, cut out of cards/animal-room-cards.js at run time, not copied).
// The phone's sync flow (app.js haSync: rowsNow, recount-owed before the write, runSync, recountAfterSync, follow-up
// sync, review/OK with shownSig, automatic syncs held while a plan waits) is mirrored here line by line (cited).
// Built on the A checker (reports/2026-12-18-A/duet-A.js: fake HA, killable backend, ledger) and h/p9lib (fork/sync).
const fs = require("fs");
const path = require("path");
const REPO = process.env.REPO || "/root/w/zr2wB";
const S = require(path.join(REPO, "app/www/sync.js"));
const FS = require(path.join(REPO, "app/www/store.js"));
const FL = require(path.join(REPO, "app/www/fishlogic.js"));
const LH = require(path.join(REPO, "app/www/localhass.js"));
const J = JSON.stringify, P = (s) => { try { return JSON.parse(s); } catch (e) { return null; } };
const clone = (x) => JSON.parse(J(x));
const LISTS = ["tanks", "log", "supplies"];
const ALL = ["tanks", "log", "supplies", "deleted"];
const EID = S.ENTITY; // name -> entity id
const NAME_OF = Object.fromEntries(Object.entries(EID).map(([k, v]) => [v, k]));

// ---------- virtual clock: real time, plus the skew of the device that is running ----------
const REAL = { t: Date.UTC(2026, 11, 1, 17) };
let SKEW = 0;
const RealDate = Date;
class FakeDate extends RealDate { constructor(...a) { if (!a.length) super(REAL.t + SKEW); else super(...a); } static now() { return REAL.t + SKEW; } }
global.Date = FakeDate;
async function as(dev, fn) { const prev = SKEW; SKEW = dev.skew; try { return await fn(); } finally { SKEW = prev; } }

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- the dashboard card's own save code, cut out of the card source ----------
function cardMethods() {
  const src = fs.readFileSync(path.join(REPO, "cards/animal-room-cards.js"), "utf8");
  const cut = (name, endMark) => { const i = src.indexOf(`  async ${name}(`); const j = src.indexOf(endMark, i); if (i < 0 || j < 0) throw new Error(`can't find ${name} in the card`); return src.slice(i, j).trim().replace(/^async /, "async function "); };
  const read = cut("_fishRead", "  async _fishRun(");
  const run = cut("_fishRun", "  // What's due on each");
  // eslint-disable-next-line no-new-func
  return new Function("window", "F_TANKS", "F_LOG", "F_SUP", "F_DEL", `return { _fishRead: ${read}, _fishRun: ${run} };`)({ FishLogic: FL }, EID.tanks, EID.log, EID.supplies, EID.deleted);
}
const CARD = cardMethods();

// ---------- fake Home Assistant ----------
// Faults are per connection: {at: call number, mode: "before" | "after" | "timeout", eff: "none"|"now"|"late"}.
//   before: the call fails, nothing applied. after: applied, the reply is lost and the socket drops.
//   timeout: the app gives up after 25 s (haauth callTimeoutMs) and closes the socket; HA applied it, didn't, or applies it later.
// A list can be missing (the Local To-do list was deleted): reads fail, service calls to it are ignored (HA only warns
// "Referenced entities ... are missing"), as Home Assistant does for an entity service.
function makeHA() {
  const ha = { lists: {}, missing: new Set(), n: 0, late: [], hook: null, calls: 0, writesBy: {}, opsLog: [] };
  for (const eid of Object.values(EID)) ha.lists[eid] = [];
  ha.view = () => Object.fromEntries(ALL.map((n) => [n, ha.lists[EID[n]]]));
  ha.snap = () => clone(ha.view());
  const uid = () => `h${(++ha.n).toString(36)}-${(ha.n * 2654435761 >>> 0).toString(16)}`;
  function exec(m, who) {
    if (m.type === "auth/current_user") return { name: "Stephen" };
    if (m.type === "todo/item/list") {
      if (ha.missing.has(m.entity_id) || !ha.lists[m.entity_id]) { const e = new Error(`Entity ${m.entity_id} not found`); e.code = "not_found"; throw e; }
      return { items: clone(ha.lists[m.entity_id]) };
    }
    if (m.type === "call_service" && m.domain === "todo") {
      const sd = m.service_data || {}, eid = (m.target && m.target.entity_id) || sd.entity_id;
      if (m.service === "get_items") {
        if (ha.missing.has(eid)) throw new Error(`Entity ${eid} not found`);
        return { response: { [eid]: { items: clone(ha.lists[eid]) } } };
      }
      if (ha.missing.has(eid)) return null; // referenced entity missing: HA logs a warning, does nothing
      const L = ha.lists[eid];
      const find = (ref) => { const i = L.findIndex((x) => x.uid === ref); const j = i >= 0 ? i : L.findIndex((x) => x.summary === ref); if (j < 0) throw new Error(`Unable to find to-do item: ${ref}`); return j; };
      ha.writesBy[who] = (ha.writesBy[who] || 0) + 1;
      if (process.env.DEBUGOPS) console.log("OP", REAL.t, who, m.service, NAME_OF[eid], J(sd.item), String(sd.description || "").slice(0, 160));
      const lname = NAME_OF[eid], logId = (it) => ha.opsLog.push({ who, list: lname, id: idOf(it), op: m.service }); // ZR: + op
      if (m.service === "add_item") logId({ description: sd.description });
      else if (m.service === "update_item") { const i = L.findIndex((x) => x.uid === sd.item || x.summary === sd.item); if (i >= 0) logId(L[i]); }
      else if (m.service === "remove_item") for (const u of (Array.isArray(sd.item) ? sd.item : [sd.item])) { const it = L.find((x) => x.uid === u || x.summary === u); if (it) logId(it); }
      if (m.service === "add_item") { L.push({ uid: uid(), summary: sd.item, status: "needs_action", ...(sd.description != null ? { description: sd.description } : {}) }); return null; }
      if (m.service === "update_item") { const i = find(sd.item); L[i] = { ...L[i], ...(sd.rename != null ? { summary: sd.rename } : {}), ...(sd.description != null ? { description: sd.description } : {}), ...(sd.status ? { status: sd.status } : {}) }; return null; }
      if (m.service === "remove_item") { const refs = Array.isArray(sd.item) ? sd.item : [sd.item]; const idx = refs.map(find); for (const u of refs) { const i = L.findIndex((x) => x.uid === u || x.summary === u); if (i >= 0) L.splice(i, 1); } void idx; return null; }
    }
    throw new Error(`Unknown command ${m.type}`);
  }
  ha.exec = exec;
  ha.connect = (who, fault = null, onCall = null) => {
    const c = { k: 0, closed: false, fault };
    c.call = async (m) => {
      if (c.closed) throw new Error("The connection to Home Assistant closed.");
      c.k++; ha.calls++; REAL.t += 40;
      if (ha.hook) await ha.hook(who, m, c);
      if (onCall) await onCall(m, c);
      if (c.closed) throw new Error("The connection to Home Assistant closed.");
      const f = c.fault && (c.fault.match ? (!c.fault.used && c.fault.match(m) && (c.fault.used = true)) : c.k === c.fault.at) ? c.fault : null; // ZR: match = first call the function picks
      if (f && f.mode === "before") { c.closed = true; throw new Error("Connection lost"); }
      if (f && f.mode === "error") throw new Error("Failed to call service: Home Assistant returned an error");
      if (f && f.mode === "timeout") {
        c.closed = true;
        const writes = m.type === "call_service" && m.service !== "get_items";
        if (writes && f.eff === "now") { try { exec(m, who); } catch (e) { /* HA's own error, never seen */ } }
        else if (writes && f.eff === "late") ha.late.push({ m, who });
        throw new Error("Home Assistant stopped answering.");
      }
      const r = exec(m, who);
      if (f && f.mode === "after") { c.closed = true; throw new Error("Connection lost"); }
      return r;
    };
    c.close = () => { c.closed = true; };
    return c;
  };
  ha.flushLate = () => { const l = ha.late; ha.late = []; for (const { m, who } of l) { try { exec(m, who); } catch (e) { /* lost */ } } return l.length; };
  return ha;
}

// ---------- a phone backend that can be killed on the Nth write (optionally leaving a torn file) ----------
class Killed extends Error {}
function killableBackend(files, R) {
  const b = { kind: "memory", files, budget: Infinity, torn: false, dead: false,
    async read(n) { return Object.prototype.hasOwnProperty.call(files, n) ? files[n] : null; },
    async write(n, t) {
      if (b.dead) throw new Killed("phone already stopped");
      if (b.budget-- <= 0) { if (b.torn && t.length > 2) files[n] = t.slice(0, Math.floor(R() * t.length)); b.dead = true; throw new Killed("phone killed mid-save"); }
      files[n] = t;
    } };
  return b;
}

// ---------- helpers on lists ----------
const idOf = (it) => { const d = P(it && it.description); return d && d.id != null && d.id !== "" ? String(d.id) : null; };
const PROJ_DROP = ["livestock", "gone", "goneAt", "updated", "v", "plants2", "fat"]; // ZR: + fat (build 87's per-setting stamps)
// ZR: a tank's settings one by one (gear per name and field), for the per-setting ledger build 87's three-way join needs
function tankFields(it) {
  const d = P(it.description) || {}, out = { "@name": J(it.summary), "@status": it.status === "completed" ? "c" : "n" };
  for (const [k, v] of Object.entries(d)) {
    if (PROJ_DROP.includes(k) || k === "id") continue;
    if (k === "equipmentList" && Array.isArray(v)) { for (const g of v) if (g && typeof g === "object") for (const [gk, gv] of Object.entries(g)) out[`gear:${g.name}:${gk}`] = J(gv); out["gear:@names"] = J(v.map((g) => g && g.name).filter(Boolean).sort()); }
    else out[k] = J(v);
  }
  return out;
}
function fieldDiff(o, it) { const a = o ? tankFields(o) : {}, b = tankFields(it), ch = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (a[k] !== b[k]) ch[k] = k in b ? b[k] : "∅"; return ch; }
// the part of a record a person sees and edits; for tanks, without what the livestock rules and the recount rewrite
function proj(list, it) {
  const d = P(it.description) || {};
  if (list === "tanks") for (const k of PROJ_DROP) delete d[k];
  else { delete d.updated; delete d.v; }
  return J([it.summary, it.status === "completed" ? "c" : "n", Object.keys(d).sort().map((k) => [k, d[k]])]);
}
function viewOf(lists) {
  const out = {};
  for (const l of LISTS) { out[l] = new Map(); for (const it of lists[l] || []) { const id = idOf(it); if (id && !out[l].has(id)) out[l].set(id, it); } }
  return out;
}
// what one action changed, record by record: [{list, id, kind: "put"|"del", proj}]
function diff(before, after) {
  const a = viewOf(before), b = viewOf(after), out = [];
  for (const l of LISTS) {
    for (const [id, it] of b[l]) { const o = a[l].get(id); if (!o || S.canon(o) !== S.canon(it)) { const pj = proj(l, it); out.push({ list: l, id, kind: "put", proj: pj, projChanged: !o || proj(l, o) !== pj, ...(l === "tanks" ? { fields: fieldDiff(o, it) } : {}) }); } }
    for (const [id] of a[l]) if (!b[l].has(id)) out.push({ list: l, id, kind: "del" });
  }
  return out;
}
function rowsNow(lists) { // app.js rowsNow (lines 528-539)
  const rows = [], gone = {}, goneAt = {};
  for (const it of lists.tanks) {
    try {
      const t = JSON.parse(it.description);
      for (const row of t.livestock || []) if (row && typeof row === "object" && row.base) rows.push({ tank: t.id, row });
      if (Array.isArray(t.gone) && t.gone.length) gone[t.id] = t.gone;
      if (t.goneAt && typeof t.goneAt === "object") goneAt[t.id] = t.goneAt;
    } catch (e) { /* unreadable */ }
  }
  return { rows, gone, goneAt };
}

module.exports = { REPO, S, FS, FL, LH, J, P, clone, LISTS, ALL, EID, NAME_OF, REAL, as, rng, CARD, makeHA, Killed, killableBackend, idOf, proj, viewOf, diff, rowsNow, tankFields, setSkew: (s) => { SKEW = s; }, getSkew: () => SKEW };
