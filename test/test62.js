// Siphon Pro: free covers 5 active tanks (archived free) and this year in Money; Pro and the dashboard have no limits.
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

// One card on its own data. without: scripts this "Home Assistant" doesn't have (the card must fall back).
async function boot(lists, { without = [], config = {}, pro = null } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  // the page's clock can be moved forward (left open over midnight)
  const RD = w.Date; let shift = 0;
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } };
  if (pro !== null) w.SiphonPro = { active: pro };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const SCRIPTS = Object.fromEntries(Object.entries(FishLogic.SCRIPTS).filter(([k]) => !without.includes(k)));
  const logic = { ...FishLogic, SCRIPTS, runScript: (store, svc, data, o) => (SCRIPTS[svc] ? FishLogic.runScript(store, svc, data, o) : Promise.resolve({ ok: false, error: `Service script.${svc} not found` })) };
  const local = LocalHass.createLocalHass(st, logic);
  const h = { w, st, local, calls: [], svc: [], toasts: [], failScript: null, failSvc: null };
  const hass = {
    ...local.hass,
    connection: {
      ...local.hass.connection,
      sendMessagePromise: (m) => { h.calls.push({ service: m.service, data: m.service_data }); return h.failScript && h.failScript(m.service, m.service_data) ? Promise.resolve({ response: { ok: false, error: "boom" } }) : local.hass.connection.sendMessagePromise(m); },
    },
    callService: (d, s, x) => { h.svc.push({ s, x }); return h.failSvc && h.failSvc(s, x) ? Promise.reject(new Error("boom")) : local.hass.callService(d, s, x); },
  };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false, ...config });
  w.document.body.appendChild(card); card.hass = hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id),
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    tankByName: (n) => P(st.lists.tanks.find((x) => x.summary === n).description),
    set: (id, v, ev = "input") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); },
  });
  return h;
}
(async () => {
  const T = (n, extra = {}) => rec(`T${n}`, { id: `t${n}`, name: `T${n}`, group: "Fish", ...extra });
  const five = () => [1, 2, 3, 4, 5].map((n) => T(n)).concat([T(6, { archived: true })]);
  const gate = { config: { pro_gate: true, free_tanks: 5 } };
  // free: a 6th active tank isn't added; the Pro box says why and offers archiving; nothing else is locked
  {
    const h = await boot({ tanks: five() }, { ...gate, pro: false });
    let asked = 0; h.w.document.addEventListener("siphon-pro", () => asked++);
    h.$("addtankbtn").click(); await tick();
    assert.ok(/Siphon Free covers 5 active tanks; planned ones don't count\. You have 5 active/.test(h.R.querySelector(".modal").textContent));
    h.$("getpro").click(); await tick(); assert.strictEqual(asked, 1, "Get Pro asks the app");
    h.R.getElementById("close").click(); await tick(600);
    // unarchiving a 6th is stopped too; archiving one frees a slot
    await h.open("T6"); h.R.querySelector("[data-unarch]").click(); await tick();
    assert.ok(h.R.querySelector(".modal") && /Siphon Pro/.test(h.R.querySelector(".modal").textContent)); assert.ok(h.tankByName("T6").archived);
    h.R.getElementById("close").click(); await tick(600);
    await h.open("T1"); h.R.getElementById("archbtn").click(); await tick(); h.R.getElementById("archbtn").click(); await tick(700); h.R.getElementById("archbtn")?.click(); await tick(100);
    assert.ok(h.tankByName("T1").archived, "archived");
    h.$("addtankbtn").click(); await tick(); assert.ok(h.$("ed_name"), "a slot is free: Add Tank opens");
  }
  // Pro (or no gate: the dashboard): no limit
  for (const opt of [{ ...gate, pro: true }, {}]) {
    const h = await boot({ tanks: five() }, opt);
    h.$("addtankbtn").click(); await tick(); assert.ok(h.$("ed_name"), "Add Tank opens with Pro / on the dashboard");
  }
  // Money: free shows this year only, with a Pro button; Pro has the year picker
  {
    const Y = String(new Date().getFullYear()), P = String(+Y - 1);
    const lg = (id, d) => rec(id, { id, tankId: "t1", type: "sale", what: "Neon", count: 1, cat: "Fish", sortKey: 1, ...d });
    const log = [lg("s1", { price: 10, date: `${Y}-01-02` }), lg("s0", { price: 40, date: `${P}-06-02` })];
    const h = await boot({ tanks: [T(1)], log }, { ...gate, pro: false });
    h.$("moneyopen").click(); await tick();
    h.R.querySelector('[data-mper="thisYear"]').click(); await tick();
    const sum = (hh) => hh.R.querySelector(".msum").textContent.replace(/\s+/g, "");
    assert.ok(!h.$("moneypro") && sum(h) === "In$10Spent$0Net+$10", sum(h));
    assert.ok([...h.$("mpyear").options].some((o) => o.textContent === `${P} (Pro)`), "free: past years marked Pro");
    h.R.querySelector('[data-mper="lastYear"]').click(); await tick();
    assert.ok(h.$("moneypro") && !h.R.querySelector(".msum"), "free: last year's totals are Pro");
    h.R.querySelector('[data-mtab="sales"]').click(); await tick();
    assert.ok(h.R.querySelector(".modal").textContent.includes("$40") && h.R.querySelector("#ov [data-mentry]"), "an old entry is still listed, so it can be edited or deleted");
    const h2 = await boot({ tanks: [T(1)], log }, { ...gate, pro: true });
    h2.$("moneyopen").click(); await tick(); h2.R.querySelector('[data-mper="lastYear"]').click(); await tick();
    assert.ok(!h2.$("moneypro") && sum(h2) === "In$40Spent$0Net+$40", "Pro: last year's totals");
  }
  console.log("test62 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
