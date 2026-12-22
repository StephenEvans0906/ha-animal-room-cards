// Last Filter Clean (test110): the newest of the Filter Clean entries and the filters' own Last Cleaned dates (a date set in
// Edit Tank or by Home Assistant has no entry). Only filter kinds (canister, sponge, HOB) count, not a chiller or a light.
// Recent lists only real entries.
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

const tank = (eq) => rec("Axolotl", { id: "ax", name: "Axolotl", group: "Amphibian", wcDays: 0, livestock: [], equipmentList: eq });
const EQ = [{ name: "FX4", kind: "canister", every: 60, last: "2026-11-27" }, { name: "Inline chiller", kind: "chiller", every: 90, last: "2026-12-10" }, { name: "Light", kind: "light", last: "2026-12-20" }];
const L = (d) => rec(`e ${d.id}`, { sortKey: Date.parse(d.date), ...d });
const status = (h) => Object.fromEntries([...h.R.querySelectorAll("#ov .kv")].slice(0, 5).map((x) => [sq(x.children[0].textContent), sq(x.children[1].textContent)]));
const open = async (h) => { h.R.querySelector("[data-open]").click(); await tick(); };

(async () => {
  // no Filter Clean entry: the FX4's date (not the chiller's or the light's, though newer)
  {
    const h = await boot({ tanks: [tank(EQ)] });
    await open(h);
    assert.strictEqual(status(h)["Last Filter Clean"], "Fri, Nov 27 · FX4");
    assert.ok(sq(h.R.querySelector("#ov").textContent).includes("Cleaned 24d Ago"), "Equipment agrees");
    assert.ok(![...h.R.querySelectorAll("#ov .logline")].some((x) => /Filter/.test(x.textContent)), "no made-up entry in Recent");
  }
  // an older entry, a newer gear date: the gear's; a newer entry: the entry's
  {
    const h = await boot({ tanks: [tank(EQ)], log: [L({ id: "f1", type: "filter", tankId: "ax", what: "FX4", date: "2026-10-01" })] });
    await open(h); assert.strictEqual(status(h)["Last Filter Clean"], "Fri, Nov 27 · FX4");
    const h2 = await boot({ tanks: [tank([{ name: "Sponge", kind: "sponge", last: "2026-11-01" }])], log: [L({ id: "f2", type: "filter", tankId: "ax", what: "Sponge", date: "2026-12-05" })] });
    await open(h2); assert.strictEqual(status(h2)["Last Filter Clean"], "Sat, Dec 5 · Sponge");
  }
  // only non-filter gear: nothing
  {
    const h = await boot({ tanks: [tank([{ name: "Inline chiller", kind: "chiller", last: "2026-12-10" }])] });
    await open(h); assert.strictEqual(status(h)["Last Filter Clean"], "—");
  }
  // ✓ Cleaned on the FX4: today
  {
    const h = await boot({ tanks: [tank(EQ)] });
    await open(h); await h.tap('[data-gear="FX4"]'); await tick(200);
    assert.strictEqual(status(h)["Last Filter Clean"], "Mon, Dec 21 · FX4");
  }
  console.log("test110 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
