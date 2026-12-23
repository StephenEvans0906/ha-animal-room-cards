// Parent review of Stephen's data (2026-12-23): names in quotes are capitalized ("R. Macrandra 'mini Butterfly'" ->
// 'Mini Butterfly'), never lowercased ("ZY-6000BP", "CO2", "FX6" kept); equipment names show capitalized in the tank
// popup even when typed lower case before; a piece's clean stamp (fat["equipmentList:<name>"]) still counts after Edit
// Tank capitalizes the name.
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
const logs = (h) => h.st.lists.log.map((x) => P(x.description));
const tankRec = (h, k = 0) => P(h.st.lists.tanks[k].description);
const piece = (h, n) => (tankRec(h).equipmentList || []).find((g) => g.name === n);

const open = async (h) => { if (!h.$("ov")) { h.R.querySelector("[data-open]").click(); await tick(); } };
(async () => {
  // 1. the three copies of titleName (card, FishLogic, importer) capitalize after an opening quote, never lowercase
  const src = (f) => { const m = /const titleName = \(x\) => .*;/.exec(read(f)); assert.ok(m, f); return m[0]; };
  for (const f of ["cards/animal-room-cards.js", "app/www/fishlogic.js", "app/www/importer.js"]) {
    const tn = new Function("str", src(f).replace("const titleName = ", "return "))((x) => (x == null ? "" : String(x)));
    assert.strictEqual(tn("R. macrandra 'mini butterfly'"), "R. Macrandra 'Mini Butterfly'", f);
    assert.strictEqual(tn("ludwigia \u2018super red\u2019"), "Ludwigia \u2018Super Red\u2019", f + " curly quotes");
    assert.strictEqual(tn('anubias "petite"'), 'Anubias "Petite"', f + " double quotes");
    assert.strictEqual(tn("ZY-6000BP CO2 FX6 AR"), "ZY-6000BP CO2 FX6 AR", f + " capitals kept");
    assert.strictEqual(tn("bob's tank"), "Bob's Tank", f + " an apostrophe inside a word is not a quote");
  }
  assert.strictEqual(FishLogic.titleName("rotala 'h'ra'"), "Rotala 'H'ra'");
  // 2. the tank popup shows equipment names capitalized; the clean stamp counts whatever the capitals
  const eq = [{ name: "sponge filter", kind: "sponge", every: 14, last: "2026-12-10" }, { name: "Drop checker", kind: "other" }];
  const h = await boot({ tanks: [rec("Planted", { id: "pl", name: "Planted", group: "Fish", wcDays: 0, started: "2026-01-01", livestock: [], equipmentList: eq, fat: { "equipmentList:Sponge Filter": Date.parse("2026-12-11T12:00:00") } })],
    log: [rec("Filter", { id: "l1", type: "filter", tankId: "pl", what: "sponge filter", date: "2026-12-12", ts: Date.parse("2026-12-09T12:00:00"), sortKey: Date.parse("2026-12-12T12:00:00") })] });
  await open(h);
  const names = [...h.R.querySelectorAll(".kv.gear > span:first-child")].map((e) => sq(e.firstChild.textContent));
  assert.deepStrictEqual(names, ["Sponge Filter", "Drop Checker"], "shown capitalized: " + names);
  const gearSrc = /const gearStamp = .*;/.exec(read("cards/animal-room-cards.js"))[0];
  const gs = new Function(gearSrc.replace("const gearStamp = ", "return "))();
  assert.strictEqual(gs({ "equipmentList:Sponge Filter": 5 }, "sponge filter"), 5, "found case-blind");
  assert.strictEqual(gs({ "equipmentList:sponge filter": 7 }, "sponge filter"), 7, "exact");
  assert.strictEqual(gs({ "equipmentList:Other": 7 }, "sponge filter"), 0, "another piece's stamp doesn't count");
  assert.strictEqual(gs(null, "x"), 0);
  // an entry logged (Dec 9) before the piece's date was last set (the stamp, Dec 11, saved under the capitalized name)
  // is already in that date: Last Filter Clean stays the piece's Dec 10, not the entry's Dec 12
  const lf = /Last Filter Clean(.{0,30})/.exec(h.ov())[1];
  assert.ok(lf.includes("Dec 10") && !lf.includes("Dec 12"), "the stamp still counts: " + lf);
  console.log("test432 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
