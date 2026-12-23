// Boots the Fish Room card in jsdom with the species and plant guides loaded (as the app and the bundle do), on phone data (tests 450-469).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const { Store, memoryBackend } = require("../app/www/store.js");
const LocalHass = require("../app/www/localhass.js");
const FishLogic = require("../app/www/fishlogic.js");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ") : "");
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
async function boot(lists, opts = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  for (const [k, v] of Object.entries(opts.ls || {})) w.localStorage.setItem(k, v);
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", ...(opts.noSpecies ? [] : ["app/www/species-data.js", "app/www/species.js"]), ...(opts.noPlants ? [] : ["app/www/plant-data.js", "app/www/plants.js"])]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, FishLogic);
  const h = { w, st, toasts: [] };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false, ...(opts.config || {}) });
  w.document.body.appendChild(card); card.hass = local.hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id), q: (sel) => R.querySelector(sel), qa: (sel) => [...R.querySelectorAll(sel)],
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    undo: async () => { const t = h.toasts[h.toasts.length - 1]; assert.ok(t && t.action, "the last toast has Undo: " + (t && t.message)); await t.action.action(); await tick(150); },
    tank: (n) => P(st.lists.tanks.find((x) => x.summary === n).description),
    set: (el, v, ev = "input") => { if (typeof el === "string") el = R.getElementById(el); assert.ok(el, "box is there"); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); },
    close: async () => { R.getElementById("close").click(); await tick(); },
    modal: () => txt(R.querySelector(".modal")),
    btn: (text, root) => [...(root || R).querySelectorAll("button")].find((b) => txt(b).includes(text)),
  });
  return h;
}
module.exports = { boot, rec, tick, txt, J, P, read };
