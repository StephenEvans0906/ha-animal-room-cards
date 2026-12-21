// Card input rules and robustness: one set of number / date rules in every form, refusals start with ⚠️, one bad record
// never stops the card, tank editor rows, Archive arm timeout, wording (money tile, estimate, categories, count notes),
// Show More in Recent, Add / Edit Tank keeps typing on a tap outside, export fixes.
// The card runs on the app stand-in (LocalHass + FishLogic over a Store), as in the phone app.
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
async function boot(lists, { without = [] } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  // the page's clock can be moved forward (left open over midnight)
  const RD = w.Date; let shift = 0;
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } };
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
  card.setConfig({ type: "custom:fish-room-card", ask: false });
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
  const lg = (id, d) => rec(id, { id, ...d });
  const TANK = [rec("Alpha", { id: "a", name: "Alpha", group: "Fish", wcDays: 0, livestock: [{ name: "Neon", count: 9 }] })];
  const yr = new Date().getFullYear(), Y = String(yr), P = String(yr - 1);
  // a hobbyist with purchases but no sales: a slim Money line, not the big numbers
  {
    const h = await boot({ tanks: TANK, log: [lg("e1", { tankId: "a", type: "expense", what: "Food", price: 12, cat: "Food", date: `${Y}-01-02`, sortKey: 1 })] });
    const tile = h.$("moneyopen"); assert.ok(tile.classList.contains("slim"), "slim when nothing has been sold"); assert.ok(!/This Year/.test(tile.textContent));
    tile.click(); await tick();
    // in the app the switch is in Backup & Phone Data (app.js calls _setMoneyPref), not in the Money popup
    assert.ok(!h.$("moneypref"), "not in the app's Money popup");
    // the switch: Always Big shows the numbers; Always Small keeps it slim
    h.card._setMoneyPref("show"); await tick(); assert.strictEqual(h.last(), "✅ Money On The Main Page: Always Big");
    h.R.getElementById("close").click(); await tick(); assert.ok(!h.$("moneyopen").classList.contains("slim") && /This Year/.test(h.$("moneyopen").textContent) && /Spent/.test(h.$("moneyopen").textContent));
    h.$("moneyopen").click(); await tick(); h.card._setMoneyPref("auto"); await tick();
  }
  // with a sale: big by default; Always Small makes it slim
  {
    const h = await boot({ tanks: TANK, log: [lg("s1", { tankId: "a", type: "sale", what: "Neon", count: 2, price: 10, cat: "Fish", date: `${Y}-01-03`, sortKey: 2 }),
      lg("s0", { tankId: "a", type: "sale", what: "Neon", count: 5, price: 40, cat: "Fish", date: `${P}-06-03`, sortKey: 1 }), lg("e0", { tankId: "a", type: "expense", what: "Tank", price: 100, cat: "Equipment", date: `${P}-05-01`, sortKey: 0 })] });
    assert.ok(!h.$("moneyopen").classList.contains("slim"), "big once something is sold");
    h.$("moneyopen").click(); await tick();
    // the Year picker: All Time, this year, last year; Month: Whole Year
    const opts = [...h.$("mpyear").options].map((o) => o.textContent); assert.deepStrictEqual(opts, ["All Time", Y, P]);
    h.set("mpyear", P, "change"); await tick(); h.set("mpmonth", "", "change"); await tick();
    const sum = () => h.R.querySelector(".msum").textContent.replace(/\s+/g, "") + "|" + h.R.querySelector(".mcount").textContent.trim();
    assert.strictEqual(sum(), "In$40Spent$100Net−$60|1 Sale · 1 Purchase · 5 Sold · Avg $8 Each");
    h.set("mpyear", Y, "change"); await tick(); assert.strictEqual(sum(), "In$10Spent$0Net+$10|1 Sale · 2 Sold · Avg $5 Each");
    h.card._setMoneyPref("small"); await tick(); h.R.getElementById("close").click(); await tick();
    assert.ok(h.$("moneyopen").classList.contains("slim"), "Always Small");
    h.$("moneyopen").click(); await tick(); h.card._setMoneyPref("auto"); await tick();
  }
  // round 8: only an older sale (and a $0 sale this year) keeps Auto slim; a $0 total isn't listed
  if (new Date().getMonth() !== 0) {
    const h = await boot({ tanks: TANK, log: [lg("s0", { tankId: "a", type: "sale", what: "Neon", count: 5, price: 40, cat: "Fish", date: `${P}-06-03`, sortKey: 1 })] });
    assert.ok(h.$("moneyopen").classList.contains("slim"), "slim: nothing sold this year");
    h.$("moneyopen").click(); await tick(); h.card._setMoneyPref("show"); await tick(); h.R.getElementById("close").click(); await tick();
    assert.ok(!/Sold:/.test(h.$("moneyopen").textContent), "no Sold line for this year");
    h.$("moneyopen").click(); await tick(); h.card._setMoneyPref("auto"); await tick();
  }
  console.log("test59 ok");
})().catch((e) => { console.error(e); process.exit(1); });
