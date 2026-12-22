// Money, another round (test115): fees count as Spent everywhere (In − Spent = Net on screen; "incl. $X Fees" under the
// summary's Spent); Transactions month headings with Net; "(N Sold)" / "(N Bought)" in breakdown sublines; "Avg $X Each";
// a year's month table (All Time: years) that picks a period; "↩ This Month" beside the period label.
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
  L({ type: "sale", date: "2026-12-14", tankId: "ra", what: "Cherry", count: 40, price: 400, cat: "Shrimp", fee: 28.5 }),
  L({ type: "sale", date: "2026-12-10", tankId: "ra", what: "Cherry", count: 18, price: 165, cat: "Shrimp" }),
  L({ type: "added", date: "2026-12-05", tankId: "ra", what: "Cherry", count: 60, price: 150, cat: "Shrimp" }),
  L({ type: "expense", date: "2026-12-04", tankId: "p29", what: "Food", price: 15.43, cat: "Food" }),
  L({ type: "sale", date: "2026-10-03", tankId: "p29", what: "Moss", count: 2, price: 20, cat: "Plants" }),
  L({ type: "expense", date: "2025-06-03", tankId: "p29", what: "Filter", price: 120, cat: "Equipment" }),
];
(async () => {
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    // the tile: Spent includes fees
    assert.ok(h.$("moneyopen").getAttribute("aria-label").includes("This Month In $565, Spent $193.93, Net +$371.07"), h.$("moneyopen").getAttribute("aria-label"));
    await h.tap("#moneyopen");
    // summary: In − Spent = Net, the fees said under Spent
    assert.strictEqual(h.sum(), "In$565.00Spent$193.93incl.$28.50FeesNet+$371.07");
    assert.ok(h.R.querySelector(".mfee").classList.contains("muted"));
    assert.strictEqual(h.count(), "2 Sales · 2 Purchases · 58 Sold · Avg $9.74 Each");
    // the month view has no month table; the today chip isn't there on This Month
    assert.ok(!h.R.querySelector(".mpertable") && !h.$("mtoday"));
    // breakdown: Spent includes the row's fees; (N Sold) / (N Bought); no (Bought) without a How Many
    await h.tap('[data-mtab="cat"]');
    const shrimp = h.rows().find((r) => r[0] === "Shrimp");
    assert.deepStrictEqual(shrimp.slice(1, 4), ["$565", "$178.50", "+$386.50"]);
    assert.ok(shrimp[4].startsWith("2 Sales (58 Sold) · 1 Purchase (60 Bought) · Fees $28.50"), shrimp[4]);
    assert.ok(h.rows().find((r) => r[0] === "Food")[4].startsWith("1 Purchase · Last"), "no (Bought) without a How Many");
    for (const r of h.rows()) { const v = (x) => (x === "—" ? 0 : +x.replace(/[^0-9.]/g, "") * (/−/.test(x) ? -1 : 1)); assert.ok(Math.abs(v(r[1]) - v(r[2]) - v(r[3])) < 0.005, `In − Spent = Net on ${r[0]}`); }
    // Transactions month heading
    await h.tap('[data-mview="txn"]');
    assert.strictEqual(sq(h.R.querySelector("#ov .mmonth").textContent), "December 2026 In $565 · Spent $193.93 · Net +$371.07");
    assert.strictEqual(h.R.querySelectorAll("#ov .mmonth .mmt").length, 3, "each total kept whole when it wraps");
    await h.tap('[data-mtab="buys"]'); assert.strictEqual(sq(h.R.querySelector("#ov .mmonth-r").textContent), "Spent $165.43", "Out: the purchases alone");
    // a year: the month table, newest first, only months with something; a row picks its month
    await h.tap('[data-mper="thisYear"]');
    const pr = () => [...h.R.querySelectorAll(".mpertable .mrow:not(.mthead)")].map((r) => [...r.children].map((c) => sq((c.querySelector(".ma-x") || c).textContent)));
    assert.deepStrictEqual(pr(), [["December", "$565", "$193.93", "+$371.07"], ["October", "$20", "—", "+$20"]]);
    assert.deepStrictEqual([...h.R.querySelectorAll(".mpertable .mthead > span")].map((x) => sq(x.textContent)), ["Month", "In", "Spent", "Net"]);
    assert.ok(h.R.querySelector(".mpertable").compareDocumentPosition(h.R.querySelector(".mchart")) & h.w.Node.DOCUMENT_POSITION_PRECEDING, "under the chart");
    // the chip sits beside the label, in the nav row
    assert.ok(h.R.querySelector(".mnav .mnavmid #mtoday"), "beside the period label");
    await h.tap('[data-mperrow="month:2026-10"]');
    assert.strictEqual(sq(h.R.querySelector(".mperbtn").textContent), "October 2026");
    await h.tap("#mtoday"); assert.strictEqual(sq(h.R.querySelector(".mperbtn").textContent), "December 2026");
    // All Time: one row per year
    await h.tap("#mperbtn"); await h.tap('[data-mper="all"]');
    assert.deepStrictEqual(pr().map((r) => r[0]), ["2026", "2025"]);
    await h.tap('[data-mperrow="year:2025"]'); assert.strictEqual(sq(h.R.querySelector(".mperbtn").textContent), "2025");
  }
  // Siphon Free: a Pro-only month shows ⭐ instead of amounts, as its bar does
  {
    const log = LOG().concat([L({ type: "sale", date: "2026-03-03", tankId: "p29", what: "Moss", count: 1, price: 10, cat: "Plants" })]);
    const h = await boot({ tanks: TANKS, log }, { pro: false, gate: true });
    await h.tap("#moneyopen"); await h.tap("#mperbtn"); await h.tap('[data-mper="thisYear"]');
    const rows = [...h.R.querySelectorAll(".mpertable .mrow:not(.mthead)")].map((r) => sq(r.textContent));
    assert.ok(rows.length >= 2, rows.join(" | "));
    const locked = [...h.R.querySelectorAll(".mbar.lock")].map((b) => b.dataset.mbar);
    for (const r of h.R.querySelectorAll(".mpertable [data-mperrow]")) assert.strictEqual(!!r.querySelector(".mplock"), locked.includes(r.dataset.mperrow), r.dataset.mperrow);
    await h.tap("#mperbtn"); await h.tap('[data-mper="lastYear"]');
    const lr = [...h.R.querySelectorAll(".mpertable [data-mperrow]")];
    assert.deepStrictEqual(lr.map((r) => [r.dataset.mperrow, sq(r.textContent)]), [["month:2025-06", "June⭐ Siphon Pro"]], "last year is Pro-only: no amounts");
    assert.ok(!/\$120/.test(h.R.querySelector(".mpertable").textContent));
  }
  assert.ok(/test115/.test(read("AGENTS.md")));
  console.log("test115 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
