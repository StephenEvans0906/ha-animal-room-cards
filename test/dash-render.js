// Renders the Home Assistant dashboard's Fish Room card (no layout flag) in jsdom with fixed data and a fixed clock, through
// a list of screens, and returns each screen's HTML with the run-to-run noise (entry ids, times) taken out. Used by test510
// (the dashboard card must not change with the app redesign) and by scripts/dash-snapshot.js, which writes the fixture
// test/fixtures/dash-snapshot.json from any copy of the card files (the base branch's, before the redesign). Not a test itself.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const NOW = "2026-12-20T10:00:00";

function seed() {
  const tank = (name, changes) => ["fish_tank_update", { add: true, tank: name, changes }];
  const log = (t, a) => ["fish_log", { tank: t, ...a }];
  const gear = (name, kind, every, last) => ({ name, kind, every, ...(last ? { last } : {}) });
  const wp = { waterPreset: "planted", waterParams: [{ k: "temp", lo: 72, hi: 80 }, { k: "ph", lo: 6, hi: 7.2 }, { k: "no3", lo: 0, hi: 20 }, { k: "kh", lo: 2, hi: 6 }] };
  return [
    tank("Black Rose", { group: "Fish", started: "2025-03-15", ...wp, size: "40 gal", volume: 40, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Micro Pellets", livestock: [], equipmentList: [gear("Canister Filter", "canister", 30), gear("Heater", "heater", 90), gear("CO2 Cylinder", "co2", 60)], doses: [{ what: "Easy Green", amount: 2, unit: "mL" }] }),
    tank("Murder Bowl", { group: "Invert", started: "2026-01-12", size: "29 gal", volume: 29, volumeUnit: "gal", wcDays: 10, livestock: [], equipmentList: [gear("HOB Filter", "hob", 30)] }),
    tank("Shrimp Rack", { group: "Shrimp", size: "10 gal", wcDays: 0, livestock: [] }),
    log("Black Rose", { type: "added", what: "Ember Tetras", count: 12, price: 36, date: "2026-11-01", extra: { cat: "Fish" } }),
    log("Black Rose", { type: "added", what: "Amano Shrimp", count: 6, date: "2026-11-02", extra: { cat: "Shrimp" } }),
    log("Murder Bowl", { type: "added", what: "Blue Crayfish", count: 1, date: "2026-10-02", extra: { cat: "Invert" } }),
    log("Black Rose", { type: "wc", pct: 30, date: "2026-12-12" }),
    log("Murder Bowl", { type: "wc", pct: 50, date: "2026-12-15" }),
    log("Black Rose", { type: "test", date: "2026-12-05", extra: { p_temp: 78, p_ph: 6.8, p_no3: 10, p_kh: 4 } }),
    log("Black Rose", { type: "test", date: "2026-12-18", extra: { p_temp: 79, p_ph: 6.9, p_no3: 25, p_kh: 3 } }),
    log("Black Rose", { type: "feed", what: "Micro Pellets", date: "2026-12-19" }),
    log("Murder Bowl", { type: "treat", what: "Ich Medicine", date: "2026-12-18", extra: { days: 5, amount: 5, unit: "mL" } }),
    log("Black Rose", { type: "sale", what: "Ember Tetras", count: 2, price: 10, date: "2026-12-10", extra: { cat: "Fish", buyer: "Sam" } }),
    log(null, { type: "expense", what: "Water Conditioner", price: 11, date: "2026-12-10", extra: { cat: "Supplies" } }),
  ];
}

// cardsDir: where shared.js and animal-room-cards.js (and calculators.js) are read from
async function render(cardsDir, { layout = null } = {}) {
  const root = path.join(__dirname, "..");
  const read = (p) => fs.readFileSync(p, "utf8");
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  const RD = w.Date, t0 = RD.now(), fixed = new RD(NOW).getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  const ND = global.__realDate || (global.__realDate = global.Date), n0 = ND.now();
  global.Date = class extends ND { constructor(...a) { if (a.length) super(...a); else super(fixed + ND.now() - n0); } static now() { return fixed + ND.now() - n0; } };
  for (const f of ["shared.js", "calculators.js", "applayout.js", "animal-room-cards.js"]) { const p = path.join(cardsDir, f); if (fs.existsSync(p)) w.eval(read(p)); }
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const { Store, memoryBackend } = require(path.join(root, "app/www/store.js"));
  const LocalHass = require(path.join(root, "app/www/localhass.js"));
  const FishLogic = require(path.join(root, "app/www/fishlogic.js"));
  const st = await new Store(memoryBackend({})).load();
  const local = LocalHass.createLocalHass(st, FishLogic);
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false, ...(layout ? { layout } : {}) });
  w.document.body.appendChild(card); card.hass = local.hass;
  await tick(60);
  for (const [service, data] of seed()) {
    const r = await local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true });
    if (!r || !r.response || r.response.ok === false) throw new Error(`seed ${service}: ${J(r && r.response)}`);
  }
  await tick(80);
  const R = card.shadowRoot, s = card._state;
  // entry ids, stamps and photo ids change run to run: they are taken out before comparing
  const norm = (h) => h.replace(/\b(app|ha|r|local)-[A-Za-z0-9_-]+/g, "ID").replace(/\b\d{12,14}\b/g, "T").replace(/u-[0-9a-f-]{6,}/g, "U").replace(/data-(open|uid|rid|eid|tank)="[^"]*"/g, 'data-$1="X"');
  const out = {};
  const snap = async (name, fn) => { if (fn) { await fn(); card._render(); await tick(30); } out[name] = norm(R.innerHTML); };
  const tankUid = (name) => card._model().tanks.find((t) => t.name === name).uid;
  const reset = () => Object.assign(s, { open: null, modal: null, editing: null, ev: null, sharing: null, moving: null });
  await snap("main");
  for (const n of ["Black Rose", "Murder Bowl", "Shrimp Rack"]) await snap(`tank:${n}`, async () => { reset(); s.open = tankUid(n); });
  for (const ev of ["test", "wc", "added", "treat", "trim"]) await snap(`tank:Black Rose:${ev}`, async () => { reset(); s.open = tankUid("Black Rose"); s.ev = ev; });
  await snap("edit:Black Rose", async () => { reset(); s.open = tankUid("Black Rose"); s.editing = s.open; });
  for (const m of ["money", "buy", "sale", "addtank", "search", "export", "calc"]) await snap(`modal:${m}`, async () => { reset(); s.modal = m; });
  reset(); card._render();
  return out;
}
const hash = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, crypto.createHash("sha256").update(v).digest("hex").slice(0, 16)]));
module.exports = { render, hash, NOW };
