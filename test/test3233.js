// Due first (test3233): a scheduled row's big line is when it is due, colored (Overdue red, Due Today or within 3 days amber),
// and the small line under it says when it was last done and how often; rows with no schedule keep their last date.
// Siphon Equipment and Regular Doses, Corkbark's Care block, Leaflitter's bin Status rows.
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
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();

async function boot(lists, { now = "2026-12-22T12:00:00" } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = function () { (w.__scrolled = w.__scrolled || []).push(this); }; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  const RD = w.Date, t0 = RD.now(), fixed = new RD(now).getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  const ND = global.__realDate || (global.__realDate = global.Date), n0 = ND.now();
  global.Date = class extends ND { constructor(...a) { if (a.length) super(...a); else super(fixed + ND.now() - n0); } static now() { return fixed + ND.now() - n0; } };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.FishLogic = FishLogic;
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, FishLogic);
  const h = { w, st, toasts: [] };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false });
  w.document.body.appendChild(card); card.hass = local.hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id),
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    set: (id, v, ev = "change") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    tap: async (sel, ms = 200) => { const el = R.querySelector(sel); assert.ok(el, `${sel} is there`); el.click(); await tick(ms); },
    ov: () => sq(R.getElementById("ov") && R.getElementById("ov").textContent),
  });
  return h;
}

const open = async (h) => { if (!h.$("ov")) { h.R.querySelector("[data-open]").click(); await tick(); } };
const gearRow = (h, n) => [...h.R.querySelectorAll("#ov .kv.gear")].find((r) => r.firstElementChild.firstChild.textContent.toLowerCase() === n.toLowerCase());
const lines = (row) => { const big = row.lastElementChild.querySelector(".duebig"), small = big && big.nextElementSibling && big.nextElementSibling.nextElementSibling; return { big: big ? sq(big.textContent) : "", cls: big ? big.className : "", small: small ? sq(small.textContent) : "", all: sq(row.lastElementChild.textContent), left: sq(row.firstElementChild.textContent) }; };

(async () => {
  // ---- Siphon ----
  {
    const eq = [
      { name: "FX6", kind: "canister", every: 60, last: "2026-11-26" },
      { name: "Sponge", kind: "sponge", every: 30, last: "2026-11-24" },
      { name: "HOB", kind: "hob", every: 10, last: "2026-12-01" },
      { name: "Heater", kind: "heater", last: "2026-12-19" },
      { name: "CO2", kind: "co2", every: 30, last: "2026-12-11" },
      { name: "New Canister", kind: "canister", every: 60, added: "2026-12-12" },
    ];
    const tank = rec("Planted", { id: "pl", name: "Planted", group: "Fish", wcDays: 0, started: "2026-01-01", livestock: [], equipmentList: eq, doses: [{ what: "Easy Green", amount: 2, unit: "mL", every: 7 }, { what: "Excel" }] });
    const log = [rec("x", { id: "r1", type: "filter", date: "2026-11-12", tankId: "pl", what: "CO2", act: "Refilled", sortKey: 1 }), rec("x", { id: "d1", type: "dose", date: "2026-12-15", tankId: "pl", what: "Easy Green", amount: 2, unit: "mL", sortKey: 2 })];
    const h = await boot({ tanks: [tank], log });
    await open(h);
    let l = lines(gearRow(h, "FX6"));
    assert.strictEqual(l.big, "Due In 34d", l.all); assert.ok(!/warnc|neg/.test(l.cls), l.cls);
    assert.strictEqual(l.small, "Cleaned 26d Ago · Every 60 Days", l.all);
    assert.strictEqual(l.left, "FX6Canister", "the left keeps the kind, no Every: " + l.left);
    l = lines(gearRow(h, "Sponge"));
    assert.strictEqual(l.big, "Due In 2d"); assert.ok(/\bwarnc\b/.test(l.cls), "due within 3 days is amber: " + l.cls);
    l = lines(gearRow(h, "HOB"));
    assert.strictEqual(l.big, "Overdue 11d"); assert.ok(/\bneg\b/.test(l.cls), "overdue is red: " + l.cls);
    assert.strictEqual(l.small, "Cleaned 21d Ago · Every 10 Days");
    l = lines(gearRow(h, "Heater"));
    assert.strictEqual(l.big, "Checked 3d Ago", "no schedule: its last date is the big line"); assert.ok(!/warnc|neg/.test(l.cls), l.cls); assert.ok(/^Checked 3d AgoNo Schedule ✓ Checked$/.test(l.all), l.all);
    assert.strictEqual(l.small, "No Schedule"); assert.ok(!/No Schedule/.test(l.left), l.left); // (under the big line, R8)
    l = lines(gearRow(h, "CO2"));
    assert.strictEqual(l.big, "Due In 19d");
    assert.strictEqual(l.small, "Checked 11d Ago · Every 30 Days · Refilled 40d Ago", " the button Today names (the first) leads: " + l.small);
    l = lines(gearRow(h, "New Canister"));
    assert.strictEqual(l.big, "Due In 50d"); assert.strictEqual(l.small, "Never Logged · Every 60 Days");
    // Regular Doses: due first, then Dosed … · Every; one with no Every keeps its last date
    const doseRows = [...h.R.querySelectorAll("#ov .kv")].filter((r) => /🧪/.test(r.firstElementChild.textContent));
    const eg = doseRows.find((r) => /Easy Green/.test(r.textContent));
    l = lines(eg);
    assert.strictEqual(l.big, "Due Today"); assert.ok(/\bwarnc\b/.test(l.cls), l.cls);
    assert.strictEqual(l.small, "Dosed 7d Ago · Every 7 Days");
    const ex = doseRows.find((r) => /Excel/.test(r.textContent));
    l = lines(ex); assert.strictEqual(l.big, "Never Logged", ex.textContent); assert.ok(!/warnc|neg/.test(l.cls), l.cls); assert.strictEqual(l.small, "No Schedule");
  }
  // ---- Corkbark ----
  {
    const RR = require("./reptile-rig.js");
    const seed = RR.SEED();
    Object.assign(seed["todo.reptiles"][0].description, { care: { mist: 3, water: 7, spot: 30 }, careSet: { spot: "2026-12-11" }, gear: [{ name: "Arcadia T5", kind: "uvb", every: 182, last: "2026-12-01" }, { name: "Cork Hide", kind: "other", last: "2026-12-11" }] });
    const ts = Date.parse("2026-12-19T08:00:00-07:00");
    seed["todo.reptile_log"].push({ uid: "c1", summary: "Misted", description: { id: "c1", animalId: "gtp", type: "care", care: "mist", what: "Misted", date: "2026-12-19", sortKey: ts, ts } });
    seed["todo.reptile_log"].push({ uid: "c2", summary: "Water", description: { id: "c2", animalId: "gtp", type: "care", care: "water", what: "Water Changed", date: "2026-12-10", sortKey: ts - 9 * 864e5, ts: ts - 9 * 864e5 } });
    const h = RR.make(seed); await h.ready();
    await h.click("[data-open='a1']");
    const rows = h.qa(".modal .kv.care");
    const row = (n) => rows.find((r) => r.firstElementChild.textContent.includes(n));
    const cl = (n) => { const r = row(n), b = r.querySelector(".duebig"), s = b.nextElementSibling; return { big: b.textContent.trim(), cls: b.className, small: s && s.tagName === "DIV" ? s.textContent.trim() : "" }; };
    let c = cl("Misting"); assert.strictEqual(c.big, "Due In 1d"); assert.ok(/\bwarnc\b/.test(c.cls), c.cls); assert.strictEqual(c.small, "Misted 2 Days Ago · Every 3 Days");
    c = cl("Water Change"); assert.strictEqual(c.big, "Overdue 4d"); assert.ok(/\blate\b/.test(c.cls), c.cls); assert.strictEqual(c.small, "Water Changed 11 Days Ago · Every 7 Days");
    c = cl("Spot Clean"); assert.strictEqual(c.big, "Due In 20d"); assert.ok(!/late|warnc/.test(c.cls), c.cls); assert.strictEqual(c.small, "Never Logged · Every 30 Days");
    c = cl("Arcadia T5"); assert.strictEqual(c.big, "Due In 162d"); assert.ok(/ 3 Weeks Ago · Every 182 Days$/.test(c.small), c.small);
    c = cl("Cork Hide"); assert.ok(/ 10 Days Ago$/.test(c.big) && c.small === "No Schedule", "no schedule: its last date is the big line: " + JSON.stringify(c));
    assert.ok(!row("Misting").firstElementChild.textContent.includes("Every"), "the schedule isn't said twice");
  }
  // ---- Corkbark app: Care Schedule rows lead with the due line, then last done · Every ----
  {
    const { boot: rboot } = require("./reptile-app-rig.js");
    const T = await rboot({});
    await T.addAnimal("Shelly", { a_species: "Russian Tortoise", a_care_mist: "3" });
    const id = T.R.model.animals[0].id;
    await T.click('[data-act="tab"][data-t="animals"]'); await T.click(`[data-act="animal"][data-id="${id}"]`);
    const tr = T.$('[data-act="caredone"][data-care="mist"]'), row = tr && tr.closest(".trow");
    assert.ok(row, "a Misting row");
    const kids = [...row.querySelector(".tt").children].map((x) => x.className);
    assert.deepStrictEqual(kids, ["tn", kids[1], "tx"], "name, due line, facts: " + kids);
    assert.ok(/^tdue/.test(kids[1]), kids[1]);
    assert.ok(/^Due In 3d$/.test(row.querySelector(".tdue").textContent) && /\bwarn\b/.test(kids[1]), row.querySelector(".tdue").textContent + " " + kids[1]);
    assert.ok(/^Never Logged · Every 3 Days/.test(row.querySelector(".tx").textContent), row.querySelector(".tx").textContent);
  }
  // ---- Leaflitter ----
  {
    const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window;
    const RealDate = w.Date, t0 = RealDate.now(), fixed = RealDate.parse("2026-12-22T19:00:00Z");
    w.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(fixed + RealDate.now() - t0); } static now() { return fixed + RealDate.now() - t0; } };
    for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js"]) w.eval(read(f));
    const data = { "todo.isopods": [{ uid: "b1", summary: "Rubber Ducky", status: "needs_action", description: J({ added: "2026-11-01", last_care: "2026-12-17", protein: "2026-12-02", calcium: "2026-12-21", every: { mist: 7, protein: 14, calcium: 30 }, count: 30 }) }], "todo.isopod_log": [], "todo.isopod_notes": [] };
    const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c);
    c.hass = { states: {}, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: data[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async (m) => ({ response: { [m.target && m.target.entity_id]: { items: data[m.target && m.target.entity_id] || [] } } }) }, callService: async () => {} };
    await tick();
    const R = c.shadowRoot;
    R.querySelector("[data-open='Rubber Ducky']").click(); await tick();
    const kv = (k) => [...R.querySelectorAll("#ov .kv")].find((x) => sq(x.children[0].textContent) === k);
    const il = (k) => { const b = kv(k).querySelector(".duebig"); return { big: sq(b.textContent), cls: b.className, small: sq(b.nextElementSibling.nextElementSibling.textContent) }; };
    let x = il("Protein"); assert.strictEqual(x.big, "Overdue 6d"); assert.ok(/\bneg\b/.test(x.cls), x.cls); assert.strictEqual(x.small, "Fed Protein 20d Ago · Every 14 Days");
    x = il("Calcium"); assert.strictEqual(x.big, "Due In 29d"); assert.ok(!/neg|bad/.test(x.cls), x.cls); assert.ok(/ · Every 30 Days$/.test(x.small), x.small);
    x = il("Misted + Fed"); assert.ok(/Due In 2d$/.test(x.big), x.big); assert.ok(/\bbad\b/.test(x.cls), x.cls); assert.strictEqual(x.small, "Misted 5d Ago · Every 7 Days");
  }
  console.log("test3233: due first in all three apps");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
