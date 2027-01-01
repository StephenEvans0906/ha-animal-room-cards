// Review fixes (test117): 1 a rename in Money never moves livestock between rows; 2 Edit Tank's toast keeps the logged
// clean when a count changed too; 3 unnamed rows last in both sort directions; 4 last year marked (Pro) in January for free
// users; 5 January's last-year note counts fees in Spent; 6 the tile's whole-dollar Net = whole In − whole Spent; 7 the
// open orders list matches the count (unpriced too); 8 a row other entries count on is renamed only when picked, with a
// warning; 9 no second Arrived; 10 an arrival asks about a near-name row; 11 a failed tank save logs no clean; 12 fees more
// than the price asked once; 13 order buttons name the order.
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

let n = 0;
const L = (d) => { n++; return rec(`e ${n}`, { id: `x${n}`, sortKey: Date.parse(d.date) + n, ...d }); };
const logs = (h) => h.st.lists.log.map((x) => P(x.description));
const tankOf = (h, id) => h.st.lists.tanks.map((x) => P(x.description)).find((t) => t.id === id);
const rowsOf = (h, id) => (tankOf(h, id).livestock || []).map((x) => `${x.name}=${x.count}`).join(", ");
const openTank = async (h, name) => { [...h.R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); };
const setup = async (tanks, steps) => {
  // the same fixed clock boot() uses, so entries are not dated by the real calendar (which crossed into 2027)
  { const ND = global.__realDate || (global.__realDate = global.Date), fixed = new ND("2026-12-21T12:00:00").getTime(), n0 = ND.now();
    global.Date = class extends ND { constructor(...a) { if (a.length) super(...a); else super(fixed + ND.now() - n0); } static now() { return fixed + ND.now() - n0; } }; }
  const st = await new Store(memoryBackend({})).load(); st.lists.tanks = tanks; st.lists.log = []; await st.saveList("tanks"); await st.saveList("log");
  for (const a of steps) { const r = await FishLogic.runScript(st, "fish_log", a); assert.ok(r.ok, J(r)); }
  return { tanks: st.lists.tanks, log: st.lists.log };
};

(async () => {
  // ---------- 1. Money rename: only the name; the entry stays on its row (also when a row has the new name) ----------
  for (const other of [false, true]) {
    const T = rec("Big", { id: "big", name: "Big", group: "Fish", wcDays: 0, livestock: [{ name: "Neon", count: 10 }, ...(other ? [{ name: "Neon Tetra", count: 4 }] : [])], equipmentList: [] });
    const l = await setup([T], [{ tank: "big", type: "added", what: "Neon", count: 3, price: 6, extra: { cat: "Fish" } }]);
    const h = await boot(l);
    const before = rowsOf(h, "big");
    await h.tap("#moneyopen"); await h.tap('[data-mtab="item"]'); h.R.querySelector('[data-mgrp="neon"]').click(); await tick();
    await h.tap('[data-mrename="neon"]'); h.$("mrnto").value = "Neon Tetra"; await h.tap("#mrnnext"); await h.tap("#mrngo"); await tick(300);
    assert.strictEqual(h.last(), "✅ Renamed 1 Entry To Neon Tetra");
    assert.strictEqual(rowsOf(h, "big"), before, "no animals moved");
    const e = logs(h).find((d) => d.type === "added");
    assert.deepStrictEqual([e.what, e.row, e.into], ["Neon Tetra", "Neon", undefined], "the name changes, its row doesn't, nothing extra saved");
  }
  // ---------- 2. Edit Tank: a logged clean and a count in one save: both in the toast ----------
  {
    const T = rec("Axolotl", { id: "ax", name: "Axolotl", group: "Amphibian", wcDays: 0, livestock: [{ name: "Axo", count: 2 }], equipmentList: [{ name: "FX4", kind: "canister", every: 60, last: "2026-11-27" }] });
    const h = await boot({ tanks: [T] });
    await openTank(h, "Axolotl"); h.$("editbtn").click(); await tick();
    h.R.querySelector("#rows_gear .erow .r-last").value = "2026-12-20";
    h.R.querySelector("#rows_ls .erow .r-count").value = "3";
    h.$("edsave").click(); await tick(300);
    assert.strictEqual(h.last(), "✅ Saved Axolotl · Logged: FX4 Cleaned (Dec 20) · Count Logged");
    const f = logs(h).find((d) => d.type === "filter");
    assert.deepStrictEqual(f.fx.gear, { FX4: "2026-11-27" }, "the clean still records the date it replaced");
    assert.strictEqual(tankOf(h, "ax").equipmentList[0].last, "2026-12-20");
  }
  // ---------- 11. a failed tank save logs no clean ----------
  {
    const T = rec("Axolotl", { id: "ax", name: "Axolotl", group: "Amphibian", wcDays: 0, livestock: [], equipmentList: [{ name: "FX4", kind: "canister", every: 60, last: "2026-11-27" }] });
    const h = await boot({ tanks: [T] });
    const real = h.card._script.bind(h.card);
    h.card._script = (svc, data) => (svc === "fish_tank_update" ? Promise.resolve({ ok: false, error: "Offline" }) : real(svc, data));
    await openTank(h, "Axolotl"); h.$("editbtn").click(); await tick();
    h.R.querySelector("#rows_gear .erow .r-last").value = "2026-12-20";
    h.$("edsave").click(); await tick(300);
    assert.strictEqual(h.last(), "⚠️ Not Saved: Offline");
    assert.ok(!logs(h).some((d) => d.type === "filter"), "nothing logged");
  }
  // ---------- 3. sorting by name: an unnamed row stays last both ways ----------
  {
    const h = await boot({ tanks: [] });
    const rows = [{ key: "", name: "", in: 5 }, { key: "a", name: "Apple", in: 1 }, { key: "b", name: "Bob", in: 2 }];
    assert.deepStrictEqual(h.M.sortRows(rows, "name", "asc").map((r) => r.name || "-"), ["Apple", "Bob", "-"]);
    assert.deepStrictEqual(h.M.sortRows(rows, "name", "desc").map((r) => r.name || "-"), ["Bob", "Apple", "-"]);
  }
  // ---------- 4 + 6. January, Siphon Free: last year is (Pro) in the picker and opens locked; the tile's whole Net ----------
  {
    const T = rec("Rack A", { id: "ra", name: "Rack A", group: "Shrimp", livestock: [] });
    const log = [L({ type: "sale", date: "2026-12-10", tankId: "ra", what: "Cherry", count: 5, price: 40, cat: "Shrimp" }), L({ type: "expense", date: "2027-01-05", tankId: "ra", what: "Food", price: 2.5, cat: "Food" })];
    const h = await boot({ tanks: [T], log }, { now: "2027-01-10T12:00:00", pro: false, gate: true });
    // tile: This Month In $0, Spent $2.50 → whole: $0, $3, Net −$3 (not −$2: halves away from 0, whole In − whole Spent)
    const w = [...h.$("moneyopen").querySelectorAll(".mt-w")].map((x) => x.textContent);
    assert.deepStrictEqual(w.slice(0, 3), ["$0", "$3", "−$3"], J(w));
    await h.tap("#moneyopen"); await h.tap("#mperbtn");
    assert.strictEqual([...h.$("mpyear").options].find((o) => o.value === "2026").textContent, "2026 (Pro)");
    h.set("mpyear", "2026"); await tick();
    assert.ok(h.$("moneypro") && h.sum() === null, "the whole of last year is Pro");
    await h.tap("#mperbtn"); await h.tap('[data-mper="lastMonth"]'); assert.ok(h.sum(), "Last Month (December) is free");
  }
  // ---------- 5. January's "Last Year" note: Spent includes the fees ----------
  {
    const T = rec("Rack A", { id: "ra", name: "Rack A", group: "Shrimp", livestock: [] });
    const log = [L({ type: "sale", date: "2026-11-10", tankId: "ra", what: "Cherry", count: 5, price: 100, fee: 10, cat: "Shrimp" }), L({ type: "expense", date: "2026-06-05", tankId: "ra", what: "Food", price: 20, cat: "Food" })];
    const h = await boot({ tanks: [T], log }, { now: "2027-01-10T12:00:00" });
    assert.ok(sq(h.R.textContent).includes("Last Year (2026): $100 In · $30 Spent"), sq(h.$("moneyopen").textContent));
  }
  // ---------- 7 + 13. open orders: the count and the list agree (an unpriced order too); buttons name the order ----------
  {
    const T = rec("Rack A", { id: "ra", name: "Rack A", group: "Shrimp", livestock: [{ name: "Fire Red", count: 10 }] });
    const log = [L({ type: "expense", date: "2026-12-10", tankId: "ra", what: "Blue Jelly Shrimp", count: 20, price: 60, cat: "Shrimp", order: "open" }),
      L({ type: "expense", date: "2026-12-12", tankId: "ra", what: "Amano", count: 5, cat: "Shrimp", order: "open" })];
    const h = await boot({ tanks: [T], log });
    assert.ok(sq(h.R.querySelector(".head").textContent).includes("📦 2 On Order"));
    await h.tap("#ordersopen");
    const items = [...h.R.querySelectorAll("#ov [data-mentry]")].map((x) => sq(x.textContent));
    assert.strictEqual(items.length, 2, J(items)); assert.ok(items.some((x) => x.includes("Amano") && x.includes("No Price")), J(items));
    h.$("close").click(); await tick(); await openTank(h, "Rack A");
    const b = [...h.R.querySelectorAll("[data-oarrive]")].map((x) => x.getAttribute("aria-label"));
    assert.ok(b.includes("Arrived: 20 Blue Jelly Shrimp"), J(b));
    assert.ok([...h.R.querySelectorAll("[data-ocancel]")].some((x) => x.getAttribute("aria-label") === "Cancel Order: 20 Blue Jelly Shrimp"));
  }
  // ---------- 9. no second Arrived: an order with an Added logged for it counts as arrived even if its record says open ----------
  {
    const T = rec("Rack A", { id: "ra", name: "Rack A", group: "Shrimp", livestock: [{ name: "Fire Red", count: 50 }] });
    const ord = L({ type: "expense", date: "2026-12-10", tankId: "ra", what: "Fire Red", count: 40, price: 80, cat: "Shrimp", order: "open" });
    const oid = P(ord.description).id;
    const log = [ord, L({ type: "added", date: "2026-12-20", tankId: "ra", what: "Fire Red", count: 40, orderId: oid })];
    const h = await boot({ tanks: [T], log });
    assert.ok(!sq(h.R.querySelector(".head").textContent).includes("On Order"), "not counted as on order");
    await openTank(h, "Rack A"); assert.ok(!h.R.querySelector("[data-oarrive]"), "no Arrived button");
    // straight to the rule (an open form from before the sync)
    h.card._state.arrive = ord.uid; await h.card._arrive(ord.uid); await tick();
    assert.ok(/^⚠️ Already Marked Arrived On /.test(h.last()), h.last());
    assert.strictEqual(logs(h).filter((d) => d.type === "added").length, 1, "not added twice");
  }
  // ---------- 10. an arrival asks about a near-name row ----------
  {
    const T = rec("Rack A", { id: "ra", name: "Rack A", group: "Shrimp", livestock: [{ name: "Fire Red Shrimp", count: 10 }] });
    const log = [L({ type: "expense", date: "2026-12-10", tankId: "ra", what: "Fire Rd Shrimp", count: 5, price: 20, cat: "Shrimp", order: "open" })];
    const h = await boot({ tanks: [T], log });
    await openTank(h, "Rack A"); await h.tap("[data-oarrive]"); await h.tap("#arrsave"); await tick(150);
    assert.ok(h.$("dym") && /Did You Mean Fire Red Shrimp\?/.test(h.$("dym").textContent), "asked");
    assert.ok(!logs(h).some((d) => d.type === "added"), "nothing logged yet");
    await h.tap("#dym_yes"); await tick(250);
    assert.strictEqual(rowsOf(h, "ra"), "Fire Red Shrimp=15", "added to the row picked");
  }
  // ---------- 8. a row other entries count on: kept by default; Rename only picked, with a warning ----------
  {
    const T = rec("A", { id: "a", name: "A", group: "Fish", livestock: [{ name: "Guppy", count: 4 }] });
    const l = await setup([T], [{ tank: "a", type: "added", what: "Neon", count: 5, as_new: true, date: "2026-12-01" }, { tank: "a", type: "loss", what: "Neon", count: 2, date: "2026-12-05" }]);
    const id = P(l.log[0].description).id;
    const info = FishLogic.editRowInfo(l, { id, what: "Cardinal" });
    assert.strictEqual(info.def, "Neon", "kept on its row by default");
    assert.strictEqual(info.opts[0][1], "Rename This Row To Cardinal · Also Renames 1 Other Entry's Row");
    const h = await boot(l); h.w.FishLogic = FishLogic; // (the app and the dashboard have it; the Row picker uses it)
    await openTank(h, "A"); h.R.querySelector(`[data-editlog="${l.log[0].uid}"]`).click(); await tick();
    h.set("le_what", "Cardinal", "input"); assert.strictEqual(h.$("le_into").value, "Neon");
    h.$("lesave").click(); await tick(200);
    assert.strictEqual(rowsOf(h, "a"), "Guppy=4, Neon=3", "nothing renamed or moved");
  }
  // ---------- 12. fees more than the price: asked once, a second Save keeps them ----------
  {
    const T = rec("Rack A", { id: "ra", name: "Rack A", group: "Shrimp", livestock: [] });
    const h = await boot({ tanks: [T] });
    await h.tap("#saleopen");
    h.$("swhat").value = "Moss"; h.$("sprice").value = "5"; h.$("sfee").value = "9";
    await h.tap("#ssave"); await tick(100);
    assert.ok(h.$("sfeewarn") && /Fees more than the price\?/.test(h.$("sfeewarn").textContent), "said beside the box");
    assert.ok(!logs(h).some((d) => d.type === "sale"), "not saved yet");
    await h.tap("#ssave"); await tick(150);
    const d = logs(h).find((x) => x.type === "sale"); assert.ok(d && d.fee === 9 && d.price === 5, J(d));
  }
  assert.ok(/test117/.test(read("AGENTS.md")));
  console.log("test117 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
