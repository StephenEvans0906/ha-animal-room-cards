// Money, round 2 (test104): ‹ [period ▾] › with a period sheet; Breakdown (Group By) and Transactions (All / In / Out);
// comparisons with the period before (not when that one is Pro-only); the chart's picked bar, top label and Net dots;
// Money On The Main Page in the app's settings; items sold and average; unit prices; share bars; Platform and From.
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
  sale("2026-12-14", 60, { buyer: "Jamie", platform: "fb" }),
  sale("2026-12-03", 25, { buyer: "Sam", count: 3 }),
  buy("2026-12-10", 22.5, { seller: "Petco" }),
  buy("2026-12-01", 14, { tankId: null, what: "Repashy", cat: "Food" }),
  sale("2026-11-20", 12, { buyer: "Jamie", tankId: "p29", what: "Java Moss", cat: "Plants", note: "facebook" }),
  buy("2026-11-05", 8, { what: "Net", seller: "Petco" }),
  sale("2025-12-12", 18, { buyer: "Alex", what: "Neon Tetra", tankId: "p29", cat: "Fish" }),
  buy("2025-11-02", 100),
];
const cmps = (h) => (h.R.querySelector(".mcmps") ? [...h.R.querySelectorAll(".mcmps > div")].map((d) => { const c = d.querySelector(".mcmp"); return c ? `${sq(c.textContent)}|${c.classList.contains("pos") ? "pos" : c.classList.contains("neg") ? "neg" : ""}` : ""; }) : null);

(async () => {
  // ---------- 1. the period: ‹ [December 2026 ▾] ›, the label opens a sheet with the quick periods and pickers ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() }, { gate: true, pro: false });
    await h.tap("#moneyopen");
    const btn = () => h.$("mperbtn"), sheet = () => h.$("msheet");
    assert.strictEqual(sq(btn().textContent), "December 2026"); assert.strictEqual(btn().tagName, "BUTTON");
    assert.strictEqual(btn().getAttribute("aria-expanded"), "false"); assert.ok(sheet().hidden, "the sheet starts closed");
    assert.ok(h.$("mprev") && h.$("mnext"), "‹ › beside it");
    assert.ok(!h.R.querySelector(".mper > .mchips"), "no row of quick buttons above the totals any more");
    await h.tap("#mperbtn");
    assert.strictEqual(btn().getAttribute("aria-expanded"), "true"); assert.ok(!sheet().hidden);
    assert.ok(sheet().querySelector('[data-mper="lastYear"]').textContent.includes("⭐") && !sheet().querySelector('[data-mper="lastMonth"]').textContent.includes("⭐"), "Pro marks kept; Last Month free");
    assert.ok(sheet().querySelector("#mpyear") && sheet().querySelector("#mpmonth"), "Year and Month pickers in the sheet");
    assert.ok([...h.$("mpyear").options].find((o) => o.value === "2025").textContent.endsWith("(Pro)"));
    // the pickers leave it open; a quick period picks and closes it
    h.set("mpmonth", "11"); await tick(); assert.strictEqual(h.label(), "November 2026"); assert.ok(!sheet().hidden, "still open after a picker");
    await h.tap('[data-mper="thisYear"]'); assert.strictEqual(h.label(), "2026"); assert.ok(sheet().hidden, "closed after a quick period");
    assert.strictEqual(h.R.activeElement, btn(), "focus back on the period button");
    await h.tap("#mperbtn"); await h.tap("#mperbtn"); assert.ok(sheet().hidden, "tapping the label again closes it");
    // All Time: no arrows
    await h.tap('[data-mper="all"]'); assert.ok(!h.$("mprev") && sq(btn().textContent) === "All Time");
  }

  // ---------- 2. Breakdown (Group By) and Transactions (All / In / Out) ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#moneyopen");
    const views = () => [...h.R.querySelectorAll("[data-mview]")].map((b) => `${sq(b.textContent)}:${b.getAttribute("aria-selected")}`);
    assert.deepStrictEqual(views(), ["Breakdown:true", "Transactions:false"]);
    const shown = (cls) => [...h.R.querySelectorAll(`.${cls}:not([hidden]) [data-mtab]`)].map((b) => sq(b.textContent));
    assert.deepStrictEqual(shown("mgroupby"), ["Category", "Tank", "Item", "Who", "Platform"], "Group By, with Buyer now Who");
    assert.deepStrictEqual(shown("mfilter"), [], "the filters only with Transactions");
    await h.tap('[data-mview]:not([aria-selected="true"])');
    assert.deepStrictEqual(views(), ["Breakdown:false", "Transactions:true"]);
    assert.deepStrictEqual(shown("mfilter"), ["All (4)", "In (2)", "Out (2)"]);
    // All: sales and purchases together, newest first, each marked
    const items = () => [...h.R.querySelectorAll("#ov .mitem")].map((x) => `${sq(x.querySelector(".mkind").textContent).replace(/:$/, "")} ${sq(x.querySelector(".mamt").textContent)}`);
    assert.deepStrictEqual(items(), ["Sale +$60", "Purchase −$22.50", "Sale +$25", "Purchase −$14"]);
    assert.strictEqual(sq(h.R.querySelector("#ov .mmonth").textContent), "December 2026 In $85 · Spent $36.50 · Net +$48.50", "month heading: In, Spent and Net");
    await h.tap('[data-mtab="sales"]'); assert.deepStrictEqual(items(), ["Sale +$60", "Sale +$25"]);
    await h.tap('[data-mtab="buys"]'); assert.deepStrictEqual(items(), ["Purchase −$22.50", "Purchase −$14"]);
    await h.tap('[data-mtab="txn"]');
    // search and edit / delete still work in the merged list
    h.set("moneyq", "petco", "input"); await tick(); assert.deepStrictEqual(items(), ["Purchase −$22.50"], "From is searched");
    h.set("moneyq", "", "input"); await tick();
    await h.tap("#ov [data-mentry]"); await h.tap("#mentrydel"); h.card._tapTrusted = false; await h.tap("#mentrydel"); await tick(150);
    assert.ok(/Deleted/.test(h.last()), h.last()); assert.strictEqual(items().length, 3);
    await h.tap("#ov [data-mentry]"); await h.tap("#mentryedit"); assert.ok(h.R.querySelector("#ov .logedit #lesave"), "Edit opens the editor in the list");
    await h.tap("#lecancel");
    // switching back to Breakdown returns to the last Group By; the view is remembered on the device
    await h.tap('[data-mview]:not([aria-selected="true"])'); assert.ok(h.R.querySelector('[data-mtab="cat"]').classList.contains("on"));
    await h.tap('[data-mtab="buyer"]');
    // Who: sales by buyer, purchases by From (those without a From are under Not Recorded, so the rows add up; test122)
    assert.deepStrictEqual(h.rows().map((r) => r.slice(0, 4)), [["Sam", "$25", "—", "+$25"], ["Petco", "—", "$22.50", "−$22.50"], ["Not Recorded", "—", "$14", "−$14"]], "Jamie's sale was deleted above; Repashy has no From");
    assert.ok(h.R.querySelector(".mbody").textContent.includes("Purchases are listed by From"), "the note under Who");
    h.$("close").click(); await tick(); await h.tap("#moneyopen"); assert.ok(h.R.querySelector('[data-mtab="buyer"]').classList.contains("on"), "Who kept");
    // a long list: 20, then Show More
    const many = Array.from({ length: 25 }, (_, i) => buy(`2026-12-${String((i % 20) + 1).padStart(2, "0")}`, 1));
    const h2 = await boot({ tanks: TANKS, log: many }); await h2.tap("#moneyopen"); await h2.tap('[data-mview]:not([aria-selected="true"])');
    assert.strictEqual(h2.R.querySelectorAll("#ov .mitem").length, 20); await h2.tap("#txnmore"); assert.strictEqual(h2.R.querySelectorAll("#ov .mitem").length, 25);
  }

  // ---------- 3. comparisons with the period before ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    const M = h.M;
    // maths: percent for In and Spent, dollars for Net; better is green, worse red; nothing before is "none", never ∞%
    assert.deepStrictEqual(P(J(M.change(118, 100, "in"))), { text: "↑ 18%", cls: "pos" });
    assert.deepStrictEqual(P(J(M.change(80, 100, "in"))), { text: "↓ 20%", cls: "neg" });
    assert.deepStrictEqual(P(J(M.change(120, 100, "spent"))), { text: "↑ 20%", cls: "neg" }, "spending more is red");
    assert.deepStrictEqual(P(J(M.change(50, 100, "spent"))), { text: "↓ 50%", cls: "pos" });
    assert.deepStrictEqual(P(J(M.change(-10, 30, "net"))), { text: "↓ $40", cls: "neg" });
    assert.deepStrictEqual(P(J(M.change(10, -30, "net"))), { text: "↑ $40", cls: "pos" });
    assert.deepStrictEqual(P(J(M.change(25, 0, "in"))), { text: "none", cls: "" });
    assert.strictEqual(M.change(0, 0, "in"), null); assert.deepStrictEqual(P(J(M.change(5, 5, "in"))), { text: "same", cls: "" });
    assert.deepStrictEqual(P(J(M.prev({ k: "month", a: "2026-01" }))), { k: "month", a: "2025-12" }); assert.strictEqual(M.prev({ k: "all", a: "" }), null);
    await h.tap("#moneyopen");
    // December $85 / $36.50 / +$48.50 vs November $12 / $8 / +$4
    assert.deepStrictEqual(cmps(h), ["↑ 608% vs Nov|pos", "↑ 356% vs Nov|neg", "↑ $44.50 vs Nov|pos"]);
    await h.tap('[data-mper="thisYear"]');
    // 2026 $97 / $44.50 / +$52.50 vs 2025 $18 / $100 / −$82
    assert.deepStrictEqual(cmps(h), ["↑ 439% vs 2025|pos", "↓ 56% vs 2025|pos", "↑ $134.50 vs 2025|pos"]);
    await h.tap('[data-mper="all"]'); assert.strictEqual(cmps(h), null, "All Time: none");
    await h.tap('[data-mper="lastMonth"]'); await h.tap("#mprev");
    // October: nothing, November had some → the comparison says so, without a percent
    await h.tap("#mnext"); await h.tap("#mnext");
    const h3 = await boot({ tanks: TANKS, log: [sale("2026-10-02", 5), sale("2026-12-02", 10)] }); await h3.tap("#moneyopen");
    assert.deepStrictEqual(cmps(h3), ["None In Nov|", "", "↑ $10 vs Nov|pos"], "nothing before: no ∞%");
    // free: the previous period's numbers aren't shown when that period is Pro-only
    const f = await boot({ tanks: TANKS, log: LOG() }, { gate: true, pro: false });
    await f.tap("#moneyopen"); assert.ok(cmps(f), "December vs November: both free");
    await f.tap('[data-mper="thisYear"]'); assert.strictEqual(cmps(f), null, "2026 vs 2025: 2025 is Pro");
    assert.ok(!f.R.querySelector(".msum").parentNode.textContent.includes("vs 2025"));
    const j = await boot({ tanks: TANKS, log: [...LOG(), sale("2027-01-05", 10)] }, { gate: true, pro: false, now: "2027-01-15T12:00:00" });
    await j.tap("#moneyopen"); assert.ok(cmps(j) && cmps(j)[0].includes("vs Dec"), "January vs December (Last Month is free)");
    await j.tap('[data-mper="lastMonth"]'); assert.strictEqual(cmps(j), null, "December 2026 vs November 2026: November is Pro in January");
  }

  // ---------- 4. the chart: a window that never moves, a top label, no Net dots or caption; ‹ stops at the first entry ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#moneyopen");
    const order = () => [...h.R.querySelectorAll(".mbar")].map((b) => `${b.dataset.mbar}:${sq(b.querySelector(".mb-lab").textContent)}`);
    const lit = () => [...h.R.querySelectorAll(".mbar.on")].map((b) => b.dataset.mbar);
    const before = order();
    assert.strictEqual(before.length, 12); assert.strictEqual(before[0], "month:2026-01:J"); assert.strictEqual(before[11], "month:2026-12:D");
    assert.ok(!/Tallest/.test(h.R.querySelector(".mchart").textContent), "no Tallest legend");
    assert.strictEqual(sq(h.R.querySelector(".maxis").textContent), "$85", "the top of the scale");
    assert.strictEqual(sq(h.R.querySelector(".mlegend").textContent), "InSpent", "no Net in the legend");
    assert.ok(!h.R.querySelector(".mb-net") && !h.R.querySelector(".mpicked"), "no Net dots, no caption under the chart");
    // tapping a bar only moves the highlight
    await h.tap('[data-mbar="month:2026-11"]');
    assert.strictEqual(h.label(), "November 2026"); assert.deepStrictEqual(order(), before, "the bars stay put"); assert.deepStrictEqual(lit(), ["month:2026-11"]);
    await h.tap('[data-mbar="month:2026-02"]'); assert.deepStrictEqual(order(), before); assert.deepStrictEqual(lit(), ["month:2026-02"]);
    // Back To This Month: shown off This Month, gone on it
    assert.ok(h.$("mtoday") && h.$("mtoday").getAttribute("aria-label") === "Back To This Month" && sq(h.$("mtoday").textContent) === "↩ This Month");
    await h.tap("#mtoday"); assert.strictEqual(h.label(), "December 2026"); assert.ok(!h.$("mtoday"), "hidden on This Month");
    await h.tap('[data-mper="thisYear"]'); assert.ok(h.$("mtoday"), "also from a year"); await h.tap("#mtoday"); assert.strictEqual(h.label(), "December 2026");
    // ‹ from January 2026 to December 2025: the chart switches to 2025
    await h.tap('[data-mbar="month:2026-01"]'); await h.tap("#mprev");
    assert.strictEqual(h.label(), "December 2025"); assert.strictEqual(order()[0], "month:2025-01:J"); assert.deepStrictEqual(lit(), ["month:2025-12"]);
    await h.tap("#mnext"); assert.strictEqual(order()[0], "month:2026-01:J", "and back");
    // ‹ stops at the month of the earliest entry (November 2025), › at this month
    await h.tap("#mprev"); await h.tap("#mprev"); assert.strictEqual(h.label(), "November 2025");
    assert.ok(h.$("mprev").disabled, "‹ off at the first month with an entry"); await h.tap("#mprev"); assert.strictEqual(h.label(), "November 2025");
    assert.strictEqual(h.M.first(h.card._model().money.moneySales, h.card._model().money.moneySpends, "2026-12-21"), "2025-11");
    assert.ok(!h.M.canStep({ k: "month", a: "2025-11" }, -1, "2026-12-21", "2025-11") && h.M.canStep({ k: "month", a: "2025-12" }, -1, "2026-12-21", "2025-11"));
    await h.tap('[data-mper="lastYear"]'); assert.ok(h.$("mprev").disabled, "‹ off at the first year with an entry");
    assert.ok(!h.M.canStep({ k: "year", a: "2025" }, -1, "2026-12-21", "2025-11"));
    // months still to come: dimmed, not tappable, no amounts
    const j = await boot({ tanks: TANKS, log: LOG() }, { now: "2027-03-10T12:00:00" }); await j.tap("#moneyopen");
    const fut = [...j.R.querySelectorAll(".mbar.future")];
    assert.strictEqual(fut.length, 9); assert.ok(fut.every((b) => b.disabled && !b.querySelector(".mb-in")) && fut[0].dataset.mbar === "month:2027-04");
    // no data at all: ‹ is off on This Month
    const e = await boot({ tanks: TANKS }); await e.tap("#moneyopen"); assert.ok(e.$("mprev").disabled);
    const f = await boot({ tanks: TANKS, log: LOG() }, { gate: true, pro: false }); await f.tap("#moneyopen"); await f.tap('[data-mper="lastYear"]');
    assert.ok(f.R.querySelectorAll(".mbar").length === 0 && f.$("moneypro"), "a locked year: no chart, just the lock message (test122)");
  }

  // ---------- 4b. an empty period, and the Transactions filter starting on All ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#moneyopen"); await h.tap('[data-mbar="month:2026-06"]');
    assert.strictEqual(h.sum(), "In$0Spent$0Net$0"); assert.strictEqual(h.count(), "Nothing Logged In June 2026");
    assert.ok(!h.R.querySelector(".mcmps"), "no comparisons on an empty period");
    assert.strictEqual((h.R.querySelector("#ov").textContent.match(/Nothing Logged In June 2026/g) || []).length, 1, "said once, under the totals");
    await h.tap('[data-mview]:not([aria-selected="true"])');
    const empty = () => sq(h.R.querySelector(".mbody").textContent);
    assert.ok(empty().endsWith("Nothing Logged In June 2026"), empty());
    await h.tap('[data-mtab="sales"]'); assert.ok(empty().endsWith("No Sales In June 2026"), empty());
    await h.tap('[data-mtab="buys"]'); assert.ok(empty().endsWith("No Purchases In June 2026"), empty());
    // Out was the last filter picked: the next time the popup opens, Transactions starts on All
    h.$("close").click(); await tick(); await h.tap("#moneyopen");
    assert.ok(h.R.querySelector('[data-mtab="txn"]').classList.contains("on") && h.R.querySelector('[data-mview][aria-selected="true"]').textContent.includes("Transactions"), "All, in Transactions");
    // within one popup the filter picked is kept (Breakdown and back)
    await h.tap('[data-mtab="sales"]'); await h.tap('[data-mview]:not([aria-selected="true"])'); await h.tap('[data-mview]:not([aria-selected="true"])');
    assert.ok(h.R.querySelector('[data-mtab="sales"]').classList.contains("on"));
  }

  // ---------- 5. Money On The Main Page lives in the app's settings (same key, same wording) ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() }); await h.tap("#moneyopen");
    assert.ok(!h.$("moneypref"), "not in the app's Money popup");
    const html = read("app/www/index.html"), app = read("app/www/app.js");
    assert.ok(/<select class="text" id="moneytile"><option value="auto">Auto \(Big Once Something Is Sold\)<\/option><option value="show">Always Big<\/option><option value="small">Always Small<\/option><\/select>/.test(html));
    assert.ok(app.includes('const MONEY_TILE = "fishroom/pref.moneyTile";') && app.includes("card._setMoneyPref(v)"), "same key, through the card's own setter");
    // the app page drives it
    const files = { "fishroom/tanks.json": J([]) }; for (const k of ["log", "deleted", "supplies"]) files[`fishroom/${k}.json`] = "[]";
    const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
    Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
    w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } }, Share: {}, Browser: {}, App: { addListener() {}, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } } } };
    w.ARC_DEVICE_DATES = true;
    for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
    await tick(200);
    const sel = w.document.getElementById("moneytile");
    assert.strictEqual(sel.value, "auto");
    sel.value = "show"; sel.dispatchEvent(new w.Event("change")); await tick(80);
    assert.strictEqual(w.localStorage.getItem("fishroom/pref.moneyTile"), "show");
    assert.strictEqual(w.document.getElementById("toasttext").textContent, "✅ Money On The Main Page: Always Big");
    assert.strictEqual(w.document.querySelector("fish-room-card")._moneyPref(), "show", "the card follows it");
  }

  // ---------- 6. items sold and the average; per row ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() }); await h.tap("#moneyopen");
    // December: 5 + 3 items for $85
    assert.strictEqual(h.count(), "2 Sales · 2 Purchases · 8 Sold · Avg $10.63 Each");
    const T = h.M.totals(h.card._model().money.moneySales, [], { k: "month", a: "2026-12" }); assert.strictEqual(T.items, 8); assert.strictEqual(T.avg, 10.63);
    await h.tap('[data-mtab="cat"]'); assert.strictEqual(h.rows()[0][4], "2 Sales (8 Sold) · Last Dec 14");
    const h2 = await boot({ tanks: TANKS, log: [buy("2026-12-03", 5)] }); await h2.tap("#moneyopen"); assert.strictEqual(h2.count(), "1 Purchase", "no items without sales");
  }

  // ---------- 7. unit price on a row: "5 × $12 = $60", ≈ when it doesn't come out in cents ----------
  {
    const M = (await boot({ tanks: TANKS })).M;
    assert.strictEqual(M.unitText(32.5, 5), "5 × $6.50 = $32.50");
    assert.strictEqual(M.unitText(25, 3), "3 × ≈$8.33 = $25");
    assert.strictEqual(M.unitText(10, 1), ""); assert.strictEqual(M.unitText(0, 4), "");
    const h = await boot({ tanks: TANKS, log: LOG() }); await h.tap("#moneyopen"); await h.tap('[data-mtab="sales"]');
    const t = [...h.R.querySelectorAll("#ov .mitem")].map((x) => sq(x.textContent));
    assert.ok(t[0].includes("5 × $12 = $60") && t[1].includes("3 × ≈$8.33 = $25"), t.join(" | "));
  }

  // ---------- 8. share bars on breakdown rows ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() }); await h.tap("#moneyopen"); await h.tap('[data-mtab="cat"]');
    const st = (k) => h.R.querySelector(`[data-mgrp="${k}"]`).getAttribute("style");
    // the share bars were dropped (test105): rows carry no style of their own
    assert.strictEqual(st("Shrimp"), null); assert.ok(!/mshare/.test([...h.R.querySelectorAll("style")].map((x) => x.textContent).join("")));
  }

  // ---------- 9. Platform on a sale, From on a purchase ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    // the Sale form: an optional Platform with earlier ones offered
    await h.tap("#saleopen");
    const dl = [...h.R.querySelectorAll("#splatform_l option")].map((o) => o.value);
    assert.ok(h.$("splatform") && h.R.querySelector("#ov").textContent.includes("Platform (Optional)") && dl[0] === "fb" && dl.includes("AquaBid"), dl.join());
    h.$("swhat").value = "Amano Shrimp"; h.$("sqty").value = "4"; h.$("sprice").value = "20"; h.$("splatform").value = "Club Auction";
    await h.tap("#ssave"); await tick(150);
    assert.ok(/Logged/.test(h.last()), h.last());
    const saved = h.st.lists.log.map((x) => P(x.description)).find((d) => d.what === "Amano Shrimp");
    assert.strictEqual(saved.platform, "Club Auction"); assert.strictEqual(saved.type, "sale");
    // the Purchase form: From
    await h.tap("#buyopen");
    assert.ok(h.$("bseller") && h.R.querySelector("#ov").textContent.includes("From (Optional)") && [...h.R.querySelectorAll("#bseller_l option")].map((o) => o.value)[0] === "Petco");
    // purchases have a Platform too, offered from the one list the sales use
    assert.ok(h.$("bplatform") && [...h.R.querySelectorAll("#bplatform_l option")].map((o) => o.value)[0] === "Club Auction" && [...h.R.querySelectorAll("#bplatform_l option")].some((o) => o.value === "eBay"));
    h.$("bwhat").value = "Sponge Filter"; h.$("bprice").value = "9"; h.$("bseller").value = "Amazon"; h.$("bplatform").value = "eBay";
    await h.tap("#bsave"); await tick(150);
    const bought = h.st.lists.log.map((x) => P(x.description)).find((d) => d.what === "Sponge Filter");
    assert.strictEqual(bought.seller, "Amazon"); assert.strictEqual(bought.platform, "eBay"); assert.strictEqual(bought.type, "expense");
    // Edit Entry shows and saves them
    await h.tap("#moneyopen"); await h.tap('[data-mtab="txn"]');
    const row = (w) => [...h.R.querySelectorAll("#ov .mitem")].find((x) => x.textContent.includes(w));
    const edit = async (w) => { row(w).click(); await tick(); await h.tap("#mentryedit"); };
    await edit("Amano Shrimp");
    assert.strictEqual(h.$("le_platform").value, "Club Auction");
    h.$("le_platform").value = "AquaBid"; await h.tap("#lesave"); await tick(150);
    assert.strictEqual(h.st.lists.log.map((x) => P(x.description)).find((d) => d.what === "Amano Shrimp").platform, "AquaBid");
    assert.ok(sq(row("Sponge Filter").textContent).includes("Dec 21 · From Amazon · eBay"), "the purchase row reads like a sale's");
    await edit("Sponge Filter");
    assert.strictEqual(h.$("le_platform").value, "eBay"); h.$("le_platform").value = "Whatnot";
    assert.strictEqual(h.$("le_seller").value, "Amazon"); h.$("le_seller").value = ""; await h.tap("#lesave"); await tick(150);
    assert.strictEqual(h.st.lists.log.map((x) => P(x.description)).find((d) => d.what === "Sponge Filter").platform, "Whatnot");
    assert.ok(!("seller" in h.st.lists.log.map((x) => P(x.description)).find((d) => d.what === "Sponge Filter")), "cleared");
    // Platform group: the field first ("fb" → Facebook), the old guess from the note for older entries
    assert.strictEqual(h.M.platformOf({ platform: "fb" }), "Facebook"); assert.strictEqual(h.M.platformOf({ platform: "Petco Swap" }), "Expo / Swap");
    assert.strictEqual(h.M.platformOf({ platform: "Pet Shop Boys" }), "Store"); assert.strictEqual(h.M.platformOf({ platform: "Neighbour" }), "Neighbour", "an unknown name is kept as typed");
    assert.strictEqual(h.M.platformOf({ item: { _d: { note: "sold on facebook" } } }), "Facebook", "old entries: the guess");
    await h.tap('[data-mper="thisYear"]'); await h.tap('[data-mtab="platform"]');
    assert.deepStrictEqual(h.rows().map((r) => r.slice(0, 2)), [["Facebook", "$72"], ["AquaBid", "$20"], ["Whatnot", "—"], ["Not Recorded", "$25"]], "a purchase's Platform groups too (Not Recorded last)");
    assert.strictEqual(h.rows()[2][2], "$9");
    // the export: Platform and From columns
    const csv = h.card._exportData("money", "2026").text.replace(/^\uFEFF/, "").split(/\r?\n/);
    assert.strictEqual(csv[0], "Date,Kind,Tank,What,Qty,Amount $,Fee $,Category,Buyer,Platform,From,Status,Note");
    assert.ok(csv.some((l) => l.includes(",Jamie,Facebook,,")) && csv.some((l) => l.includes(",Petco,")) && csv.some((l) => l.includes("Sponge Filter") && l.includes(",Whatnot,")), csv.join("\n"));
    const logCsv = h.card._exportData("log").text.replace(/^\uFEFF/, "").split(/\r?\n/)[0];
    assert.ok(logCsv.startsWith("Date,Tank,Type,What,Count,Percent,Price,Fee,Buyer,Platform,From,Category"), logCsv);
    // AGENTS.md documents the fields
    assert.ok(/`platform`/.test(read("AGENTS.md")) && /`seller`/.test(read("AGENTS.md")) && /test104/.test(read("AGENTS.md")));
  }
  console.log("test104 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
