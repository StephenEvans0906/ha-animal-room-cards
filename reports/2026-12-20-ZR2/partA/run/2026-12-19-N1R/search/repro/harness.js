// Boots the real fish card in jsdom on its own data (copied from test/test85.js boot()).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const REPO = process.env.REPO || "/root/w/n1w-D";
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const { Store, memoryBackend } = require(path.join(REPO, "app/www/store.js"));
const LocalHass = require(path.join(REPO, "app/www/localhass.js"));
const FishLogic = require(path.join(REPO, "app/www/fishlogic.js"));
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const day = (n) => { const x = new Date(Date.now() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const lg = (id, tank, type, n, extra = {}) => ({ uid: `ul-${id}`, summary: extra.summary || `${type} ${extra.what || ""} ${extra.note || ""}`, status: "needs_action", description: J({ id, tankId: tank, type, date: day(n), sortKey: Date.now() - n * 864e5 + (extra.ms || 0), updated: 1, v: 1, ...extra }) });

async function boot(lists, { setup } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  if (setup) setup(w);
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, FishLogic);
  const h = { w, st, local, calls: [], toasts: [] };
  const hass = {
    ...local.hass,
    connection: { ...local.hass.connection, sendMessagePromise: (m) => { h.calls.push({ service: m.service, data: m.service_data }); return local.hass.connection.sendMessagePromise(m); } },
    callService: (d, s, x) => { h.calls.push({ service: s, data: x }); return local.hass.callService(d, s, x); },
  };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false });
  const t0 = Date.now();
  w.document.body.appendChild(card); card.hass = hass;
  h.firstRenderMs = Date.now() - t0;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id),
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    tank: (id) => P(st.lists.tanks.find((x) => P(x.description).id === id).description),
    set: (id, v, ev = "input") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    key: (k) => (R.activeElement || R.getElementById("ov")).dispatchEvent(new w.KeyboardEvent("keydown", { key: k, bubbles: true, composed: true })),
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); },
    search: async (q) => { if (!R.getElementById("sq")) { R.getElementById("searchbtn").click(); await tick(); } h.set("sq", q); return R.getElementById("sres"); },
  });
  return h;
}
module.exports = { boot, rec, lg, day, tick, J, P, read, REPO, assert, FishLogic };
// the tiny fake IndexedDB from test/test83.js (read from the repo, not copied by hand)
const fidbSrc = read("test/test83.js").match(/function fakeIndexedDB\(\) \{[\s\S]*?\n\}\n/)[0];
const fakeIndexedDB = new Function(fidbSrc + "\nreturn fakeIndexedDB;")();
module.exports.fakeIndexedDB = fakeIndexedDB;
