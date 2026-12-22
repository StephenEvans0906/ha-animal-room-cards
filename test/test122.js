// Final review, Money (test122): the tile and summary never cut a number (exact / whole / short forms, layout steps
// measured after render); breakdowns add up (Not Recorded purchases); Bought leaves out open and cancelled orders; $0
// gifts out of Avg Each; one "No Tank"; the CSV's Status column and unpriced rows; Arrived refuses impossible values;
// the On Order view, locked and empty periods; Rename's Title Case; How Many 0; toast years; Spent colour.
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

async function boot(lists, { now = "2026-12-21T12:00:00", pro = null, gate = false, tile = null } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  const RD = w.Date, t0 = RD.now(), fixed = new RD(now).getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  // the same clock in Node too: the log rules (LocalHass + FishLogic) run here and date new entries by it
  const ND = global.__realDate || (global.__realDate = global.Date), n0 = ND.now();
  global.Date = class extends ND { constructor(...a) { if (a.length) super(...a); else super(fixed + ND.now() - n0); } static now() { return fixed + ND.now() - n0; } };
  if (pro !== null) w.SiphonPro = { active: pro };
  if (tile) w.localStorage.setItem("fishroom/pref.moneyTile", tile);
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
const TANKS = [rec("Rack A", { id: "ra", name: "Rack A", group: "Shrimp", wcDays: 0, livestock: [{ name: "Fire Red", count: 10 }], equipmentList: [] })];
const LOG = () => [
  L({ type: "sale", date: "2026-12-14", tankId: "ra", what: "Fire Red", count: 5, price: 50, buyer: "jamie", platform: "facebook", cat: "Shrimp" }),
  L({ type: "sale", date: "2026-12-12", tankId: null, what: "Moss", count: 4, price: 0, cat: "Plants" }),
  L({ type: "sale", date: "2026-12-11", tankId: null, what: "Java Fern", count: 1, cat: "Plants" }),
  L({ type: "expense", date: "2026-12-05", tankId: null, what: "Food", price: 12, cat: "Food", seller: "dan" }),
  L({ type: "expense", date: "2026-12-04", tankId: "ra", what: "Blue Bolt", count: 20, price: 60, cat: "Shrimp", order: "open" }),
  L({ type: "expense", date: "2026-12-03", tankId: "ra", what: "Orange Sakura", count: 10, price: 30, cat: "Shrimp", order: "cancelled" }),
  L({ type: "expense", date: "2026-12-02", tankId: "ra", what: "Heater", count: 2, price: 40, cat: "Equipment", platform: "ebay" }),
];

(async () => {
  // ---------- 1. the tile: exact / whole / short amounts, measured layout steps; the empty-state line ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() }, { tile: "show" });
    const M = h.M;
    assert.deepStrictEqual([M.shortMoney(999.4), M.shortMoney(1459.04), M.shortMoney(12408.1), M.shortMoney(-1396.54, true), M.shortMoney(2500000), M.shortMoney(0, true)], ["$999", "$1.5k", "$12.4k", "−$1.4k", "$2.5M", "$0"]);
    const html = h.card._moneyTileHtml({ sales: [{ date: "2026-12-01", price: 1459.04 }], spends: [] });
    assert.ok(html.includes('<span class="mt-x">$1,459.04</span><span class="mt-w">$1,459</span><span class="mt-s">$1.5k</span>'), "three forms");
    const g = h.R.querySelector(".mt-grid"); assert.ok(/mtfa:[\d.]+ mtfb:[\d.]+ mtfd:[\d.]+ mtfe:[\d.]+/.test(g.dataset.fit), g.dataset.fit);
    // _moneyFit: each step on when the grid is narrower than its need in its own font's px (a phone's text size included)
    const W = h.w, gcs = W.getComputedStyle; let width = 1000, font = 16;
    Object.defineProperty(W.HTMLElement.prototype, "clientWidth", { configurable: true, get() { return width; } });
    W.getComputedStyle = (el) => ({ fontSize: `${font}px` });
    const steps = () => { h.card._moneyFit(); return ["mtfa", "mtfb", "mtfd", "mtfe"].filter((c) => h.R.querySelector(".mt-grid").classList.contains(c)); };
    assert.deepStrictEqual(steps(), [], "wide: nothing changes");
    const need = Object.fromEntries(g.dataset.fit.split(" ").map((t) => t.split(":")));
    width = Math.floor(+need.mtfb * 16) - 1; assert.deepStrictEqual(steps(), ["mtfa", "mtfb"]);
    font = 32; assert.deepStrictEqual(steps(), ["mtfa", "mtfb", "mtfd"], "the same width at 200% text: one amount a line");
    width = 10; assert.deepStrictEqual(steps(), ["mtfa", "mtfb", "mtfd", "mtfe"]);
    width = 0; assert.deepStrictEqual(steps(), [], "not laid out: left alone");
    delete W.HTMLElement.prototype.clientWidth; W.getComputedStyle = gcs;
    assert.ok(/Nothing Logged Yet/.test(h.card._moneyTileHtml({ sales: [], spends: [] })));
    // January: older entries but none this year
    const j = await boot({ tanks: TANKS, log: LOG() }, { now: "2027-01-10T12:00:00", tile: "show", pro: true });
    const foot = sq(j.R.querySelector(".mt-foot").textContent);
    assert.ok(foot.startsWith("Nothing Yet This Year") && !/No Purchases Or Sales/.test(foot), foot);
    assert.ok(/Nothing Yet This Year\s*Last Year \(2026\)/.test(foot), "above the Pro note: " + foot);
  }

  // ---------- 2. totals and breakdowns: Bought, Avg Each, Not Recorded, No Tank, tidy names ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    const m = h.card._model().money, T = h.M.totals(m.moneySales, m.moneySpends, { k: "month", a: "2026-12" });
    assert.strictEqual(T.bought, 2, "only the Heater: not the open or the cancelled order");
    assert.strictEqual(T.spent, 142, "Spent keeps both orders (the cancelled payment stays until deleted)");
    assert.strictEqual(T.avg, 10, "$50 / 5: the 4 free Moss left out of Avg Each");
    assert.ok(m.moneySales.concat(m.moneySpends).filter((e) => !e.item._d.tankId).every((e) => e.entity === "No Tank"), "one name for no tank");
    await h.tap("#moneyopen");
    for (const by of ["buyer", "platform", "entity", "cat"]) {
      await h.tap(`[data-mtab="${by}"]`);
      const rows = h.rows(), sum = (i) => rows.reduce((s, r) => s + (r[i] === "—" ? 0 : +r[i].replace(/[^\d.]/g, "")), 0);
      assert.strictEqual(sum(2), 142, `${by}: Spent rows add up: ${J(rows)}`);
      if (by === "buyer") assert.deepStrictEqual(rows.map((r) => r[0]), ["Jamie", "Dan", "Not Recorded"], "tidied, Not Recorded last");
      if (by === "platform") assert.deepStrictEqual(rows.map((r) => r[0]), ["Facebook", "eBay", "Not Recorded"]);
      if (by === "entity") assert.ok(rows.some((r) => r[0] === "No Tank") && !rows.some((r) => /General|\(No Tank\)/.test(r[0])), J(rows));
    }
    // rows and details show the tidied names; the stored data is untouched
    await h.tap('[data-mview="txn"]');
    const fr = [...h.R.querySelectorAll("#ov [data-mentry]")].find((x) => x.textContent.includes("Fire Red"));
    assert.ok(/To Jamie · Facebook/.test(sq(fr.textContent)), sq(fr.textContent));
    assert.strictEqual(logs(h).find((d) => d.what === "Fire Red").buyer, "jamie");
    assert.strictEqual(h.$("moneyq").placeholder, "Search");
    // month headings: one data-fit for all of them; the period label keeps "▾" with its last word
    assert.ok(/^mmf:[\d.]+$/.test(h.R.querySelector(".mtxl").dataset.fit));
    assert.strictEqual(h.R.querySelector("#mperbtn .mpertail").textContent, "2026");
    // the summary's comparisons wrap whole, under their own column
    assert.ok(h.R.querySelector(".msum").dataset.fit.startsWith("msfs:"));
  }

  // ---------- 3. the CSV: Status, unpriced rows, No Tank, tidy names ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    const csv = h.card._exportData("money", "2026-12").text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
    assert.strictEqual(csv[0], "Date,Kind,Tank,What,Qty,Amount $,Fee $,Category,Buyer,Platform,From,Status,Note");
    const row = (w) => csv.find((l) => l.split(",")[3] === w) || "";
    assert.strictEqual(row("Blue Bolt").split(",")[11], "On Order");
    assert.ok(row("Orange Sakura").includes(",30,") && row("Orange Sakura").split(",")[11] === "Cancelled", "a cancelled order stays, as in Spent");
    assert.strictEqual(row("Heater").split(",")[11], "");
    assert.ok(/^2026-12-11,Sale,No Tank,Java Fern,1,,/.test(row("Java Fern")), "no price: a blank Amount: " + row("Java Fern"));
    assert.ok(row("Fire Red").includes(",Jamie,Facebook,") && row("Food").includes(",Dan,") && row("Heater").includes(",eBay,"));
    assert.strictEqual(csv.length, 1 + 7, "every entry, as Transactions and Need A Look list them");
    const spent = csv.slice(1).filter((l) => /,Purchase,/.test(l)).reduce((s, l) => s + (+l.split(",")[5] || 0), 0);
    assert.strictEqual(spent, 142, "the CSV's purchases add up to Money's Spent");
  }

  // ---------- 4. Arrived refuses impossible values; a short shipment is fine ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#ordersopen");
    assert.ok(h.R.querySelector(".mordhead") && !h.R.querySelector(".msum") && !h.R.querySelector(".mchart") && !h.$("moneyexport"), "the open orders are a view of their own");
    assert.strictEqual(sq(h.R.querySelector(".mordtitle").textContent), "📦 On Order (1)");
    await h.tap("#ov [data-mentry]"); await h.tap("#mentry [data-oarrive]");
    const tryArr = async (date, alive, doa) => { h.$("arrdate").value = date; h.$("arralive").value = alive; h.$("arrdoa").value = doa; await h.tap("#arrsave"); await tick(150); return h.last(); };
    const n0 = logs(h).length;
    assert.ok(/Before The Order Date \(Dec 4\)/.test(await tryArr("2026-12-01", "20", "0")), h.last());
    assert.ok(/In The Future/.test(await tryArr("2026-12-22", "20", "0")), h.last());
    assert.ok(/\(250\) Is More Than The 20 Ordered/.test(await tryArr("2026-12-20", "200", "50")), h.last());
    assert.ok(/Negative/.test(await tryArr("2026-12-20", "-2", "0")), h.last());
    assert.strictEqual(logs(h).length, n0, "nothing logged");
    assert.ok(/Arrived: 15 Blue Bolt/.test(await tryArr("2026-12-20", "15", "2")), "17 of 20 is fine: " + h.last());
  }

  // ---------- 5. periods: locked, empty; Avg / Month decimals ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG().concat([L({ type: "expense", date: "2025-05-02", tankId: "ra", what: "Old Light", price: 20, cat: "Equipment" })]) }, { pro: false, gate: true });
    await h.tap("#moneyopen"); await h.tap('[data-mper="lastYear"]');
    assert.ok(h.$("moneypro") && !h.R.querySelector(".mbar"), "locked: the lock message, no empty chart");
    assert.ok(h.$("moneyexport"), "free users still export any year with entries");
    await h.tap('[data-mper="thisMonth"]'); await h.tap("#mprev");
    assert.strictEqual(h.label(), "November 2026");
    assert.ok(!h.$("moneyexport") && /Nothing Logged In November 2026/.test(h.R.querySelector("#ov").textContent), "nothing in it: no Export");
    await h.tap('[data-mper="thisYear"]');
    assert.ok(/^Avg [+−]\$[\d,]+\/Month/.test(sq(h.R.querySelector(".mmonthly").textContent)), "whole dollars, as the summary: " + sq(h.R.querySelector(".mmonthly").textContent));
  }

  // ---------- 6. Rename says the name it saves; How Many 0; toasts with another year; Spent colour ----------
  {
    const h = await boot({ tanks: TANKS, log: [L({ type: "added", date: "2026-12-10", tankId: "ra", what: "Fire Red", count: 3, price: 9, cat: "Shrimp" })] });
    await h.tap("#moneyopen"); await h.tap('[data-mtab="item"]'); h.R.querySelector('[data-mgrp="fire red"]').click(); await tick();
    await h.tap('[data-mrename="fire red"]'); h.$("mrnto").value = "fancy red"; await h.tap("#mrnnext");
    assert.ok(/To “Fancy Red”\?/.test(sq(h.R.querySelector(".mrename").textContent)), sq(h.R.querySelector(".mrename").textContent));
    await h.tap("#mrngo"); await tick(300);
    assert.ok(/Renamed 1 Entry To Fancy Red/.test(h.last()), h.last());
    h.$("close").click(); await tick();
    await h.tap("#buyopen"); h.set("bfor", ""); await tick(); h.set("bcat", "Food"); await tick();
    h.$("bwhat").value = "Flakes"; h.$("bqty").value = "0"; h.$("bprice").value = "5";
    const n0 = logs(h).length; await h.tap("#bsave"); await tick(100);
    assert.ok(/How Many Must Be At Least 1/.test(h.last()) && logs(h).length === n0, h.last());
    assert.strictEqual(h.card._readable("✅ Logged: 1999-01-01 · Sale · Moss"), "✅ Logged: Fri, Jan 1, 1999 · Sale · Moss");
    assert.strictEqual(h.card._readable("✅ Logged: 2026-12-18 · Sale · Moss"), "✅ Logged: Fri, Dec 18 · Sale · Moss");
    assert.strictEqual(h.card._moneyDir({ type: "expense", price: 5 }), "outc", "Spent is Money's orange everywhere");
  }

  assert.ok(/test122/.test(read("AGENTS.md")), "AGENTS.md documents it");
  console.log("test122 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
