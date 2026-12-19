// Harness for N1 part 3 repros: boots the real fish card in jsdom, either as the phone app (Store + LocalHass +
// FishLogic, device dates) or as the dashboard (fake Home Assistant, fishlogic bundled in the page, Phoenix dates).
// A fake clock (setNow) moves "now" for both the page and node.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const REPO = process.env.REPO || "/root/w/n1w-C";
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d, uid) => ({ uid: uid || `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

// ---- fake clock: one offset shared by node and every page ----
const RealDate = Date;
let OFF = 0;
const clockSrc = `(function(){const R=Date;class D extends R{constructor(...a){if(!a.length)super(R.now()+(globalThis.__OFF||0));else super(...a);}static now(){return R.now()+(globalThis.__OFF||0);}}D.UTC=R.UTC;D.parse=R.parse;globalThis.Date=D;})();`;
eval(clockSrc.replace(/globalThis\.__OFF/g, "global.__OFF")); // node
const pages = [];
function setNow(ms) { OFF = ms - RealDate.now(); global.__OFF = OFF; pages.forEach((w) => { w.__OFF = OFF; }); }
// a local wall-clock time in the process TZ ("2026-12-31T23:58")
const localMs = (s) => new RealDate(s).getTime();

const { Store, memoryBackend } = require(path.join(REPO, "app/www/store.js"));
const LocalHass = require(path.join(REPO, "app/www/localhass.js"));
const FishLogic = require(path.join(REPO, "app/www/fishlogic.js"));

function page(files) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.__OFF = OFF; w.eval(clockSrc); pages.push(w);
  return w;
}
function helpers(h) {
  const R = h.card.shadowRoot;
  Object.assign(h, {
    R, $: (id) => R.getElementById(id),
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    tankRec: (n) => P(h.lists().tanks.find((x) => x.summary === n).description),
    logs: () => h.lists().log.map((x) => P(x.description)),
    set: (id, v, ev = "input") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new h.w.Event(ev, { bubbles: true })); },
    open: async (name) => { const b = [...R.querySelectorAll("[data-open]")].find((x) => x.textContent.includes(name)); assert.ok(b, "tile " + name); b.click(); await tick(); },
    close: async () => { const c = R.getElementById("close"); if (c) { c.click(); await tick(); } },
    tile: (name) => [...R.querySelectorAll(".tile")].find((b) => b.textContent.includes(name)),
    txt: (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : ""),
    modal: () => R.querySelector(".modal"),
    render: () => h.card._render(),
  });
  return h;
}

// phone app
async function bootApp(lists, cfg = {}) {
  const w = page(); w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, FishLogic);
  const h = { w, st, local, toasts: [], lists: () => st.lists, mode: "app" };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false, ...cfg });
  w.document.body.appendChild(card); card.hass = local.hass; h.card = card;
  await tick(60);
  return helpers(h);
}

// dashboard: fake Home Assistant with real todo actions
const EIDS = { "todo.fish_tanks": "tanks", "todo.fish_log": "log", "todo.fish_supplies": "supplies", "todo.fish_deleted": "deleted", "todo.fish_notes": "notes" };
async function bootDash(lists0, cfg = {}) {
  const lists = { tanks: [], log: [], supplies: [], deleted: [], notes: [], ...lists0 };
  let n = 0; const subs = [];
  const push = () => { for (const { eid, cb } of subs) cb({ items: lists[EIDS[eid]].map((x) => ({ ...x })) }); };
  const hass = {
    services: { script: { fish_log: {}, fish_log_remove: {}, fish_tank_update: {} }, todo: {} }, states: {}, user: { name: "T" }, language: "en", locale: { language: "en" }, themes: {}, config: {},
    connection: {
      subscribeMessage(cb, msg) { subs.push({ eid: msg.entity_id, cb }); Promise.resolve().then(() => cb({ items: (lists[EIDS[msg.entity_id]] || []).map((x) => ({ ...x })) })); return Promise.resolve(() => {}); },
      async sendMessagePromise(m) {
        if (m.domain === "todo" && m.service === "get_items") { const eid = m.target.entity_id; return { response: { [eid]: { items: lists[EIDS[eid]].map((x) => ({ ...x })) } } }; }
        return { response: { ok: false, error: "script called" } };
      },
    },
    async callService(domain, service, d) {
      const L = lists[EIDS[d.entity_id]];
      if (service === "add_item") L.push({ uid: `n${++n}`, summary: d.item, status: "needs_action", description: d.description || "" });
      else { const i = L.findIndex((x) => x.uid === d.item); if (i < 0) throw new Error("Unable to find to-do list item"); if (service === "remove_item") L.splice(i, 1); else { const it = L[i]; if (d.rename != null) it.summary = d.rename; if (d.description != null) it.description = d.description; } }
      lists[EIDS[d.entity_id]] = L.slice(); push();
    },
  };
  const w = page();
  for (const f of ["cards/shared.js", "app/www/fishlogic.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const h = { w, hass, toasts: [], lists: () => lists, mode: "dash" };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false, ...cfg });
  w.document.body.appendChild(card); card.hass = hass; h.card = card;
  await tick(60);
  return helpers(h);
}

let N = 0;
const lg = (tankId, type, date, x = {}) => { N++; return rec(`${date} · ${type}`, { id: `l${N}`, tankId, type, date, sortKey: RealDate.parse(date + "T12:00:00Z") + N, ts: N, ...x }); };
const tk = (id, extra = {}) => rec(id[0].toUpperCase() + id.slice(1), { id, name: id[0].toUpperCase() + id.slice(1), group: "Fish", wcDays: 0, livestock: [{ name: "Neon", count: 10 }], ...extra });
const addD = (s, n) => new RealDate(RealDate.parse(s + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const pr = (s) => new RealDate(RealDate.parse(s + "T00:00:00Z")).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const localToday = () => { const t = new Date(); const p = (x) => String(x).padStart(2, "0"); return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`; };

// a tiny check log: every check prints PASS / FAIL and the run exits 1 if any failed
const results = [];
function check(name, ok, detail = "") { results.push({ name, ok: !!ok }); console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` :: ${detail}` : ""}`); }
function done() { const f = results.filter((x) => !x.ok).length; console.log(`${results.length - f} pass, ${f} fail`); process.exit(f ? 1 : 0); }

module.exports = { REPO, J, P, tick, rec, lg, tk, addD, pr, setNow, localMs, localToday, bootApp, bootDash, check, done, RealDate, FishLogic };
