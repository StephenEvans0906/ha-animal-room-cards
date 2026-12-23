// Edit Tank logs a Filter Clean (test111): a filter's Last Cleaned (new box on each equipment row) moved later, or set
// where there was none, is logged as a Filter Clean for just that piece on that date (fx records the date it replaced).
// No entry for an earlier, cleared or same date, a new piece, a piece with no schedule, or when that piece has one that day.
// Any scheduled piece counts (a chiller too), logged with its word (act: "Cleaned", "Refilled"…; test114).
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

const EQ = () => [{ name: "FX4", kind: "canister", every: 60, last: "2026-11-27" }, { name: "Sponge", kind: "sponge", every: 90 }, { name: "Inline Chiller", kind: "chiller", every: 90, last: "2026-11-18" }];
const tank = (eq) => rec("Axolotl", { id: "ax", name: "Axolotl", group: "Amphibian", wcDays: 0, livestock: [], equipmentList: eq || EQ() });
const logs = (h) => h.st.lists.log.map((x) => P(x.description));
const gear = (h) => Object.fromEntries((P(h.st.lists.tanks[0].description).equipmentList || []).map((g) => [g.name, g.last]));
const edit = async (h, set) => {
  if (!h.$("ov")) { h.R.querySelector("[data-open]").click(); await tick(); }
  h.$("editbtn").click(); await tick();
  const rows = [...h.R.querySelectorAll('#rows_gear .erow')];
  for (const [name, v] of Object.entries(set)) {
    let row = rows.find((r) => r.querySelector(".r-name").value === name);
    if (!row) { h.R.querySelector("[data-addrow='gear']").click(); row = h.R.querySelector("#rows_gear .erow:last-child"); row.querySelector(".r-name").value = name; row.querySelector(".r-kind").value = "canister"; }
    row.querySelector(".r-last").value = v;
  }
  h.$("edsave").click(); await tick(250);
};

(async () => {
  // later: a Filter Clean for just that piece, on that date
  {
    const h = await boot({ tanks: [tank()] });
    h.R.querySelector("[data-open]").click(); await tick(); h.$("editbtn").click(); await tick();
    const box = h.R.querySelector('#rows_gear .erow .r-last'); assert.ok(box && box.type === "date" && box.value === "2026-11-27", "Last Cleaned shows");
    h.$("close").click(); await tick();
    await edit(h, { FX4: "2026-12-20" });
    assert.strictEqual(h.last(), "✅ Saved Axolotl · Logged: FX4 Cleaned (Dec 20)");
    const f = logs(h).filter((d) => d.type === "filter");
    assert.strictEqual(f.length, 1); assert.deepStrictEqual([f[0].what, f[0].date, f[0].tankId], ["FX4", "2026-12-20", "ax"]);
    assert.deepStrictEqual(f[0].fx.gear, { FX4: "2026-11-27" }, "only FX4, with the date it replaced");
    assert.deepStrictEqual(gear(h), { FX4: "2026-12-20", Sponge: undefined, "Inline Chiller": "2026-11-18" }, "the other pieces keep their dates");
    // Status and Recent agree
    assert.ok(/Last Filter CleanSun, Dec 20 · FX4/.test(sq(h.R.querySelector("#ov").textContent)));
    assert.ok([...h.R.querySelectorAll("#ov .logline")].some((x) => /Cleaned FX4/.test(x.textContent)));
    // set where there was none (the sponge): logged; the same date again: nothing new
    await edit(h, { Sponge: "2026-12-19" });
    assert.ok(/Logged: Sponge Cleaned \(Dec 19\)/.test(h.last()), h.last());
    await edit(h, { FX4: "2026-12-20", Sponge: "2026-12-19" }); assert.strictEqual(h.last(), "No Changes");
    assert.strictEqual(logs(h).filter((d) => d.type === "filter").length, 2);
  }
  // earlier, cleared: a correction, no entry
  {
    const h = await boot({ tanks: [tank()] });
    await edit(h, { FX4: "2026-11-01" }); assert.strictEqual(h.last(), "✅ Saved Axolotl"); assert.strictEqual(gear(h).FX4, "2026-11-01");
    await edit(h, { FX4: "" }); assert.strictEqual(h.last(), "✅ Saved Axolotl"); assert.strictEqual(gear(h).FX4, undefined);
    assert.ok(!logs(h).some((d) => d.type === "filter"));
  }
  // a chiller (scheduled) is logged too; a piece with no schedule, a new piece: the date only
  {
    const h = await boot({ tanks: [tank()] });
    await edit(h, { "Inline Chiller": "2026-12-20" }); assert.strictEqual(h.last(), "✅ Saved Axolotl · Logged: Inline Chiller Cleaned (Dec 20)"); assert.strictEqual(gear(h)["Inline Chiller"], "2026-12-20");
    assert.strictEqual(logs(h).filter((d) => d.type === "filter").length, 1); h.st.lists.log = []; await h.st.saveList("log");
  }
  {
    const h = await boot({ tanks: [tank([{ name: "Heater", kind: "heater", every: 0, last: "2026-11-01" }])] });
    await edit(h, { Heater: "2026-12-20" }); assert.strictEqual(h.last(), "✅ Saved Axolotl"); assert.strictEqual(gear(h).Heater, "2026-12-20");
    await edit(h, { "New Sponge": "2026-12-18" }); assert.strictEqual(h.last(), "✅ Saved Axolotl"); assert.strictEqual(gear(h)["New Sponge"], "2026-12-18");
    assert.ok(!logs(h).some((d) => d.type === "filter"));
  }
  // already logged that day: not twice
  {
    const h = await boot({ tanks: [tank()], log: [rec("f", { id: "f1", type: "filter", tankId: "ax", what: "fx4", date: "2026-12-20", sortKey: Date.parse("2026-12-20") })] });
    await edit(h, { FX4: "2026-12-20" }); assert.strictEqual(h.last(), "✅ Saved Axolotl");
    assert.strictEqual(logs(h).filter((d) => d.type === "filter").length, 1);
  }
  // the clean can't be logged: the tank is still saved
  {
    const h = await boot({ tanks: [tank()] });
    const real = h.card._script.bind(h.card);
    h.card._script = async (n, d) => (n === "fish_log" && d.type === "filter" ? { ok: false, error: "Offline" } : real(n, d));
    await edit(h, { FX4: "2026-12-20" });
    assert.strictEqual(h.last(), "✅ Saved Axolotl · ⚠️ Not Logged: FX4 Cleaned (Dec 20)"); assert.strictEqual(gear(h).FX4, "2026-12-20");
    // a future date is refused
    await edit(h, { FX4: "2026-12-30" }); assert.ok(/^⚠️/.test(h.last()), h.last());
  }
  assert.ok(/test111/.test(read("AGENTS.md")));
  console.log("test111 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
