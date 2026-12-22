// Money breakdown table (test103): the header and every row share one grid (name, then In / Spent / Net columns as wide
// as the widest amount), and tapping a row (Shrimp) lists its entries for the period, newest first, with ✏️ and tap-twice ✕.
// Rows are buttons with aria-expanded; several can be open; a new period or tab closes them; locked Free periods have none.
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
const sale = (date, price, extra = {}) => { n++; return rec(`sale ${n}`, { id: `s${n}`, type: "sale", tankId: "ra", what: "Cherry Shrimp", count: 5, cat: "Shrimp", date, price, sortKey: Date.parse(date) + n, ...extra }); };
const buy = (date, price, extra = {}) => { n++; return rec(`buy ${n}`, { id: `b${n}`, type: "expense", tankId: "p29", what: "Filter", cat: "Equipment", date, price, sortKey: Date.parse(date) + n, ...extra }); };
const LOG = () => [
  sale("2026-12-14", 60, { buyer: "Jamie" }),
  sale("2026-12-03", 25.5, { buyer: "Sam" }),
  buy("2026-12-10", 22.5),
  buy("2026-12-01", 14, { tankId: null, what: "Repashy", cat: "Food" }),
  sale("2026-11-20", 12, { buyer: "Jamie", tankId: "p29", what: "Java Moss", cat: "Plants" }),
  buy("2026-11-05", 431.1, { what: "Canister Filter" }),
  sale("2026-03-02", 30, { buyer: "Alex" }),
  buy("2026-01-10", 40, { tankId: "ra", cat: "Shrimp", what: "Shrimp Food" }),
  sale("2025-12-12", 18, { buyer: "Alex", what: "Neon Tetra", tankId: "p29", cat: "Fish" }),
];
const money = (s) => Math.round(sq(s).replace(/[^\d.]/g, "") * 100) / 100;
const row = (h, key) => h.R.querySelector(`[data-mgrp="${key}"]`);
const drill = (h, key) => { const b = row(h, key); const id = b && b.getAttribute("aria-controls"); return id ? h.R.getElementById(id) : null; };
const items = (h, key) => [...drill(h, key).querySelectorAll(".mitem")].map((x) => ({ tag: sq(x.querySelector(".mkind").textContent).replace(/:$/, ""), amt: sq(x.querySelector(".mamt").textContent), text: sq(x.textContent) }));

(async () => {
  // ---------- 1. one column template for the header and every row ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#moneyopen"); await h.tap('[data-mper="thisYear"]'); await h.tap('[data-mtab="cat"]');
    const tbl = h.R.querySelector(".mbody .mtable"), rows = [...tbl.querySelectorAll(":scope > .mrow")];
    const head = rows[0];
    assert.ok(head.classList.contains("mthead"), "the header is a row of the same table");
    // every row (header included): name, then exactly three amount cells
    for (const r of rows) {
      const kids = [...r.children].filter((c) => !c.classList.contains("mrsub"));
      assert.deepStrictEqual(kids.map((c) => c.className.split(" ")[0]), ["mname", "mamt", "mamt", "mamt"], sq(r.textContent));
    }
    assert.deepStrictEqual([...head.children].map((c) => sq((c.querySelector(".ma-x") || c).textContent)), ["Category", "In", "Spent", "Net"]);
    // the shared template, with the amount width set once on the table from the widest amount ("−$431.10")
    const css = [...h.R.querySelectorAll("style")].map((x) => x.textContent).join("\n");
    assert.ok(/@supports \(grid-template-columns: subgrid\) \{ \.mtable \{ grid-template-columns: minmax\(0, 1fr\) repeat\(3, max-content\); \} \.mtable > \.mrow \{ grid-template-columns: subgrid; \} \}/.test(css), "every row is a subgrid of the one table grid");
    assert.ok(/\.mrow \{ grid-column: 1 \/ -1; display: grid; grid-template-columns: minmax\(0, 1fr\) repeat\(3, var\(--mwc, var\(--mw\)\)\)/.test(css), "fallback: one shared template for header and rows");
    // a narrow table (under 480px): whole dollars, columns sized for them (--mww), exact cents kept for a screen reader; wider gaps
    assert.strictEqual(tbl.style.getPropertyValue("--mww"), "3em", "−$431 is about 2.84em, plus a little");
    assert.ok(/@container \(max-width: 479px\) \{\s*\.mtable \{ --mwc: var\(--mww, var\(--mw\)\); \}\s*\.mtable \.ma-w \{ display: inline; \}/.test(css), "whole dollars under 480px");
    assert.ok(/\.mtable \{ display: grid; grid-template-columns: minmax\(0, 1fr\); column-gap: 14px;/.test(css), "a wider gap between the amounts");
    const net = [...tbl.querySelectorAll(".mrow:not(.mthead) > .mamt:nth-child(4)")].find((c) => c.querySelector(".ma-w"));
    assert.ok(net && net.querySelector(".ma-w").getAttribute("aria-hidden") === "true" && /^[+−]\$\d+$/.test(net.querySelector(".ma-w").textContent) && /\.\d\d$/.test(net.querySelector(".ma-x").textContent), "both forms; the whole one hidden from a screen reader");
    assert.ok(/\.mrow > \.mamt \{ text-align: right; white-space: nowrap; \}/.test(css) && /\.mrow > \.mname \{ text-align: left;/.test(css), "names left, amounts right");
    assert.ok(/font-variant-numeric: tabular-nums/.test(css));
    assert.ok(/\.mthead \{ padding-top: 0; \} \.mthead > span \{ font-size: \.84em; \}/.test(css), "the header row keeps the rows' font size, so its em columns match");
    assert.strictEqual(tbl.style.getPropertyValue("--mw"), "4.4em", "−$431.10 is about 4.24em, plus a little");
    assert.ok(!tbl.classList.contains("mwide"), "names stay beside the amounts");
    assert.ok(!rows.some((r) => /grid|--mw|width/.test(r.getAttribute("style") || "")), "no row sizes its own columns");
    // a "—" is its own right-aligned cell
    const shrimp = row(h, "Shrimp");
    assert.deepStrictEqual([...shrimp.children].slice(0, 4).map((c) => sq((c.querySelector(".ma-x") || c).textContent)), ["Shrimp", "$115.50", "$40", "+$75.50"]);
    const plants = row(h, "Plants");
    assert.deepStrictEqual([...plants.children].slice(0, 4).map((c) => sq((c.querySelector(".ma-x") || c).textContent)), ["Plants", "$12", "—", "+$12"]);
  }

  // ---------- 2. tap a row: its entries, newest first; tap again: closed; several open ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#moneyopen"); await h.tap('[data-mper="thisYear"]'); await h.tap('[data-mtab="cat"]');
    const shrimp = row(h, "Shrimp");
    assert.strictEqual(shrimp.tagName, "BUTTON"); assert.strictEqual(shrimp.getAttribute("aria-expanded"), "false");
    assert.ok(!h.R.querySelector(".mdrill"), "closed at first");
    shrimp.click(); await tick();
    assert.strictEqual(row(h, "Shrimp").getAttribute("aria-expanded"), "true");
    let it = items(h, "Shrimp");
    assert.strictEqual(it.length, 4, "3 sales and 1 purchase");
    assert.deepStrictEqual(it.map((x) => x.tag), ["Sale", "Sale", "Sale", "Purchase"], "newest first");
    assert.deepStrictEqual(it.map((x) => x.amt), ["+$60", "+$25.50", "+$30", "−$40"]);
    // the entries add up to the row's totals
    const sIn = it.filter((x) => x.tag === "Sale").reduce((a, x) => a + money(x.amt), 0), sOut = it.filter((x) => x.tag === "Purchase").reduce((a, x) => a + money(x.amt), 0);
    assert.strictEqual(sIn, money(row(h, "Shrimp").children[1].textContent)); assert.strictEqual(sOut, money(row(h, "Shrimp").children[2].textContent));
    assert.ok(sq(row(h, "Shrimp").textContent).includes("3 Sales (15 Sold) · 1 Purchase"), "count matches the row");
    assert.ok(it[0].text.includes("Cherry Shrimp") && it[0].text.includes("5 × $12 = $60") && it[0].text.includes("Dec 14") && it[0].text.includes("Rack A") && it[0].text.includes("To Jamie"), it[0].text);
    assert.ok(drill(h, "Shrimp").querySelectorAll("[data-mentry]").length === 4 && !drill(h, "Shrimp").querySelector("[data-editlog], [data-del]"), "each opens the entry sheet; no ✏️ / ✕ on the rows");
    // a second row open too
    row(h, "Equipment").click(); await tick();
    assert.strictEqual(row(h, "Shrimp").getAttribute("aria-expanded"), "true"); assert.strictEqual(row(h, "Equipment").getAttribute("aria-expanded"), "true");
    assert.strictEqual(h.R.querySelectorAll(".mdrill").length, 2);
    it = items(h, "Equipment"); assert.deepStrictEqual(it.map((x) => x.amt), ["−$22.50", "−$431.10"]);
    // focus stays on the row tapped
    row(h, "Equipment").focus(); row(h, "Equipment").click(); await tick();
    assert.strictEqual(row(h, "Equipment").getAttribute("aria-expanded"), "false"); assert.strictEqual(h.R.activeElement, row(h, "Equipment"), "focus kept on the row");
    assert.strictEqual(h.R.querySelectorAll(".mdrill").length, 1);
    // tab change closes them; period change closes them
    row(h, "Plants").click(); await tick(); assert.strictEqual(h.R.querySelectorAll(".mdrill").length, 2);
    await h.tap('[data-mper="thisMonth"]');
    assert.strictEqual(h.R.querySelectorAll(".mdrill").length, 0, "a new period starts closed");
    assert.ok([...h.R.querySelectorAll("[data-mgrp]")].every((b) => b.getAttribute("aria-expanded") === "false"));
    row(h, "Shrimp").click(); await tick(); assert.strictEqual(items(h, "Shrimp").length, 2, "December only");
    await h.tap('[data-mper="thisYear"]'); assert.strictEqual(h.R.querySelectorAll(".mdrill").length, 0, "back again: still closed");
    row(h, "Shrimp").click(); await tick();
    await h.tap('[data-mtab="entity"]'); assert.strictEqual(h.R.querySelectorAll(".mdrill").length, 0, "a new tab starts closed");
    await h.tap('[data-mtab="cat"]'); assert.strictEqual(h.R.querySelectorAll(".mdrill").length, 0);
    // other tabs drill too: Tank (the tank isn't repeated), Buyer (sales only)
    await h.tap('[data-mtab="entity"]'); row(h, "Rack A").click(); await tick();
    it = items(h, "Rack A"); assert.strictEqual(it.length, 4); assert.ok(!it[0].text.includes("Rack A"), "the tank isn't repeated under its own row");
    await h.tap('[data-mtab="buyer"]'); row(h, "jamie").click(); await tick();
    assert.deepStrictEqual(items(h, "jamie").map((x) => x.amt), ["+$60", "+$12"]);
    // the open state is kept in memory only: closing the popup forgets it
    h.$("close").click(); await tick(); await h.tap("#moneyopen");
    assert.strictEqual(h.R.querySelectorAll(".mdrill").length, 0);
  }

  // ---------- 3. edit and delete inside an open row: it stays open ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#moneyopen"); await h.tap('[data-mper="thisYear"]'); await h.tap('[data-mtab="cat"]');
    row(h, "Shrimp").click(); await tick();
    // a row opens the entry sheet; Edit there opens the editor in the row
    await h.tap("#ov .mdrill [data-mentry]"); assert.ok(h.R.querySelector(".mdrill #mentry"), "its details open under it, in the drill-down");
    await h.tap("#mentryedit"); assert.ok(!h.$("mentry"), "the details close for the editor");
    assert.ok(drill(h, "Shrimp").querySelector(".logedit #le_price"), "the editor opens inside the row");
    h.$("le_price").value = "70"; await h.tap("#lesave"); await tick(150);
    assert.ok(/Saved/.test(h.last()), h.last());
    assert.strictEqual(row(h, "Shrimp").getAttribute("aria-expanded"), "true", "still open after the edit");
    assert.deepStrictEqual(items(h, "Shrimp").map((x) => x.amt), ["+$70", "+$25.50", "+$30", "−$40"]);
    assert.strictEqual(sq(row(h, "Shrimp").children[1].querySelector(".ma-x").textContent), "$125.50", "the row total follows");
    // Delete in the sheet, tapped twice
    const uid = drill(h, "Shrimp").querySelectorAll("[data-mentry]")[1].dataset.mentry;
    await h.tap(`#ov .mdrill [data-mentry="${uid}"]`); await h.tap("#mentrydel"); assert.ok(h.$("mentrydel").textContent.includes("Tap Again To Delete"));
    h.card._tapTrusted = false; await h.tap("#mentrydel"); await tick(150);
    assert.ok(!h.$("mentry"), "the details go with the entry");
    assert.ok(/Deleted/.test(h.last()), h.last());
    assert.strictEqual(row(h, "Shrimp").getAttribute("aria-expanded"), "true", "still open after the delete");
    assert.deepStrictEqual(items(h, "Shrimp").map((x) => x.amt), ["+$70", "+$30", "−$40"]);
  }

  // ---------- 4. long groups: 10, then Show More ----------
  {
    const many = Array.from({ length: 13 }, (_, i) => sale(`2026-12-${String(i + 1).padStart(2, "0")}`, 3));
    const h = await boot({ tanks: TANKS, log: many });
    await h.tap("#moneyopen"); await h.tap('[data-mtab="cat"]');
    row(h, "Shrimp").click(); await tick();
    assert.strictEqual(items(h, "Shrimp").length, 10);
    assert.ok(drill(h, "Shrimp").textContent.includes("Showing the newest 10 of 13"));
    assert.ok(items(h, "Shrimp")[0].text.includes("Dec 13"), "newest first");
    await h.tap('[data-mgmore="Shrimp"]');
    assert.strictEqual(items(h, "Shrimp").length, 13); assert.ok(!h.R.querySelector("[data-mgmore]"));
  }

  // ---------- 5. Siphon Free: a locked period has no breakdowns to open; a free one does ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() }, { gate: true, pro: false });
    await h.tap("#moneyopen"); await h.tap('[data-mtab="cat"]');
    assert.ok(row(h, "Shrimp"), "This Month (free) opens");
    await h.tap('[data-mper="lastYear"]');
    assert.ok(h.$("moneypro"));
    h.card._state.moneyTab = "cat"; h.card._state.moneyOpen = ["Fish"]; h.card._render(); await tick();
    assert.ok(!h.R.querySelector("[data-mgrp]") && !h.R.querySelector(".mdrill") && !h.R.querySelector(".mbody .mtable"), "no drill-down where totals are hidden");
  }

  // ---------- 6. AGENTS.md documents it ----------
  assert.ok(/test103/.test(read("AGENTS.md")), "AGENTS.md names test103");
  console.log("test103 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
