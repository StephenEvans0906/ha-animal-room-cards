// R7 findings 10, 11, 27 (test3343), Siphon: Equipment and Regular Doses rows follow Seasonal Schedules (the interval of the
// season: "Every 10 Days" in a 10-day December; off season: "Off Season · Back In March", not colored); a two-button row names
// first the button Today names ("Checked 21d Ago · Every 30 Days · Refilled 7d Ago" while Today says "Check CO2"); Room
// Equipment rows lead with the due line (Overdue red, due within 3 days amber), then the last date and how often.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const { Store, memoryBackend } = require("../app/www/store.js");
const LocalHass = require("../app/www/localhass.js");
const FishLogic = require("../app/www/fishlogic.js");
const J = JSON.stringify;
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
const lines = (row) => { const big = row.lastElementChild.querySelector(".duebig"), small = big && big.nextElementSibling && big.nextElementSibling.nextElementSibling; return { big: big ? sq(big.textContent) : "", cls: big ? big.className : "", small: small ? sq(small.textContent) : "" }; };
(async () => {
  const eq = [
    { name: "Sponge", kind: "sponge", every: 30, last: "2026-12-07" },
    { name: "HOB", kind: "hob", every: 30, last: "2026-10-01" },
    { name: "CO2", kind: "co2", every: 30, last: "2026-12-01" },
  ];
  const tank = rec("Planted", { id: "pl", name: "Planted", group: "Fish", wcDays: 0, started: "2026-01-01", livestock: [], equipmentList: eq,
    doses: [{ what: "Easy Green", every: 7 }, { what: "Excel", every: 30 }],
    seasons: { "gear:sponge": { alt: { m: [12], every: 10 } }, "gear:hob": { on: [3, 4, 5, 6, 7, 8, 9, 10] }, "dose:excel": { on: [4, 5, 6, 7, 8, 9] } } });
  const log = [rec("x", { id: "r1", type: "filter", date: "2026-12-15", tankId: "pl", what: "CO2", act: "Refilled", sortKey: 1 }), rec("x", { id: "d1", type: "dose", date: "2026-12-10", tankId: "pl", what: "Excel", sortKey: 2 })];
  const sup = [rec("Air Pump", { id: "g1", kind: "gear", gk: "air", every: 30, last: "2026-11-01" }), rec("RO Filter", { id: "g2", kind: "gear", gk: "rodi", every: 30, last: "2026-11-24" }),
    rec("UPS", { id: "g3", kind: "gear", gk: "ups", last: "2026-12-19" }), rec("Spare Heater", { id: "g4", kind: "gear", gk: "ups" })];
  const h = await boot({ tanks: [tank], log, supplies: sup });
  h.R.querySelector("[data-open]").click(); await tick();
  let l = lines(gearRow(h, "Sponge"));
  assert.deepStrictEqual([l.big, l.small], ["Overdue 5d", "Cleaned 15d Ago · Every 10 Days"], "December's interval: " + J(l)); assert.ok(/\bneg\b/.test(l.cls));
  l = lines(gearRow(h, "HOB"));
  assert.strictEqual(l.big, "Off Season · Back In March", J(l)); assert.ok(!/neg|warnc/.test(l.cls), "off season isn't colored: " + l.cls);
  l = lines(gearRow(h, "CO2"));
  assert.strictEqual(l.small, "Checked 21d Ago · Every 30 Days · Refilled 7d Ago", "Today's button (the first) leads: " + l.small);
  const doses = [...h.R.querySelectorAll("#ov .kv")].filter((r) => /🧪/.test(r.firstElementChild.textContent));
  l = lines(doses.find((r) => /Excel/.test(r.textContent)));
  assert.strictEqual(l.big, "Off Season · Back In April", J(l)); assert.ok(!/neg|warnc/.test(l.cls));
  // Room Equipment
  const box = h.w.document.createElement("div"); box.innerHTML = h.card._rgHtml();
  const rg = (n) => { const r = [...box.querySelectorAll(".rgrow")].find((x) => x.querySelector("b").textContent === n), b = r.querySelector(".duebig"); return { big: sq(b.textContent), cls: b.className, small: sq(r.querySelector(".supinfo").lastElementChild.textContent), label: r.querySelector(".supinfo").getAttribute("aria-label") }; };
  let g = rg("Air Pump"); assert.strictEqual(g.big, "Overdue 21d", J(g)); assert.ok(/\bneg\b/.test(g.cls), "overdue is red, not amber: " + g.cls); assert.ok(/^\S.* 51d Ago · Every 30 Days/.test(g.small), g.small);
  assert.ok(/Air Pump, Overdue 21d/.test(g.label), g.label);
  g = rg("RO Filter"); assert.strictEqual(g.big, "Due In 2d"); assert.ok(/\bwarnc\b/.test(g.cls), g.cls);
  g = rg("UPS"); assert.ok(/ 3d Ago$/.test(g.big) && !/neg|warnc/.test(g.cls), "no schedule: the last date is the big line: " + J(g)); assert.ok(/No Schedule/.test(g.small), g.small);
  g = rg("Spare Heater"); assert.strictEqual(g.big, "Never Logged");
  assert.ok(!/Next: /.test(box.textContent), "no Next: line");
  console.log("test3343: Siphon rows follow Seasonal Schedules, Today's button, Room Equipment due first");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
