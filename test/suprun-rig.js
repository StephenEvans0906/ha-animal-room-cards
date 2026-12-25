// Rig for the supplies run-out tests (test1410-1419): the Fish Room card in jsdom on the app's local data (localhass +
// fishlogic, as the app runs it), with a fixed clock, toasts caught (with their Undo) and small helpers. Not a test itself.
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));

async function boot({ now = "2026-12-20T10:00:00", layout = null, lists = null } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  const RD = w.Date, t0 = RD.now(), fixed = new RD(now).getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  const ND = global.__realDate || (global.__realDate = global.Date), n0 = ND.now();
  global.Date = class extends ND { constructor(...a) { if (a.length) super(...a); else super(fixed + ND.now() - n0); } static now() { return fixed + ND.now() - n0; } };
  for (const f of ["cards/shared.js", "cards/calculators.js", "cards/applayout.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const { Store, memoryBackend } = require(path.join(ROOT, "app/www/store.js"));
  const LocalHass = require(path.join(ROOT, "app/www/localhass.js"));
  const FishLogic = require(path.join(ROOT, "app/www/fishlogic.js"));
  const files = {};
  if (lists) for (const [k, v] of Object.entries(lists)) files[`${k}.json`] = J(v);
  const st = await new Store(memoryBackend(files)).load();
  const local = LocalHass.createLocalHass(st, FishLogic);
  const card = w.document.createElement("fish-room-card");
  const toasts = [];
  card.addEventListener("hass-notification", (e) => toasts.push(e.detail));
  card.setConfig({ type: "custom:fish-room-card", ask: false, ...(layout ? { layout } : {}) });
  w.document.body.appendChild(card); card.hass = local.hass;
  await tick(60);
  const R = card.shadowRoot, s = card._state;
  const call = async (service, data) => {
    const r = await local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true });
    await tick(20);
    return r && r.response;
  };
  const tank = (name, changes) => call("fish_tank_update", { add: true, tank: name, changes });
  const log = (t, a) => call("fish_log", { tank: t, ...a });
  const dose = (t, what, amount, unit, date) => log(t, { type: "dose", what, ...(date ? { date } : {}), ...(amount != null ? { extra: { amount, ...(unit ? { unit } : {}) } } : {}) });
  const addSup = async (name, d) => { await local.hass.callService("todo", "add_item", { entity_id: "todo.fish_supplies", item: name, description: J({ id: `sup-${name.replace(/\W+/g, "")}`, ...d }) }); await tick(30); };
  const sup = (name) => card._model().supplies.find((x) => x.name === name);
  const raw = (name) => JSON.parse((card._items("todo.fish_supplies").find((x) => x.summary === name) || {}).description || "{}");
  const draw = async () => { card._render(); await tick(30); };
  const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
  const last = () => toasts[toasts.length - 1] || {};
  const undo = async () => { const t = last(); if (!t.action) throw new Error("no Undo on: " + t.message); await t.action.action(); await tick(60); };
  const tankUid = (name) => card._model().tanks.find((t) => t.name === name).uid;
  return { w, card, R, s, st, local, call, tank, log, dose, addSup, sup, raw, draw, txt, toasts, last, undo, tankUid, tick };
}
module.exports = { boot, tick };
