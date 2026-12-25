// Sorting the Money breakdown (test112): the column headings are buttons; In / Spent / Net sort highest first, then lowest
// first, then back to by activity; the name A→Z, Z→A, back. aria-pressed and the label (", Highest First") and ▼ / ▲ on the active one; kept across Group By
// while the popup is open, gone when it closes; an open row stays open.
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

async function boot(lists, { now = "2026-12-21T12:00:00", pro = null, gate = false } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  const RD = w.Date, t0 = RD.now(), fixed = new RD(now).getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  // the same clock in Node too: the log rules (LocalHass + FishLogic) run here and date new entries by it
  const ND = global.__realDate || (global.__realDate = global.Date), n0 = ND.now();
  global.Date = class extends ND { constructor(...a) { if (a.length) super(...a); else super(fixed + ND.now() - n0); } static now() { return fixed + ND.now() - n0; } };
  if (pro !== null) w.SiphonPro = { active: pro };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, FishLogic);
  const h = { w, st, toasts: [], pro: [] };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  w.document.addEventListener("siphon-pro", (e) => h.pro.push(e.detail.why));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false, ...(gate ? { pro_gate: true } : {}) });
  w.document.body.appendChild(card); card.hass = local.hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id), M: w.ARC.MONEY,
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    set: (id, v, ev = "change") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    tap: async (sel) => { const el = R.querySelector(sel); assert.ok(el, `${sel} is there`); el.click(); await tick(); },
    label: () => sq(R.querySelector(".mlabel").textContent),
    sum: () => (R.querySelector(".msum") ? R.querySelector(".msum").textContent.replace(/\s+/g, "") : null),
    count: () => sq(R.querySelector(".mcount") && R.querySelector(".mcount").textContent),
    rows: () => [...R.querySelectorAll(".mbody .mtable .mrow:not(.mthead)")].map((r) => [...r.children].map((c) => sq((c.querySelector(".ma-x") || c).textContent))),
    lines: () => [...R.querySelectorAll("#ov .logline")].map((l) => sq(l.textContent)),
  });
  return h;
}

const TANKS = [rec("Planted 29", { id: "p29", name: "Planted 29", group: "Fish" }), rec("Rack A", { id: "ra", name: "Rack A", group: "Shrimp" })];
let n = 0;
const L = (d) => { n++; return rec(`e ${n}`, { id: `x${n}`, sortKey: Date.parse(d.date) + n, ...d }); };
const LOG = () => [
  L({ type: "sale", date: "2026-12-14", tankId: "ra", what: "Cherry", count: 5, price: 60, cat: "Shrimp" }),
  L({ type: "sale", date: "2026-12-10", tankId: "p29", what: "Moss", count: 2, price: 20, cat: "Plants" }),
  L({ type: "expense", date: "2026-12-05", tankId: "p29", what: "Filter", price: 120, cat: "Equipment" }),
  L({ type: "expense", date: "2026-12-04", tankId: null, what: "Food", price: 6, cat: "Food" }),
  L({ type: "sale", date: "2026-12-03", tankId: null, what: "Snail", count: 3, price: 9, cat: "Snails" }),
];
(async () => {
  const h = await boot({ tanks: TANKS, log: LOG() });
  await h.tap("#moneyopen"); await h.tap('[data-mtab="cat"]');
  const names = () => h.rows().map((r) => r[0]);
  const hd = (k) => h.R.querySelector(`[data-msort="${k}"]`);
  // the sort state, as a screen reader hears it: aria-pressed and the button's label (no table roles: rows are buttons; test1931)
  const sortOf = (k) => {
    const b = hd(k), l = b.getAttribute("aria-label"), p = b.getAttribute("aria-pressed");
    if (p === "false") { assert.ok(!/,/.test(l), "not sorted: plain label " + l); return "none"; }
    assert.strictEqual(p, "true");
    return /, (A To Z|Lowest First)$/.test(l) ? "ascending" : /, (Z To A|Highest First)$/.test(l) ? "descending" : "?" + l;
  };
  assert.deepStrictEqual(names(), ["Equipment", "Shrimp", "Plants", "Snails", "Food"], "by activity at first");
  assert.ok(["name", "in", "spent", "net"].every((k) => hd(k) && hd(k).tagName === "BUTTON" && sortOf(k) === "none"));
  assert.deepStrictEqual([...h.R.querySelector(".mbody .mthead").children].map((c) => c.className), ["mname", "mamt", "mamt", "mamt"], "still the shared grid");
  await h.tap('[data-msort="in"]');
  assert.deepStrictEqual(names(), ["Shrimp", "Plants", "Snails", "Equipment", "Food"], "In, highest first (no In: activity order)");
  assert.strictEqual(sortOf("in"), "descending"); assert.strictEqual(sq(hd("in").textContent), "In ▼");
  await h.tap('[data-msort="in"]'); assert.strictEqual(sortOf("in"), "ascending"); assert.strictEqual(sq(hd("in").textContent), "In ▲");
  assert.deepStrictEqual(names().slice(-3), ["Snails", "Plants", "Shrimp"]);
  await h.tap('[data-msort="in"]'); assert.strictEqual(sortOf("in"), "none"); assert.deepStrictEqual(names(), ["Equipment", "Shrimp", "Plants", "Snails", "Food"], "third tap: back");
  await h.tap('[data-msort="net"]'); assert.deepStrictEqual(names(), ["Shrimp", "Plants", "Snails", "Food", "Equipment"], "Net highest first");
  await h.tap('[data-msort="spent"]'); assert.strictEqual(names()[0], "Equipment"); assert.strictEqual(sortOf("net"), "none", "one column at a time");
  await h.tap('[data-msort="name"]'); assert.deepStrictEqual(names(), ["Equipment", "Food", "Plants", "Shrimp", "Snails"], "A→Z"); assert.strictEqual(sortOf("name"), "ascending");
  await h.tap('[data-msort="name"]'); assert.deepStrictEqual(names(), ["Snails", "Shrimp", "Plants", "Food", "Equipment"], "Z→A");
  // an open row stays open; Group By keeps the sort
  h.R.querySelector('[data-mgrp="Plants"]').click(); await tick();
  await h.tap('[data-msort="name"]'); await h.tap('[data-msort="in"]');
  assert.strictEqual(h.R.querySelector('[data-mgrp="Plants"]').getAttribute("aria-expanded"), "true");
  await h.tap('[data-mtab="entity"]'); assert.strictEqual(sortOf("in"), "descending"); assert.strictEqual(h.rows()[0][0], "Rack A");
  // closing the popup forgets it
  h.$("close").click(); await tick(); await h.tap("#moneyopen"); await h.tap('[data-mtab="cat"]'); assert.strictEqual(sortOf("in"), "none");
  assert.ok(/test112/.test(read("AGENTS.md")));
  console.log("test112 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
