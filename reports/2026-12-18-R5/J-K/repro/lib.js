// Shared helpers for the J (upgrade) repros. Code is found through REPO_NEW / REPO_OLD.
process.env.TZ = process.env.TZ || "America/Phoenix";
const fs = require("fs"), path = require("path");
const NEW = process.env.REPO_NEW || "/root/w/c2-J", OLD = process.env.REPO_OLD || "/root/w/c2-J-main";
const OUT = path.join(__dirname, "out");
const J = JSON.stringify, P = JSON.parse;
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const req = (repo, f) => require(path.join(repo, f));
const read = (repo, f) => fs.readFileSync(path.join(repo, f), "utf8");
const EIDS = { "todo.fish_tanks": "tanks", "todo.fish_log": "log", "todo.fish_supplies": "supplies", "todo.fish_deleted": "deleted", "todo.fish_notes": "notes" };
const EID_OF = { tanks: "todo.fish_tanks", log: "todo.fish_log", supplies: "todo.fish_supplies", deleted: "todo.fish_deleted", notes: "todo.fish_notes" };
const clone = (x) => P(J(x));

// apply fishlogic ops to plain lists (same as Store.applyOps, without the file writes)
let uidN = 0;
function applyOps(lists, ops, pre = "u") {
  for (const op of ops) {
    const arr = lists[op.list];
    if (op.op === "add") arr.push({ uid: `${pre}${++uidN}`, summary: op.summary, status: op.status === "completed" ? "completed" : "needs_action", description: op.description == null ? "" : String(op.description) });
    else { const i = arr.findIndex((x) => x.uid === op.uid); if (i < 0) throw new Error("no item " + op.uid); if (op.op === "remove") arr.splice(i, 1); else { const it = { ...arr[i] }; if (op.rename != null) it.summary = String(op.rename); if (op.description != null) it.description = String(op.description); if (op.status) it.status = op.status; arr[i] = it; } }
  }
}

// every livestock number: "Tank / Row" -> count (as stored), archived/planned noted
function numbers(lists) {
  const o = {};
  for (const it of lists.tanks || []) {
    const t = P(it.description);
    for (const r of t.livestock || []) { const k = `${it.summary} / ${r.name}`; o[k in o ? k + " (2)" : k] = r.count === undefined ? "(none)" : r.count; }
  }
  return o;
}
function diffNumbers(a, b) {
  const out = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (J(a[k]) !== J(b[k])) out.push(`${k}: ${k in a ? J(a[k]) : "(no row)"} -> ${k in b ? J(b[k]) : "(no row)"}`);
  return out;
}

// A fake Home Assistant holding the four fish lists (+ notes). Serves the app's websocket sync (conn.call) and the
// dashboard card's hass (subscribe, get_items, todo services). Every write is recorded.
function fakeHA(lists) {
  let n = 0;
  const h = { lists: { tanks: [], log: [], supplies: [], deleted: [], notes: [], ...clone(lists) }, writes: [], subs: [], scripts: [] };
  const push = () => { for (const { eid, cb } of h.subs) cb({ items: (h.lists[EIDS[eid]] || []).map((x) => ({ ...x })) }); };
  const write = (service, d, from) => {
    h.writes.push({ from, service, entity: d.entity_id, item: d.item, rename: d.rename, desc: d.description, status: d.status });
    const L = h.lists[EIDS[d.entity_id]];
    if (service === "add_item") L.push({ uid: `ha${++n}`, summary: d.item, status: "needs_action", description: d.description || "" });
    else if (service === "remove_item" && Array.isArray(d.item)) { for (const u of d.item) { const i = L.findIndex((x) => x.uid === u); if (i < 0) throw new Error("Unable to find to-do list item"); L.splice(i, 1); } }
    else {
      const i = L.findIndex((x) => x.uid === d.item); if (i < 0) throw new Error("Unable to find to-do list item");
      if (service === "remove_item") L.splice(i, 1);
      else { const it = { ...L[i] }; if (d.rename != null) it.summary = d.rename; if (d.description != null) it.description = d.description; if (d.status) it.status = d.status; L[i] = it; }
    }
    h.lists[EIDS[d.entity_id]] = L.slice(); push();
  };
  h.conn = {
    ha_version: "2026.12.1",
    async call(m) {
      if (m.type === "auth/current_user") return { name: "Stephen" };
      if (m.type === "todo/item/list") return { items: clone(h.lists[EIDS[m.entity_id]] || []) };
      if (m.type === "call_service" && m.domain === "todo") { write(m.service, { ...m.service_data, entity_id: m.target.entity_id }, "app-sync"); return null; }
      throw new Error("unknown " + m.type);
    },
  };
  h.hass = {
    services: { script: { fish_log: {}, fish_log_remove: {}, fish_tank_update: {}, fish_assistant: {}, page_settings_update: {} }, todo: { add_item: {}, update_item: {}, remove_item: {} } }, states: {}, user: { name: "Stephen" }, language: "en", locale: { language: "en" }, themes: {}, config: {},
    connection: {
      subscribeMessage(cb, msg) { h.subs.push({ eid: msg.entity_id, cb }); Promise.resolve().then(() => cb({ items: (h.lists[EIDS[msg.entity_id]] || []).map((x) => ({ ...x })) })); return Promise.resolve(() => {}); },
      async sendMessagePromise(m) {
        if (m.domain === "script") { h.scripts.push(m.service); return { response: { ok: false, error: "script called" } }; }
        if (m.domain === "todo" && m.service === "get_items") { const eid = m.target.entity_id; return { response: { [eid]: { items: (h.lists[EIDS[eid]] || []).map((x) => ({ ...x })) } } }; }
        throw new Error(`unexpected ${m.domain}.${m.service}`);
      },
    },
    async callService(domain, service, d) { if (domain !== "todo") throw new Error("unexpected " + domain); write(service, d, "dashboard"); },
  };
  return h;
}

// a dashboard Fish Room card (repo = NEW or OLD) on a fake HA
async function dashboard(repo, h, { pre = [] } = {}) {
  const { JSDOM } = require(path.join(NEW, "node_modules/jsdom"));
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const toasts = []; w.document.addEventListener("hass-notification", (e) => toasts.push(e.detail && e.detail.message));
  for (const f of ["cards/shared.js", "app/www/fishlogic.js", "cards/animal-room-cards.js"]) w.eval(read(repo, f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const c = w.document.createElement("fish-room-card"); c.setConfig({ type: "custom:fish-room-card", ask: false });
  w.document.body.appendChild(c); c.hass = h.hass; await tick(150);
  return { w, c, R: c.shadowRoot, toasts, last: () => toasts[toasts.length - 1] || "" };
}

// the card's own view of each tank's numbers (what the page shows)
function cardNumbers(c) {
  const o = {};
  for (const t of c._model().tanks) for (const r of t.livestock || []) { const k = `${t.name} / ${r.name}`; o[k in o ? k + " (2)" : k] = r.count; }
  return o;
}

module.exports = { NEW, OLD, OUT, J, P, tick, req, read, clone, applyOps, numbers, diffNumbers, fakeHA, dashboard, cardNumbers, EIDS, EID_OF };
