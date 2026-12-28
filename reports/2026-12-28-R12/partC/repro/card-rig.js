// D9 part C: a copy of test/reptile-rig.js that reads the card from REPO=<checkout>.
// Shared rig for the Reptile tests (test200+): a jsdom page with the reptile card on a small stateful stand-in for
// Home Assistant. todo lists hold items; subscriptions are pushed on every change; script.reptile_log and
// script.reptile_update are JavaScript copies of the live scripts (read 2026-12-23), enough for the card's calls.
// The clock is pinned (Dec 21 2026, 12:00 Phoenix) and moves only with rig.advance(ms).
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r12wC");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const J = JSON.stringify;
const PHX = 7 * 3600000;

exports.make = (seed = {}, opts = {}) => {
  const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "http://localhost/reptiles" });
  const w = dom.window;
  let NOW = opts.now || Date.parse("2026-12-21T19:00:00Z");
  w.Date.now = () => NOW;
  // tap guards use the monotonic clock (a phone clock set back never holds a tap): it moves with advance() too
  let MONO = 0; const perf0 = w.performance.now.bind(w.performance); w.performance.now = () => perf0() + MONO;
  const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
  w.eval(read("cards/shared.js"));
  w.eval(read("app/www/reptilelogic.js"));
  w.eval(read("cards/reptile-room-card.js"));
  const data = { "todo.reptiles": [], "todo.reptile_log": [], "todo.reptile_freezer": [], "todo.reptile_briefing": [], ...seed };
  Object.keys(data).forEach((k) => { data[k] = data[k].map((x) => ({ status: "needs_action", ...x, description: typeof x.description === "string" ? x.description : J(x.description || {}) })); });
  const subs = {}, calls = [], toasts = [];
  let uidN = 1000;
  const push = (eid) => { (subs[eid] || []).forEach((cb) => cb({ items: data[eid].map((x) => ({ ...x })) })); };
  const today = () => new Date(NOW - PHX).toISOString().slice(0, 10);
  const rig = { w, data, calls, toasts, J, fail: {}, script: {} };
  const P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };
  const findAnimal = (nm) => {
    const n = String(nm || "").toLowerCase().trim(); if (!n) return [];
    const ex = data["todo.reptiles"].filter((i) => i.summary.toLowerCase() === n);
    return ex.length ? ex : data["todo.reptiles"].filter((i) => i.summary.toLowerCase().startsWith(n));
  };
  const LABELS = { blue: "In Blue", clean: "Cleaned", feed: "Fed", handle: "Handled", note: "Note", reading: "Temp / RH", refuse: "Refused", shed: "Shed", vet: "Vet", waste: "Waste", weight: "Weighed", expense: "Expense", sale: "Sale", med: "Medication", dose: "Dose Given", move: "Moved", pair: "Paired", clutch: "Clutch Laid", care: "Care", gear: "Gear" };
  const scripts = {
    reptile_log: (x) => {
      NOW += 1; // (each entry its own millisecond, as in Home Assistant)
      const ts = NOW, d = x.date || today(), ev = String(x.type || "note").toLowerCase().trim();
      const sortKey = Date.parse(d + "T00:00:00-07:00") + ((ts - 25200000) % 86400000);
      if (ev === "freezer") {
        const f = data["todo.reptile_freezer"].map((i) => P(i.description)).find((f) => f.id === String(x.item || "").toLowerCase());
        if (!f) return { ok: false, error: `Unknown freezer item: ${x.item || ""}` };
        const kind = x.kind || "buy", m = findAnimal(x.animal);
        const e = { id: "ha-" + ts, type: "freezer", item: f.id, kind, qty: +x.qty || 0, date: d, animalId: m.length === 1 && kind === "pull" ? P(m[0].description).id : null, sortKey, ts, note: x.note || null };
        if (x.price != null && x.price !== "") e.price = +x.price;
        e.updated = ts; e.v = 1;
        if (x.extra && typeof x.extra === "object") Object.entries(x.extra).forEach(([k, v]) => { if (!["id", "type", "date", "sortKey", "ts", "animalId", "source"].includes(k)) e[k] = v; });
        const summary = `${d} · Freezer · ${kind === "count" ? "Recount" : kind === "pull" ? "Pulled" : "Bought"} ${e.qty} · ${f.name}${e.price != null ? ` · $${e.price}` : ""}`;
        data["todo.reptile_log"].push({ uid: "u" + uidN++, summary, status: "needs_action", description: J(e) }); push("todo.reptile_log");
        return { ok: true, summary, id: e.id };
      }
      const m = findAnimal(x.animal);
      if (m.length !== 1 && !(["expense", "sale"].includes(ev) && !x.animal)) return { ok: false, error: m.length ? `More than one animal matches ${x.animal}` : `No animal named ${x.animal || ""}` };
      const a = m.length === 1 ? P(m[0].description) : { id: null }, aname = m.length === 1 ? m[0].summary : "General";
      const e = { id: "ha-" + ts, animalId: a.id, type: ev, date: d, sortKey, ts, source: x.source || "ha" };
      if (x.prey) e.prey = x.prey;
      if (x.grams != null && x.grams !== "") { if (ev === "weight") e.grams = +x.grams; else e.preyG = +x.grams; }
      if (x.quality) e.quality = x.quality;
      if (x.live) e.live = true; if (x.from_shop) e.fromShop = true;
      const fz = x.freezer_item || a.freezerItem;
      if (["feed", "refuse"].includes(ev) && !x.live && !x.from_shop && fz) e.freezerItem = fz;
      if (x.price != null && x.price !== "") e.price = +x.price;
      if (x.what) e.what = x.what;
      if (["expense", "sale"].includes(ev)) e.cat = x.cat || "Other";
      if (x.buyer) e.buyer = x.buyer;
      if (x.count != null && x.count !== "") e.count = Math.trunc(+x.count);
      if (x.note) e.note = x.note;
      e.updated = ts; e.v = 1;
      if (x.extra && typeof x.extra === "object") Object.entries(x.extra).forEach(([k, v]) => { if (!["id", "type", "date", "sortKey", "ts", "animalId", "source"].includes(k)) e[k] = v; });
      const summary = [d, aname, LABELS[ev] || ev.replace(/\b[a-z]/g, (c) => c.toUpperCase()), x.prey, x.grams != null && x.grams !== "" ? `${x.grams} g` : "", x.quality, x.count != null && x.count !== "" ? String(x.count) : "", x.what, x.price != null && x.price !== "" ? `$${+x.price}` : "", x.buyer ? `→ ${x.buyer}` : ""].filter(Boolean).join(" · ");
      data["todo.reptile_log"].push({ uid: "u" + uidN++, summary, status: "needs_action", description: J(e) }); push("todo.reptile_log");
      return { ok: true, summary, id: e.id };
    },
    reptile_update: (x) => {
      const nm = String(x.animal || "").trim(), ch = x.changes && typeof x.changes === "object" ? x.changes : {};
      const fzIds = data["todo.reptile_freezer"].map((i) => P(i.description).id);
      if (ch.freezerItem != null && ch.freezerItem !== "" && !fzIds.includes(ch.freezerItem)) return { ok: false, error: `Unknown freezer item ${ch.freezerItem}. Known: ${fzIds.join(", ")}` };
      if (x.add) {
        if (!nm || data["todo.reptiles"].some((i) => i.summary === nm)) return { ok: false, error: nm ? `${nm} already exists` : "Give the animal a name" };
        const base = nm.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || `animal_${Math.floor(NOW / 1000)}`;
        const ids = data["todo.reptiles"].map((i) => P(i.description).id);
        const rec = { archived: false, acquired: today(), ...ch, id: ids.includes(base) ? `${base}_${Math.floor(NOW / 1000)}` : base, name: nm, updated: NOW, v: 1 };
        data["todo.reptiles"].push({ uid: "u" + uidN++, summary: nm, status: "needs_action", description: J(rec) }); push("todo.reptiles");
        return { ok: true, summary: `Added ${nm}` };
      }
      const m = findAnimal(nm); if (m.length !== 1) return { ok: false, error: m.length ? `More than one animal matches ${nm}` : `No animal named ${nm}` };
      const old = P(m[0].description), newname = String(ch.name || m[0].summary).trim();
      const merged = { ...old, ...ch, id: old.id, name: newname, updated: NOW, v: 1 };
      if (ch.tgt && old.tgt) merged.tgt = { ...old.tgt, ...ch.tgt };
      m[0].description = J(merged); m[0].summary = newname; push("todo.reptiles");
      return { ok: true, summary: `Updated ${newname}: ${Object.keys(ch).join(", ")}` };
    },
  };
  const hass = {
    states: {}, services: { script: { reptile_log: {}, reptile_update: {}, reptile_assistant: {}, page_settings_update: {} } },
    user: { name: "Test" },
    connection: {
      subscribeMessage: (cb, msg) => { (subs[msg.entity_id] = subs[msg.entity_id] || []).push(cb); setTimeout(() => cb({ items: (data[msg.entity_id] || []).map((x) => ({ ...x })) }), 0); return Promise.resolve(() => {}); },
      sendMessagePromise: async (m) => {
        calls.push({ service: m.service, data: m.service_data });
        if (rig.fail[m.service]) { const f = rig.fail[m.service]; if (typeof f === "number") rig.fail[m.service]--; return { response: { ok: false, error: "Test Failure" } }; }
        if (rig.script[m.service]) return { response: await rig.script[m.service](m.service_data) };
        const fn = scripts[m.service];
        return { response: fn ? fn(m.service_data || {}) : { ok: false, error: "No script" } };
      },
    },
    callService: async (d, s, x) => {
      calls.push({ service: `${d}.${s}`, data: x });
      if (rig.fail[`${d}.${s}`]) throw new Error("Test Failure");
      if (d !== "todo") return;
      const L = data[x.entity_id] = data[x.entity_id] || [];
      if (s === "update_item") { const it = L.find((i) => i.uid === x.item || i.summary === x.item); if (!it) throw new Error("Item not found"); if (x.rename != null) it.summary = x.rename; if (x.description != null) it.description = x.description; if (x.status) it.status = x.status; }
      else if (s === "remove_item") { const i = L.findIndex((i) => i.uid === x.item || i.summary === x.item); if (i < 0) throw new Error("Item not found"); L.splice(i, 1); }
      else if (s === "add_item") L.push({ uid: "u" + uidN++, summary: x.item, status: "needs_action", description: x.description || "" });
      push(x.entity_id);
    },
  };
  rig.hass = hass;
  const card = w.document.createElement("reptile-room-card");
  card.setConfig(opts.config || {});
  w.document.body.appendChild(card);
  card.hass = hass;
  w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail));
  rig.card = card;
  rig.r = () => card.shadowRoot;
  rig.$ = (id) => card.shadowRoot.getElementById(id);
  rig.q = (sel) => card.shadowRoot.querySelector(sel);
  rig.qa = (sel) => [...card.shadowRoot.querySelectorAll(sel)];
  rig.text = (el) => (el || card.shadowRoot.querySelector("ha-card")).textContent.replace(/\s+/g, " ");
  rig.modal = () => { const m = card.shadowRoot.querySelector(".modal"); return m ? m.textContent.replace(/\s+/g, " ") : ""; };
  rig.tick = (ms = 15) => new Promise((res) => setTimeout(res, ms));
  rig.advance = (ms) => { NOW += ms; MONO += ms; };
  rig.now = () => NOW;
  rig.today = today;
  rig.last = () => (toasts.length ? toasts[toasts.length - 1].message : "");
  rig.lastT = () => toasts[toasts.length - 1] || {};
  rig.set = (id, v) => { const el = rig.$(id); if (!el) throw new Error("no #" + id); if (el.type === "checkbox") el.checked = !!v; else el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  rig.click = async (sel, ms) => { const el = sel.startsWith("#") || sel.startsWith("[") || sel.startsWith(".") ? card.shadowRoot.querySelector(sel) : rig.$(sel); if (!el) throw new Error("nothing to click: " + sel); el.click(); await rig.tick(ms); };
  rig.logs = () => data["todo.reptile_log"].map((i) => ({ ...P(i.description), _summary: i.summary, _uid: i.uid }));
  rig.animal = (name) => { const it = data["todo.reptiles"].find((i) => i.summary === name); return it ? { ...P(it.description), _uid: it.uid } : null; };
  rig.scriptCalls = (name) => calls.filter((c) => c.service === name);
  rig.ready = () => rig.tick(30);
  return rig;
};

// a small room: one snake on a freezer item, one frog with no feed tracking, a gecko
exports.SEED = () => ({
  "todo.reptiles": [
    { uid: "a1", summary: "Snakey", description: { id: "gtp", species: "Green Tree Python (Morelia viridis)", feedDays: 14, freezerItem: "weanedrat", prey: "Weaned rat (30-37 g), F/T", preyPct: [10, 15], sex: "Female" } },
    { uid: "a2", summary: "Kyle", description: { id: "cham", species: "Veiled Chameleon", noFeedTracking: true } },
    { uid: "a3", summary: "Gus", description: { id: "gus", species: "Leopard Gecko", feedDays: 7 } },
  ],
  "todo.reptile_log": [
    { uid: "l1", summary: "2026-12-12 · Snakey · Fed · Weaned rat", description: { id: "e1", animalId: "gtp", type: "feed", date: "2026-12-12", sortKey: Date.parse("2026-12-12T08:00:00-07:00"), ts: Date.parse("2026-12-12T08:00:00-07:00"), freezerItem: "weanedrat", prey: "Weaned rat" } },
    { uid: "l2", summary: "2026-12-05 · Snakey · Weighed · 400 g", description: { id: "e2", animalId: "gtp", type: "weight", date: "2026-12-05", sortKey: Date.parse("2026-12-05T08:00:00-07:00"), grams: 400 } },
    { uid: "l3", summary: "2026-12-01 · Freezer · Bought 20 · Weaned rat · $40", description: { id: "e3", type: "freezer", item: "weanedrat", kind: "buy", qty: 20, price: 40, date: "2026-12-01", sortKey: Date.parse("2026-12-01T08:00:00-07:00") } },
    { uid: "l4", summary: "2026-12-14 · Gus · Fed · Crickets", description: { id: "e4", animalId: "gus", type: "feed", date: "2026-12-14", sortKey: Date.parse("2026-12-14T08:00:00-07:00"), live: true, prey: "Crickets" } },
  ],
  "todo.reptile_freezer": [
    { uid: "f1", summary: "Weaned rat", description: { id: "weanedrat", name: "Weaned rat", low: 2, source: "order", vendor: "RodentPro", nextItem: "smallrat" } },
    { uid: "f2", summary: "Small rat", description: { id: "smallrat", name: "Small rat", low: 2, source: "order", vendor: "RodentPro" } },
  ],
});
