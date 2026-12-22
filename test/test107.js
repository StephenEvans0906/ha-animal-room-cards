// Online orders (test107): a Fish purchase "Not Arrived Yet" logs the money now as an open order (order: "open"); the tank
// tile, tank popup and header show it; Arrived logs an Added (orderId) and, for any dead, a Loss, then marks the order
// arrived (arrived, alive, doa); Cancel Order; Money's subline and Need A Look; deleting the arrival reopens the order.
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

const tank = (lv) => rec("Rack A", { id: "ra", name: "Rack A", group: "Shrimp", livestock: lv || [{ name: "Fire Red", count: 10 }] });
let n = 0;
const L = (d) => { n++; return rec(`e ${n}`, { id: `x${n}`, sortKey: Date.parse(d.date) + n, ...d }); };
const order = (date, extra = {}) => L({ type: "expense", date, tankId: "ra", what: "Fire Red", count: 40, price: 80, cat: "Shrimp", order: "open", seller: "Shrimp Co", platform: "eBay", ...extra });
const logs = (h) => h.st.lists.log.map((x) => P(x.description));
const row = (h, name) => ((h.st.lists.tanks.map((x) => P(x.description)).find((t) => t.id === "ra").livestock || []).find((x) => x.name === name) || {}).count;
const openTank = async (h) => { [...h.R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes("Rack A")).click(); await tick(); };

(async () => {
  // ---------- 1. the Purchase form: Not Arrived Yet ----------
  {
    const h = await boot({ tanks: [tank()] });
    await h.tap("#buyopen");
    h.set("bfor", ""); await tick(); assert.ok(!h.$("border"), "no box without a tank (the only tank is picked at first)");
    h.set("bfor", "ra"); await tick();
    assert.ok(h.$("border") && !h.$("border").checked, "off by default");
    assert.strictEqual(sq(h.$("blivenote").textContent), "Adds to this tank's livestock count.");
    assert.strictEqual(sq(h.$("border").closest("label").textContent), "Not Arrived Yet (Online Order)");
    h.$("border").checked = true; h.$("border").dispatchEvent(new h.w.Event("change"));
    assert.strictEqual(sq(h.$("blivenote").textContent), "Counts the money now; adds to the tank when you mark it arrived.");
    h.set("bwhat_sel", "Fire Red"); await tick();
    assert.ok(h.$("border").checked, "kept through a redraw");
    h.$("bqty").value = "40"; h.$("bprice").value = "80"; h.$("bseller").value = "Shrimp Co";
    await h.tap("#bsave"); await tick(150);
    assert.ok(/Logged/.test(h.last()) && /On Order/.test(h.last()), h.last());
    const e = logs(h).find((d) => d.what === "Fire Red");
    assert.deepStrictEqual([e.type, e.tankId, e.count, e.price, e.cat, e.order, e.seller], ["expense", "ra", 40, 80, "Shrimp", "open", "Shrimp Co"]);
    assert.strictEqual(row(h, "Fire Red"), 10, "the tank's count is unchanged");
    const m = h.card._model().money; assert.strictEqual(h.M.totals(m.moneySales, m.moneySpends, { k: "month", a: "2026-12" }).spent, 80, "the money counts now");
    // not ticked: as before (an Added that counts at once)
    await h.tap("#buyopen"); h.set("bfor", "ra"); await tick(); h.set("bwhat_sel", "Fire Red"); await tick();
    assert.ok(!h.$("border").checked, "starts off again");
    h.$("bqty").value = "5"; h.$("bprice").value = "10"; await h.tap("#bsave"); await tick(150);
    assert.strictEqual(row(h, "Fire Red"), 15);
  }

  // ---------- 2. the reminders: tile, tank popup, header ----------
  {
    const h = await boot({ tanks: [tank()], log: [order("2026-12-01")] });
    const tile = [...h.R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes("Rack A"));
    assert.ok(sq(tile.textContent).includes("📦 On Order: 40 Fire Red (20d)"), "with its age past 14 days: " + sq(tile.textContent));
    assert.ok(sq(h.R.querySelector(".head").textContent).includes("📦 1 On Order"));
    await h.tap("#ordersopen");
    assert.ok(h.$("mordersclear"), "Money, showing the open orders");
    assert.strictEqual(h.R.querySelectorAll("#ov [data-mentry]").length, 1);
    assert.ok(sq(h.R.querySelector("#ov [data-mentry]").textContent).includes("📦 On Order"));
    await h.tap("#mordersclear"); assert.ok(!h.$("mordersclear"));
    h.$("close").click(); await tick();
    await openTank(h);
    const box = h.R.querySelector("#ov .morder");
    assert.ok(box && sq(box.textContent).includes("📦 40 Fire Red") && sq(box.textContent).includes("Ordered Dec 1 · From Shrimp Co · eBay · 20 Days"), box && sq(box.textContent));
    const h2 = await boot({ tanks: [tank()], log: [order("2026-12-15")] });
    assert.ok(/📦 On Order: 40 Fire Red(?! \()/.test(sq(h2.R.querySelector("[data-open]").textContent)), "no age under 15 days");
  }

  // ---------- 3. Arrived: an Added for the tank, a Loss for any dead, the order marked arrived ----------
  {
    const h = await boot({ tanks: [tank()], log: [order("2026-12-10")] });
    await openTank(h);
    await h.tap("[data-oarrive]");
    assert.strictEqual(h.$("arralive").value, "40"); assert.strictEqual(h.$("arrdoa").value, "0"); assert.strictEqual(h.$("arrdate").value, "2026-12-21");
    h.$("arralive").value = "38"; h.$("arralive").dispatchEvent(new h.w.Event("input")); assert.strictEqual(h.$("arrdoa").value, "2", "ordered − alive");
    h.$("arrnote").value = "Bag was cold";
    await h.tap("#arrsave"); await tick(250);
    assert.strictEqual(h.last(), "📦 Arrived: 38 Fire Red Added To Fire Red (2 DOA)");
    const all = logs(h), ord = all.find((d) => d.type === "expense");
    const add = all.find((d) => d.type === "added"), loss = all.find((d) => d.type === "loss");
    assert.deepStrictEqual([add.count, add.what, add.tankId, add.orderId, add.price, add.note], [40, "Fire Red", "ra", ord.id, undefined, "Bag was cold"]);
    assert.deepStrictEqual([loss.count, loss.note, loss.orderId], [2, "Dead On Arrival", ord.id]);
    assert.deepStrictEqual([ord.order, ord.arrived, ord.alive, ord.doa], ["arrived", "2026-12-21", 38, 2]); assert.ok(ord.updated > 1, "stamped");
    assert.strictEqual(row(h, "Fire Red"), 48, "10 + 38");
    assert.ok(!h.R.querySelector("#ov .morder"), "no longer on order");
    // its Money row; the details list the arrival
    h.$("close").click(); await tick(); await h.tap("#moneyopen"); await h.tap('[data-mview]:not([aria-selected="true"])');
    const r = h.R.querySelector("#ov [data-mentry]"); assert.ok(sq(r.textContent).includes("Arrived Dec 21 (2 DOA)"), sq(r.textContent));
    r.click(); await tick(); assert.ok(/Arrival: Added 40 \(Dec 21\) · Dead On Arrival 2 \(Dec 21\)/.test(sq(h.$("mentry").textContent)));
    // deleting the arrival's Added reopens the order (and takes the Dead On Arrival entry too)
    h.$("close").click(); await tick();
    const addItem = h.st.lists.log.find((x) => P(x.description).type === "added");
    await h.card._removeLog("todo.fish_log", addItem.uid, addItem.summary); await tick(250);
    assert.ok(/Order Reopened/.test(h.last()) && /Dead On Arrival Entry Too/.test(h.last()), h.last());
    const after = logs(h);
    assert.ok(!after.some((d) => d.type === "added" || d.type === "loss"));
    const ro = after.find((d) => d.type === "expense"); assert.strictEqual(ro.order, "open"); assert.ok(!("arrived" in ro) && !("alive" in ro) && !("doa" in ro));
    assert.strictEqual(row(h, "Fire Red"), 10, "back to 10");
  }

  // ---------- 3b. Arrived from Money, into a new row; a failed Added leaves the order open ----------
  {
    const h = await boot({ tanks: [tank([])], log: [order("2026-12-10")] });
    await h.tap("#moneyopen"); await h.tap('[data-mview]:not([aria-selected="true"])');
    await h.tap("#ov [data-mentry]"); assert.ok(h.$("mentry").querySelector("[data-oarrive]"), "Arrived in the order's details");
    const real = h.card._script.bind(h.card);
    h.card._script = async (name, data) => (name === "fish_log" && data.type === "added" ? { ok: false, error: "Offline" } : real(name, data));
    await h.tap("#mentry [data-oarrive]"); await h.tap("#arrsave"); await tick(200);
    assert.ok(/^⚠️/.test(h.last()) && /Offline/.test(h.last()), h.last()); assert.strictEqual(logs(h)[0].order, "open", "not marked arrived");
    h.card._script = real;
    await h.tap("#arrsave"); await tick(250);
    assert.strictEqual(h.last(), "📦 Arrived: 40 Fire Red Added To Fire Red"); assert.strictEqual(row(h, "Fire Red"), 40, "a new row");
    // more alive than none: nothing arrived is refused
    const h2 = await boot({ tanks: [tank()], log: [order("2026-12-10")] }); await openTank(h2); await h2.tap("[data-oarrive]");
    h2.$("arralive").value = "0"; h2.$("arrdoa").value = "0"; await h2.tap("#arrsave"); await tick(); assert.ok(/^⚠️/.test(h2.last()) && logs(h2).length === 1, h2.last());
    await h2.tap("#arrcancel"); assert.ok(!h2.$("arralive") && h2.R.querySelector("[data-oarrive]"));
  }

  // ---------- 4. Cancel Order (tap twice) ----------
  {
    const h = await boot({ tanks: [tank()], log: [order("2026-12-10")] });
    await openTank(h);
    await h.tap("[data-ocancel]"); assert.strictEqual(sq(h.R.querySelector("[data-ocancel]").textContent), "Tap Again To Cancel");
    h.card._tapTrusted = false; await h.tap("[data-ocancel]"); await tick(150);
    assert.strictEqual(h.last(), "Order Cancelled. The Payment Is Still Logged — Delete It If You Were Refunded.");
    assert.strictEqual(logs(h)[0].order, "cancelled"); assert.strictEqual(logs(h)[0].price, 80, "the money entry is kept");
    assert.ok(!h.R.querySelector("#ov .morder"));
    await h.tap("#close"); await h.tap("#moneyopen"); await h.tap('[data-mview]:not([aria-selected="true"])');
    assert.ok(sq(h.R.querySelector("#ov [data-mentry]").textContent).includes("Order Cancelled"));
  }

  // ---------- 5. Money: Need A Look for an order open over 30 days ----------
  {
    const h = await boot({ tanks: [tank()], log: [order("2026-11-16"), order("2026-12-15")] });
    await h.tap("#moneyopen"); await h.tap('[data-mper="all"]');
    assert.strictEqual(sq(h.$("mattn").textContent), "⚠️ 1 Needs A Look");
    await h.tap("#mattn"); const t = sq(h.R.querySelector("#ov [data-mentry]").textContent);
    assert.ok(t.includes("On Order 35 Days") && !t.includes("Missing"), t);
    assert.strictEqual(h.count(), "2 Purchases", "counts unchanged");
  }

  assert.ok(/test107/.test(read("AGENTS.md")) && /`orderId`/.test(read("AGENTS.md")) && /`doa`/.test(read("AGENTS.md")));
  console.log("test107 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
