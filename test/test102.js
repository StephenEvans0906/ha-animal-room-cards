// Money redesign: periods (This Month, Last Month, This Year, Last Year, All Time, ‹ ›, Year / Month pickers), one
// summary row, breakdowns by Category / Tank / Buyer / Platform, Sales and Purchases lists with search, the bar chart,
// the home tile's This Month / This Year lines, and Siphon Free vs Pro (free: this year plus Last Month, also in January).
// The card runs on the app stand-in (LocalHass + FishLogic over a Store) with the clock fixed.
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
const sale = (date, price, extra = {}) => { n++; return rec(`sale ${n}`, { id: `s${n}`, type: "sale", tankId: "ra", what: "Cherry Shrimp", count: 5, cat: "Shrimp", date, price, sortKey: Date.parse(date) + n, ...extra }); };
const buy = (date, price, extra = {}) => { n++; return rec(`buy ${n}`, { id: `b${n}`, type: "expense", tankId: "p29", what: "Filter", cat: "Equipment", date, price, sortKey: Date.parse(date) + n, ...extra }); };
const LOG = () => [
  sale("2026-12-14", 60, { buyer: "Jamie", note: "Facebook Marketplace" }),
  sale("2026-12-03", 25, { buyer: "Sam" }),
  buy("2026-12-10", 22.5),
  buy("2026-12-01", 14, { tankId: null, what: "Repashy", cat: "Food" }),
  sale("2026-11-20", 12, { buyer: "Jamie", tankId: "p29", what: "Java Moss", cat: "Plants", note: "facebook" }),
  buy("2026-11-05", 8, { what: "Refund Credit" }),
  sale("2026-03-02", 30, { buyer: "Alex" }),
  buy("2026-01-10", 40, { tankId: "ra" }),
  sale("2025-12-12", 18, { buyer: "Alex", what: "Neon Tetra", tankId: "p29", cat: "Fish" }),
  buy("2025-11-02", 100),
  sale("2025-06-03", 50, { buyer: "Pat" }),
];

(async () => {
  // ---------- 1. period ranges, pure ----------
  {
    const h = await boot({ tanks: TANKS });
    const M = h.M;
    assert.deepStrictEqual(P(J(M.preset("thisMonth", "2026-12-21"))), { k: "month", a: "2026-12" });
    assert.deepStrictEqual(P(J(M.preset("lastMonth", "2026-12-21"))), { k: "month", a: "2026-11" });
    assert.deepStrictEqual(P(J(M.preset("lastMonth", "2027-01-15"))), { k: "month", a: "2026-12" }, "January's Last Month is December of the year before");
    assert.deepStrictEqual(P(J(M.preset("thisYear", "2027-01-15"))), { k: "year", a: "2027" });
    assert.deepStrictEqual(P(J(M.preset("lastYear", "2027-01-15"))), { k: "year", a: "2026" });
    assert.deepStrictEqual(P(J(M.preset("all", "2027-01-15"))), { k: "all", a: "" });
    // arrows: a month at a time across the new year, a year at a time on a year; never past now
    assert.deepStrictEqual(P(J(M.step({ k: "month", a: "2027-01" }, -1, "2027-01-15"))), { k: "month", a: "2026-12" });
    assert.deepStrictEqual(P(J(M.step({ k: "month", a: "2026-12" }, 1, "2027-01-15"))), { k: "month", a: "2027-01" });
    assert.ok(!M.canStep({ k: "month", a: "2027-01" }, 1, "2027-01-15"), "no next month past this one");
    assert.deepStrictEqual(P(J(M.step({ k: "year", a: "2026" }, -1, "2026-12-21"))), { k: "year", a: "2025" });
    assert.ok(!M.canStep({ k: "year", a: "2026" }, 1, "2026-12-21") && !M.canStep({ k: "all", a: "" }, -1, "2026-12-21"));
    assert.strictEqual(M.label({ k: "month", a: "2026-12" }), "December 2026");
    assert.strictEqual(M.label({ k: "year", a: "2025" }), "2025");
    assert.strictEqual(M.label({ k: "all", a: "" }), "All Time");
    // Siphon Free: this year and Last Month (also December in January); the rest is Pro
    assert.ok(M.free({ k: "month", a: "2026-03" }, "2026-12-21") && M.free({ k: "year", a: "2026" }, "2026-12-21"));
    assert.ok(!M.free({ k: "month", a: "2025-12" }, "2026-12-21") && !M.free({ k: "year", a: "2025" }, "2026-12-21") && !M.free({ k: "all", a: "" }, "2026-12-21"));
    assert.ok(M.free({ k: "month", a: "2026-12" }, "2027-01-15"), "January: Last Month is free");
    assert.ok(!M.free({ k: "month", a: "2026-11" }, "2027-01-15") && !M.free({ k: "year", a: "2026" }, "2027-01-15"), "January: earlier months and last year stay Pro");
  }

  // ---------- 2. home tile and summary totals match the card's existing sums ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    const m = h.card._model().money;
    const tile = sq([...h.R.querySelectorAll("#moneyopen .mt-grid > span, #moneyopen .mt-foot")].map((c) => (c.querySelector(".mt-x") || c).textContent).join(" "));
    // existing logic: this year's sales and purchases (money.year / money.spentYear)
    assert.strictEqual(m.year, 127); assert.strictEqual(m.spentYear, 84.5);
    assert.ok(tile.includes("This Month $85 $36.50 +$48.50"), tile);
    assert.ok(tile.includes("This Year $127 $84.50 +$42.50"), tile);
    assert.ok(tile.includes("Details ›") && !/Sold:|Spent:/.test(tile), "no run-on category text on the tile");
    await h.tap("#moneyopen");
    // opens on This Month (nothing remembered yet)
    assert.strictEqual(h.label(), "December 2026");
    assert.strictEqual(h.sum(), "In$85.00Spent$36.50Net+$48.50");
    assert.strictEqual(h.count(), "2 Sales · 2 Purchases · 10 Sold · Avg $8.50 Each");
    await h.tap('[data-mper="thisYear"]');
    assert.strictEqual(h.label(), "2026");
    const T = h.M.totals(m.moneySales, m.moneySpends, { k: "year", a: "2026" });
    assert.strictEqual(T.in, m.year); assert.strictEqual(T.spent, m.spentYear);
    assert.strictEqual(h.sum(), "In$127.00Spent$84.50Net+$42.50");
    await h.tap('[data-mper="lastYear"]');
    assert.strictEqual(h.sum(), "In$68Spent$100Net−$32", "last year");
    assert.ok(h.R.querySelector(".msum .neg"), "a negative Net is red");
    await h.tap('[data-mper="all"]');
    assert.strictEqual(h.sum(), "In$195.00Spent$184.50Net+$10.50");
    assert.strictEqual(h.label(), "All Time"); assert.ok(!h.$("mprev") && !h.$("mnext"), "no arrows on All Time");
    // arrows from Last Month: back a month, forward a month; › is off at the current month
    await h.tap('[data-mper="lastMonth"]'); assert.strictEqual(h.label(), "November 2026"); assert.strictEqual(h.sum(), "In$12Spent$8Net+$4");
    await h.tap("#mprev"); assert.strictEqual(h.label(), "October 2026"); assert.strictEqual(h.count(), "Nothing Logged In October 2026");
    await h.tap("#mnext"); await h.tap("#mnext"); assert.strictEqual(h.label(), "December 2026"); assert.ok(h.$("mnext").disabled, "› off at this month");
    assert.ok(h.R.querySelector('[data-mper="thisMonth"]').classList.contains("on"), "the quick button lights up");
    // on a year, the arrows step years
    await h.tap('[data-mper="thisYear"]'); await h.tap("#mprev"); assert.strictEqual(h.label(), "2025"); assert.strictEqual(h.$("mprev").getAttribute("aria-label"), "Previous Year");
  }

  // ---------- 3. breakdowns: Category, Tank, Buyer, Platform ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#moneyopen"); await h.tap('[data-mper="thisYear"]');
    await h.tap('[data-mtab="cat"]');
    assert.deepStrictEqual(h.rows(), [
      ["Shrimp", "$115", "—", "+$115", "3 Sales (15 Sold) · Last Dec 14"],
      ["Equipment", "—", "$70.50", "−$70.50", "3 Purchases · Last Dec 10"],
      ["Food", "—", "$14", "−$14", "1 Purchase · Last Dec 1"],
      ["Plants", "$12", "—", "+$12", "1 Sale (5 Sold) · Last Nov 20"],
    ]);
    assert.ok(h.R.querySelector(".mbody .mtable .mrow:not(.mthead) .neg") && h.R.querySelector(".mbody .mtable .mrow:not(.mthead) .pos"), "Net coloured");
    await h.tap('[data-mtab="entity"]');
    assert.deepStrictEqual(h.rows().map((r) => r.slice(0, 4)), [["Rack A", "$115", "$40", "+$75"], ["Planted 29", "$12", "$30.50", "−$18.50"], ["No Tank", "—", "$14", "−$14"]]);
    await h.tap('[data-mtab="buyer"]');
    assert.deepStrictEqual(h.rows().map((r) => r.slice(0, 4)), [["Jamie", "$72", "—", "+$72"], ["Alex", "$30", "—", "+$30"], ["Sam", "$25", "—", "+$25"], ["Not Recorded", "—", "$84.50", "−$84.50"]]);
    assert.ok(h.rows()[0][4].startsWith("Repeat · 2 Sales"), "a repeat buyer is marked");
    await h.tap('[data-mtab="platform"]');
    assert.deepStrictEqual(h.rows().map((r) => r.slice(0, 4)), [["Facebook", "$72", "—", "+$72"], ["Not Recorded", "$55", "$84.50", "−$29.50"]], "Facebook sales from the note; purchases with no platform under Not Recorded");
    // the platform is read from the buyer and note
    assert.strictEqual(h.M.platformOf({ buyer: "Club Auction" }), "Auction");
    assert.strictEqual(h.M.platformOf({ item: { _d: { note: "sold on fb marketplace" } } }), "Facebook");
    assert.strictEqual(h.M.platformOf({ buyer: "Sam" }), "");
    // the tab is remembered on this device
    h.$("close").click(); await tick(); await h.tap("#moneyopen");
    assert.ok(h.R.querySelector('[data-mtab="platform"]').classList.contains("on"), "tab kept");
    assert.strictEqual(h.label(), "2026", "a quick period picked is kept too");
  }

  // ---------- 4. Sales and Purchases lists: follow the period, search, edit, delete ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#moneyopen"); await h.tap('[data-mtab="sales"]');
    assert.strictEqual(h.lines().length, 2, "December's 2 sales");
    assert.ok(h.R.querySelector('[data-mtab="sales"]').textContent.includes("In (2)") && h.R.querySelector('[data-mtab="buys"]').textContent.includes("Out (2)"));
    await h.tap('[data-mper="all"]'); assert.strictEqual(h.lines().length, 6);
    const q = h.$("moneyq"); q.focus(); h.set("moneyq", "jamie", "input"); await tick();
    assert.strictEqual(h.lines().length, 2, "buyer search"); assert.strictEqual(h.R.activeElement && h.R.activeElement.id, "moneyq", "typing keeps the box focused");
    h.set("moneyq", "facebook", "input"); await tick(); assert.strictEqual(h.lines().length, 2, "platform search");
    h.set("moneyq", "planted", "input"); await tick(); assert.strictEqual(h.lines().length, 2, "tank search");
    h.set("moneyq", "neon", "input"); await tick(); assert.strictEqual(h.lines().length, 1, "name search");
    h.set("moneyq", "zzz", "input"); await tick(); assert.ok(h.R.querySelector("#ov").textContent.includes("No Sales Match “zzz”"));
    assert.ok(h.M.match({ what: "Neon Tetra", entity: "Planted 29", buyer: "Alex" }, "planted alex") && !h.M.match({ what: "Neon" }, "neon guppy"), "every word must match");
    h.set("moneyq", "", "input"); await tick();
    // ✕ tap twice deletes with a toast; ✏️ opens the editor in the popup
    await h.tap('[data-mper="thisMonth"]');
    // a row opens the entry sheet: Delete there, tapped twice
    await h.tap("#ov [data-mentry]"); await h.tap("#mentrydel"); assert.ok(h.$("mentrydel").textContent.includes("Tap Again To Delete"));
    h.card._tapTrusted = false; await h.tap("#mentrydel"); await tick(120);
    assert.ok(/Deleted/.test(h.last()), h.last());
    assert.strictEqual(h.lines().length, 1, "one sale left in December");
    await h.tap("#ov [data-mentry]"); await h.tap("#mentryedit"); assert.ok(h.R.querySelector("#ov #lesave"), "edit form in the popup");
    await h.tap("#lecancel");
    await h.tap('[data-mtab="buys"]'); assert.strictEqual(h.lines().length, 2, "December's purchases");
    assert.strictEqual(sq(h.R.querySelector("#ov .mmonth").textContent), "December 2026 Spent $36.50", "month heading with its total");
  }

  // ---------- 5. Year / Month pickers (Pro): jump anywhere ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() }, { gate: true, pro: true });
    await h.tap("#moneyopen");
    assert.deepStrictEqual([...h.$("mpyear").options].map((o) => o.textContent), ["All Time", "2026", "2025"]);
    h.set("mpyear", "2025"); await tick();
    assert.strictEqual(h.label(), "December 2025", "the month picked is kept in the new year");
    assert.strictEqual(h.sum(), "In$18Spent$0Net+$18");
    h.set("mpmonth", "06"); await tick(); assert.strictEqual(h.label(), "June 2025"); assert.strictEqual(h.sum(), "In$50Spent$0Net+$50");
    h.set("mpmonth", ""); await tick(); assert.strictEqual(h.label(), "2025"); assert.strictEqual(h.sum(), "In$68Spent$100Net−$32");
    h.set("mpyear", "all"); await tick(); assert.strictEqual(h.label(), "All Time"); assert.ok(h.$("mpmonth").disabled);
    assert.ok(!h.$("moneypro"), "Pro: nothing locked");
    // months that haven't happened aren't offered
    h.set("mpyear", "2026"); await tick(); assert.ok(![...h.$("mpmonth").options].some((o) => o.value === "13"));
  }

  // ---------- 6. Siphon Free in December: this year + Last Month; earlier is Pro ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() }, { gate: true, pro: false });
    await h.tap("#moneyopen");
    assert.strictEqual(h.sum(), "In$85.00Spent$36.50Net+$48.50", "This Month is free");
    assert.ok(h.R.querySelector('[data-mper="lastYear"]').textContent.includes("⭐") && !h.R.querySelector('[data-mper="lastMonth"]').textContent.includes("⭐"));
    await h.tap('[data-mper="lastMonth"]'); assert.strictEqual(h.sum(), "In$12Spent$8Net+$4");
    await h.tap('[data-mper="thisYear"]'); assert.ok(h.sum());
    for (const sel of ['[data-mper="lastYear"]', '[data-mper="all"]']) {
      await h.tap(sel);
      assert.ok(h.$("moneypro") && h.sum() === null, `${sel}: the Pro button instead of totals`);
      assert.deepStrictEqual([...h.R.querySelectorAll("[data-mtab]")].map((b) => b.dataset.mtab), ["txn", "sales", "buys"], "only the lists, so old entries can still be fixed");
    }
    h.$("moneypro").click(); await tick(); assert.deepStrictEqual(h.pro, ["years"], "the Pro button asks for Pro");
    // picking an earlier month: blocked; the arrow back from January too
    h.set("mpyear", "2025"); await tick(); h.set("mpmonth", "06"); await tick();
    assert.strictEqual(h.label(), "June 2025"); assert.ok(h.$("moneypro") && h.sum() === null, "free: an earlier month is Pro");
    assert.ok([...h.$("mpyear").options].find((o) => o.value === "2025").textContent.endsWith("(Pro)"));
    h.set("mpyear", "2026"); await tick(); h.set("mpmonth", "01"); await tick(); assert.ok(h.sum(), "January this year is free");
    await h.tap("#mprev"); assert.strictEqual(h.label(), "December 2025"); assert.ok(h.$("moneypro"), "December last year is Pro in December");
    // chart bars of earlier months are locked (no amounts)
    await h.tap('[data-mper="thisMonth"]');
    const locked = [...h.R.querySelectorAll(".mbar.lock")].map((b) => b.dataset.mbar);
    assert.deepStrictEqual(locked, [], "December's 12 bars are all this year");
    await h.tap("#mprev"); await h.tap("#mprev");
    // October 2026: the bars are still 2026's Jan–Dec, none locked
    assert.deepStrictEqual([...h.R.querySelectorAll(".mbar.lock")].map((b) => b.dataset.mbar), []); assert.strictEqual(h.R.querySelector(".mbar").dataset.mbar, "month:2026-01");
    // a Pro-only year: no empty chart of locked bars, just the lock message (test122)
    await h.tap('[data-mper="lastYear"]'); assert.strictEqual(h.R.querySelectorAll(".mbar").length, 0);
    assert.ok(h.$("moneypro"), "the lock message instead");
    // a quick period that is Pro isn't brought back for a free user on the next open
    await h.tap('[data-mper="lastYear"]'); h.$("close").click(); await tick(); await h.tap("#moneyopen");
    assert.strictEqual(h.label(), "December 2026", "opens on This Month instead");
  }

  // ---------- 7. Siphon Free in January: Last Month is December of last year ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() }, { gate: true, pro: false, now: "2027-01-15T12:00:00" });
    const tile = sq([...h.R.querySelectorAll("#moneyopen .mt-grid > span, #moneyopen .mt-foot")].map((c) => (c.querySelector(".mt-x") || c).textContent).join(" "));
    assert.ok(tile.includes("This Month $0 $0 $0") && tile.includes("This Year $0 $0 $0"), tile);
    await h.tap("#moneyopen");
    assert.strictEqual(h.label(), "January 2027");
    assert.ok(!h.R.querySelector('[data-mper="lastMonth"]').textContent.includes("⭐"), "Last Month isn't marked Pro in January");
    await h.tap('[data-mper="lastMonth"]');
    assert.strictEqual(h.label(), "December 2026"); assert.strictEqual(h.sum(), "In$85.00Spent$36.50Net+$48.50", "free: December from January");
    assert.ok(!h.$("moneypro"));
    await h.tap("#mprev"); assert.strictEqual(h.label(), "November 2026"); assert.ok(h.$("moneypro") && h.sum() === null, "November is Pro");
    await h.tap("#mnext"); assert.ok(h.sum(), "back to December: free again");
    // the pickers: last year is marked (Pro) (only Last Month, December, is free in it), Whole Year 2026 is Pro
    assert.ok([...h.$("mpyear").options].find((o) => o.value === "2026").textContent === "2026 (Pro)");
    assert.ok([...h.$("mpmonth").options].find((o) => o.value === "").textContent.includes("(Pro)"));
    assert.ok([...h.$("mpmonth").options].find((o) => o.value === "11").textContent.includes("(Pro)") && !/\(Pro\)/.test([...h.$("mpmonth").options].find((o) => o.value === "12").textContent));
    await h.tap('[data-mper="thisYear"]'); assert.strictEqual(h.label(), "2027"); assert.strictEqual(h.sum(), "In$0Spent$0Net$0");
    await h.tap('[data-mper="lastYear"]'); assert.ok(h.$("moneypro"), "last year is still Pro in January");
    // January's chart is 2027 (February on: still to come, not tappable); Last Month's is 2026, December free, November Pro
    await h.tap('[data-mper="thisMonth"]');
    const fut = [...h.R.querySelectorAll(".mbar.future")];
    assert.strictEqual(fut.length, 11); assert.ok(fut.every((b) => b.disabled) && fut[0].dataset.mbar === "month:2027-02");
    await h.tap('[data-mper="lastMonth"]');
    const bars = [...h.R.querySelectorAll(".mbar")];
    assert.ok(!bars.find((b) => b.dataset.mbar === "month:2026-12").classList.contains("lock") && bars.find((b) => b.dataset.mbar === "month:2026-11").classList.contains("lock"));
  }

  // ---------- 8. the bar chart: 12 months, tap to pick ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#moneyopen");
    let bars = [...h.R.querySelectorAll(".mbar")];
    assert.strictEqual(bars.length, 12); assert.strictEqual(bars[0].dataset.mbar, "month:2026-01"); assert.strictEqual(bars[11].dataset.mbar, "month:2026-12");
    assert.ok(bars[11].classList.contains("on") && bars[11].getAttribute("aria-pressed") === "true");
    assert.strictEqual(bars[10].getAttribute("aria-label"), "November 2026: In $12, Spent $8");
    await h.tap('[data-mbar="month:2026-03"]');
    assert.strictEqual(h.label(), "March 2026"); assert.strictEqual(h.sum(), "In$30Spent$0Net+$30");
    // the bars don't move: still Jan–Dec 2026, March lit
    bars = [...h.R.querySelectorAll(".mbar")]; assert.strictEqual(bars[0].dataset.mbar, "month:2026-01"); assert.ok(bars[2].classList.contains("on") && !bars[11].classList.contains("on"));
    // a year: its 12 months; All Time: a bar per year
    await h.tap('[data-mper="lastYear"]'); assert.strictEqual(h.R.querySelectorAll(".mbar").length, 12); assert.strictEqual(h.R.querySelector(".mbar").dataset.mbar, "month:2025-01");
    await h.tap('[data-mper="all"]'); assert.deepStrictEqual([...h.R.querySelectorAll(".mbar")].map((b) => b.dataset.mbar), ["year:2025", "year:2026"]);
    await h.tap('[data-mbar="year:2025"]'); assert.strictEqual(h.label(), "2025");
    const top = h.M.bars(h.card._model().money.moneySales, h.card._model().money.moneySpends, { k: "year", a: "2025" }, "2026-12-21");
    assert.strictEqual(top.length, 12); assert.strictEqual(top[10].spent, 100); assert.strictEqual(top[5].in, 50);
  }

  // ---------- 9. Search opens Money on the entry's month and list ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    const it = h.card._model().logs.find((l) => l._d.date === "2025-06-03");
    h.card._moneyFocusOn(it._d, true); h.card._state.modal = "money"; h.card._render(); await tick();
    assert.strictEqual(h.label(), "June 2025"); assert.ok(h.R.querySelector('[data-mtab="sales"]').classList.contains("on")); assert.strictEqual(h.lines().length, 1);
  }

  // ---------- 10. AGENTS.md documents the gating ----------
  assert.ok(/Money \(Siphon Free\)/.test(read("AGENTS.md")) && /Last Month/.test(read("AGENTS.md")), "AGENTS.md says what Free covers");
  console.log("test102 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
