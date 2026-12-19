// Shared harness for the N1 part 1 (Plants) repros. Reads the code under test from REPO (default /root/w/n1w-A).
// boot(store): the real Fish Room card in jsdom on LocalHass + FishLogic over a Store (the phone app's setup).
// Every write is recorded: store.applyOps / saveList calls and hass write calls, so "nothing saved" can be checked.
// fakeHA(store): a Home Assistant websocket stand-in whose four fish lists ARE another Store's lists, so a second card
// booted on that Store is "the dashboard" and the phone syncs with it through the real sync.js (runSync).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const REPO = process.env.REPO || "/root/w/n1w-A";
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const { Store, memoryBackend } = require(path.join(REPO, "app/www/store.js"));
const LocalHass = require(path.join(REPO, "app/www/localhass.js"));
const FishLogic = require(path.join(REPO, "app/www/fishlogic.js"));
const Sync = require(path.join(REPO, "app/www/sync.js"));
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

async function makeStore(lists = {}) {
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  return st;
}

async function boot(lists, opts = {}) {
  const st = lists instanceof Store ? lists : await makeStore(lists);
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  const errs = [];
  w.addEventListener("error", (e) => errs.push(String(e.message || e)));
  w.__xss = []; w.alert = (x) => w.__xss.push(String(x));
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(f.includes("animal") ? read(f).replace("window.ARC.searchModel = searchModel;", "window.ARC.searchModel = searchModel; window.__T = { parsePlantNote, mergePlants, plNoteDate, plKey, plPick };") : read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const local = LocalHass.createLocalHass(st, FishLogic);
  // record writes
  const writes = [];
  const ao = st.applyOps.bind(st); st.applyOps = async (ops) => { writes.push({ kind: "applyOps", ops: (ops || []).map((o) => `${o.op}:${o.list}`) }); return ao(ops); };
  const sl = st.saveList.bind(st); st.saveList = async (...a) => { writes.push({ kind: "saveList", list: a[0] }); return sl(...a); };
  const hass = local.hass;
  const cs = hass.callService.bind(hass); hass.callService = async (...a) => { writes.push({ kind: "callService", a: a.slice(0, 2) }); return cs(...a); };
  const smp = hass.connection.sendMessagePromise.bind(hass.connection);
  hass.connection.sendMessagePromise = async (m) => { if (m && m.type === "call_service") writes.push({ kind: "script", s: m.service, data: m.service_data }); return smp(m); };
  const h = { w, st, local, toasts: [], writes, errs };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false, ...(opts.config || {}) });
  w.document.body.appendChild(card); card.hass = hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id), q: (sel) => R.querySelector(sel), qa: (sel) => [...R.querySelectorAll(sel)],
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    tankRaw: (n) => { const x = st.lists.tanks.find((x) => x.summary === n || P(x.description).id === n); return x ? P(x.description) : null; },
    set: (id, v, ev = "input") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    open: async (name) => { const b = [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)); assert.ok(b, `tank ${name} on the page`); b.click(); await tick(); },
    click: async (el, ms) => { assert.ok(el, "button is there"); el.click(); await tick(ms); },
    closeModal: async () => { const x = R.getElementById("close"); if (x) { x.click(); await tick(); } },
    save: async () => { h.$("edsave").click(); await tick(120); },
    // Edit Tank's plant editor helpers
    plOpen: async (name) => { const b = h.qa("[data-plopen]").find((b) => b.querySelector(".pln") && b.querySelector(".pln").textContent === name); assert.ok(b, `plant row ${name}`); b.click(); await tick(); },
    plAdd: async (name, cells = [], tags = [], note) => {
      await h.click(h.$("pl_add")); h.set("pl_name", name);
      for (const c of cells) await h.click(h.q(`[data-plcell="${c}"]`));
      for (const t of tags) await h.click(h.q(`[data-pltag="${t}"]`));
      if (note != null) h.set("pl_note", note);
      await h.click(h.$("pl_done"));
    },
    plants: (n) => (h.tankRaw(n) || {}).plants2,
  });
  return h;
}

// a Home Assistant conn whose lists are `ds` (a Store): the dashboard card booted on ds sees what HA holds
function fakeHA(ds) {
  const E = Sync.ENTITY, byEid = Object.fromEntries(Object.entries(E).map(([n, eid]) => [eid, n]));
  const clone = (x) => P(J(x));
  let n = 0;
  return {
    ha_version: "2026.12.1",
    async call(m) {
      if (m.type === "auth/current_user") return { name: "Tester" };
      if (m.type === "todo/item/list") { const L = ds.lists[byEid[m.entity_id]]; if (!L) throw new Error("Entity not found"); return { items: clone(L) }; }
      if (m.type === "call_service" && m.domain === "todo") {
        const name = byEid[m.target.entity_id], L = ds.lists[name].map((x) => ({ ...x })), d = m.service_data;
        const find = (ref) => { const i = L.findIndex((x) => x.uid === ref || x.summary === ref); if (i < 0) throw new Error("Unable to find to-do list item"); return i; };
        if (m.service === "add_item") L.push({ uid: `ha-${Date.now().toString(36)}-${++n}`, summary: d.item, status: "needs_action", description: d.description });
        else if (m.service === "update_item") { const i = find(d.item); L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) }; }
        else if (m.service === "remove_item") for (const r of d.item) L.splice(find(r), 1);
        else throw new Error(`Unknown service ${m.service}`);
        ds.lists[name] = L; await ds.saveList(name);
        return null;
      }
      throw new Error(`Unknown command ${m.type}`);
    },
    close() {},
  };
}
// sync the phone store with the HA store through the real runSync (an OK is given when it asks), then the app's recount
async function sync(phone, haStore, phoneHass) {
  const conn = fakeHA(haStore);
  let r = await Sync.runSync({ conn, store: phone, review: true });
  if (r.status === "review") r = await Sync.runSync({ conn, store: phone, review: false, approved: r.sig });
  if (phoneHass) { try { await phoneHass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_recount", service_data: { rows: [], gone: {}, goneAt: {} }, return_response: true }); } catch (e) {} }
  return r;
}
module.exports = { REPO, assert, J, P, tick, rec, makeStore, boot, fakeHA, sync, Sync, FishLogic, Store, read };
