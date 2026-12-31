// Money polish (test105): rows open an entry sheet (details, Edit, Delete) instead of ✏️ / ✕; Purchase and Sale in a
// sticky footer; Group By as one segmented row (with Item); categories guessed from history; one shaded share bar; dots
// instead of pills; "To" a buyer; In green / Spent orange; month headings; one summary line; form labels and "each";
// Fees (fee) in Net; repeat buyers; Need A Look.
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
  L({ type: "sale", date: "2026-12-14", tankId: "ra", what: "Cherry Shrimp", count: 5, price: 60, fee: 6, buyer: "Jamie", platform: "fb", cat: "Shrimp", note: "Porch pickup" }),
  L({ type: "sale", date: "2026-12-10", tankId: "ra", what: "cherry shrimp", count: 2, price: 20, buyer: "jamie", cat: "Shrimp" }),
  L({ type: "sale", date: "2026-12-08", tankId: "p29", what: "Java Moss", price: 12, buyer: "Sam", cat: "Plants" }),
  L({ type: "expense", date: "2026-12-05", tankId: "p29", what: "Canister Filter", price: 120, cat: "Equipment", seller: "Petco" }),
  L({ type: "expense", date: "2026-12-04", tankId: null, what: "Tubing", price: 6, cat: "Other" }),
  L({ type: "expense", date: "2026-12-03", tankId: null, what: "Heater" }),
  L({ type: "sale", date: "2026-11-20", tankId: "ra", what: "Blue Dream", count: 10, price: 40, buyer: "Alex", cat: "Shrimp" }),
];
const css = (h) => [...h.R.querySelectorAll("style")].map((x) => x.textContent).join("\n");

(async () => {
  // ---------- 1. a row opens the entry sheet: every detail, Edit, Delete (tap twice) ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#moneyopen"); await h.tap('[data-mview]:not([aria-selected="true"])');
    assert.ok(h.R.querySelector("#ov [data-mentry]") && !h.R.querySelector("#ov .mbody [data-editlog], #ov .mbody [data-del]"), "no ✏️ / ✕ on the rows");
    const row = (w) => [...h.R.querySelectorAll("#ov [data-mentry]")].find((x) => x.textContent.includes(w));
    assert.strictEqual(row("Cherry Shrimp").tagName, "BUTTON");
    assert.strictEqual(row("Cherry Shrimp").getAttribute("aria-expanded"), "false");
    row("Cherry Shrimp").focus(); row("Cherry Shrimp").click(); await tick();
    // the details open right under the row, in the list (they scroll with it: not a fixed sheet)
    const sheet = h.$("mentry"); assert.ok(sheet, "the details open");
    assert.strictEqual(row("Cherry Shrimp").nextElementSibling, sheet, "right under its row");
    assert.ok(sheet.closest(".mbody") && !h.R.querySelector(".mentryback") && !/\.mentry \{[^}]*position: fixed/.test(css(h)), "inline");
    assert.strictEqual(row("Cherry Shrimp").getAttribute("aria-expanded"), "true"); assert.strictEqual(row("Cherry Shrimp").getAttribute("aria-controls"), "mentry");
    const kv = Object.fromEntries([...sheet.querySelectorAll(".kv")].map((k) => [sq(k.children[0].textContent), sq(k.children[1].textContent)]));
    assert.deepStrictEqual(kv, { Date: "Mon, Dec 14", Tank: "Rack A", Category: "Shrimp", "How Many": "5", Each: "$12", Buyer: "Jamie · Bought 2 Times", Platform: "Facebook", Fees: "$6 · You Kept $54", Note: "Porch pickup" });
    assert.ok(sq(sheet.querySelector(".mentryamt").textContent) === "Sale +$60");
    assert.strictEqual(h.R.activeElement && h.R.activeElement.dataset.mentry, row("Cherry Shrimp").dataset.mentry, "focus stays on the row");
    // tapping another row moves the details there (one at a time); tapping it again closes them
    row("Canister Filter").click(); await tick();
    assert.strictEqual(row("Canister Filter").nextElementSibling, h.$("mentry")); assert.strictEqual(row("Cherry Shrimp").getAttribute("aria-expanded"), "false");
    assert.strictEqual(h.R.querySelectorAll("#mentry").length, 1);
    row("Canister Filter").click(); await tick(); assert.ok(!h.$("mentry") && row("Canister Filter").getAttribute("aria-expanded") === "false", "closed again");
    // it stays open while the popup redraws
    row("Cherry Shrimp").click(); await tick(); h.card._render(); await tick(); assert.ok(h.$("mentry") && row("Cherry Shrimp").nextElementSibling === h.$("mentry"));
    // Edit: the usual Edit Entry, in the row
    row("Java Moss").click(); await tick(); await h.tap("#mentryedit");
    assert.ok(!h.$("mentry") && h.R.querySelector("#ov .mbody .logedit #lesave"));
    h.$("le_price").value = "15"; await h.tap("#lesave"); await tick(150); assert.ok(/Saved/.test(h.last()), h.last());
    // Delete: tap twice, with a toast; the first tap only arms it (and goes back after 5 seconds)
    row("Java Moss").click(); await tick(); await h.tap("#mentrydel");
    assert.ok(h.$("mentry") && h.$("mentrydel").textContent === "Tap Again To Delete" && h.$("mentrydel").classList.contains("on"));
    h.card._tapTrusted = false; await h.tap("#mentrydel"); await tick(150);
    assert.ok(/Deleted/.test(h.last()), h.last()); assert.ok(!h.$("mentry") && !row("Java Moss"));
  }

  // ---------- 2. Purchase and Sale always in reach; 3. Group By on one line, with Item ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#moneyopen");
    // in the header, beside the title and left of ✕ (no floating footer)
    const hb = h.R.querySelector("#ov .mhead .mhbtns");
    assert.deepStrictEqual([...hb.children].map((b) => b.id), ["moneybuy", "moneysale", "close"]);
    assert.strictEqual(h.$("moneybuy").getAttribute("aria-label"), "Purchase"); assert.strictEqual(sq(h.$("moneysale").textContent), "💵 Sale");
    assert.ok(!h.R.querySelector(".mfoot") && !/position: sticky/.test(css(h).slice(css(h).indexOf(".mhbtns"))), "no sticky footer");
    assert.ok(/@container \(max-width: 34ch\) \{ \.mhbtns \.mhl \{ display: none; \}/.test(css(h)), "icons only when there's little room");
    assert.strictEqual(h.R.querySelectorAll("#moneybuy").length, 1);
    await h.tap("#moneysale"); assert.ok(h.$("ssave"), "Sale opens");
    h.$("close").click(); await tick(); await h.tap("#moneyopen"); await h.tap("#moneybuy"); assert.ok(h.$("bsave"), "Purchase opens");
    h.$("close").click(); await tick(); await h.tap("#moneyopen");
    const seg = h.R.querySelector(".mgroupby");
    assert.ok(seg.classList.contains("mseg") && /\.msubtabs\.mseg \{ flex-wrap: nowrap;/.test(css(h)), "one segmented row");
    assert.deepStrictEqual([...seg.querySelectorAll("[data-mtab]")].map((b) => sq(b.textContent)), ["Category", "Tank", "Item", "Who", "Platform"]);
    assert.ok(!seg.querySelector(".muted"), "no label taking room");
  }

  // ---------- 4. the Sale and Purchase categories follow history ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#saleopen");
    const cat = () => h.$("scat").value, type = (v) => { h.$("swhat").value = v; h.$("swhat").dispatchEvent(new h.w.Event("input")); };
    assert.strictEqual(cat(), "Other", "nothing to go on");
    type("java moss"); assert.strictEqual(cat(), "Plants", "the last sale of that name (case ignored)");
    type("Something New"); assert.strictEqual(cat(), "Other");
    // a tank: its last sale's category
    h.set("sfor", "p29"); await tick(); assert.strictEqual(cat(), "Plants", "Planted 29's last sale");
    // picked by hand: never changed again
    h.set("scat", "Fish"); await tick(); type("Java Moss"); assert.strictEqual(cat(), "Fish", "a hand pick stays");
    h.$("close").click(); await tick();
    assert.strictEqual(h.card._lastCat(["sale"], "ra", ""), "Shrimp"); assert.strictEqual(h.card._lastCat(["sale"], "", "CHERRY  shrimp"), "Shrimp");
    // a purchase: the last purchase of that name
    await h.tap("#buyopen");
    h.$("bwhat").value = "canister filter"; h.$("bwhat").dispatchEvent(new h.w.Event("input")); assert.strictEqual(h.$("bcat").value, "Equipment");
    h.set("bcat", "Food"); await tick(); h.$("bwhat").value = "Canister Filter"; h.$("bwhat").dispatchEvent(new h.w.Event("input")); assert.strictEqual(h.$("bcat").value, "Food", "a hand pick stays");
  }

  // ---------- 5–10. presentation: share bar, dots, "To", colours, month headings, one summary line ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#moneyopen");
    assert.strictEqual(h.count(), "3 Sales · 2 Purchases · 7 Sold · Avg $11.43 Each", "one line (the unpriced Heater isn't counted)");
    await h.tap('[data-mtab="cat"]');
    const r = h.R.querySelector('[data-mgrp="Shrimp"]');
    assert.ok(!r.getAttribute("style") && !/mshare/.test(css(h)), "no share bar (it cut through the amounts on a wide screen)");
    assert.ok(r.children[1].classList.contains("inc") && h.R.querySelector('[data-mgrp="Equipment"]').children[2].classList.contains("outc"), "In green, Spent orange");
    await h.tap('[data-mview]:not([aria-selected="true"])');
    const rows = [...h.R.querySelectorAll("#ov .mitem")];
    assert.ok(!h.R.querySelector(".mtag"), "no pills");
    assert.ok(rows.every((x) => x.querySelector(".mdot2")), "a dot on every row");
    const byName = (w) => rows.find((x) => x.textContent.includes(w));
    assert.ok(byName("Cherry Shrimp").querySelector(".mdot2.in") && byName("Canister Filter").querySelector(".mdot2.out"));
    assert.ok(sq(byName("Cherry Shrimp").textContent).includes("To Jamie") && !/→/.test(h.R.querySelector("#ov .mbody").textContent), "To a buyer");
    assert.ok(sq(byName("Canister Filter").textContent).includes("From Petco"));
    assert.ok(byName("Cherry Shrimp").querySelector(".mamt.inc") && byName("Canister Filter").querySelector(".mamt.outc"), "amounts coloured");
    const mh = h.R.querySelector("#ov .mmonth");
    assert.strictEqual(sq(mh.querySelector(".mmonth-l").textContent), "December 2026"); assert.strictEqual(sq(mh.querySelector(".mmonth-r").textContent), "In $92 · Spent $132 · Net −$40", "Spent includes the $6 fees");
    assert.ok(!h.R.querySelector("#ov .mbody .sect"), "not the old upper-case heading");
    // a trade has its own colour
    const iso = /\.mdot2\.trade \{ background: var\(--info-color/.test(css(h)); assert.ok(iso);
  }

  // ---------- 11. forms: "(Optional)" in labels, "= $5.25 each" ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#saleopen");
    const lab = (id) => sq(h.$(id).closest("label").childNodes[0].textContent);
    assert.strictEqual(lab("sbuyer"), "Buyer (Optional)"); assert.strictEqual(lab("splatform"), "Platform (Optional)"); assert.strictEqual(lab("sfee"), "Fees $ (Optional)"); assert.strictEqual(lab("snote"), "Note (Optional)");
    assert.ok(!/Optional/.test(h.$("sbuyer").placeholder + h.$("splatform").placeholder + h.$("sfee").placeholder), "not in the placeholders");
    const put = (id, v) => { h.$(id).value = v; h.$(id).dispatchEvent(new h.w.Event("input")); };
    assert.strictEqual(h.$("seach").textContent, "");
    put("sqty", "4"); put("sprice", "21"); assert.strictEqual(h.$("seach").textContent, "= $5.25 each");
    put("sqty", "3"); put("sprice", "10"); assert.strictEqual(h.$("seach").textContent, "= ≈$3.33 each");
    put("sqty", "1"); assert.strictEqual(h.$("seach").textContent, "", "not for one");
    h.$("close").click(); await tick(); await h.tap("#buyopen");
    assert.strictEqual(sq(h.$("bseller").closest("label").childNodes[0].textContent), "From (Optional)");
    put("bqty", "2"); put("bprice", "9"); assert.strictEqual(h.$("beach").textContent, "= $4.50 each");
  }

  // ---------- 12. Group By Item ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#moneyopen"); await h.tap('[data-mtab="item"]');
    const names = h.rows().map((r) => r[0]);
    assert.ok(names.includes("Cherry Shrimp") && !names.includes("cherry shrimp"), "one row for both spellings, the capitalised one shown: " + names);
    const cs = h.rows().find((r) => r[0] === "Cherry Shrimp");
    assert.deepStrictEqual(cs.slice(1, 4), ["$80", "$6", "+$74"], "Spent includes the row's fees: In − Spent = Net");
    assert.ok(cs[4].includes("2 Sales (7 Sold)") && cs[4].includes("Fees $6"));
    assert.strictEqual(h.M.itemKey({ what: "  Cherry   SHRIMP " }), "cherry shrimp");
    h.R.querySelector('[data-mgrp="cherry shrimp"]').click(); await tick();
    assert.strictEqual(h.R.querySelectorAll(".mdrill [data-mentry]").length, 2, "drills down like the others");
  }

  // ---------- 13. Fees ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    const M = h.M, m = h.card._model().money, dec = { k: "month", a: "2026-12" };
    const T = M.totals(m.moneySales, m.moneySpends, dec);
    assert.strictEqual(T.fees, 6); assert.strictEqual(T.spent, 132, "Spent includes the fees"); assert.strictEqual(T.buys, 126); assert.strictEqual(T.net, Math.round((92 - 132) * 100) / 100, "Net = In − Spent");
    assert.strictEqual(M.bars(m.moneySales, m.moneySpends, dec, "2026-12-21")[11].spent, 132, "the Spent bar includes fees");
    assert.ok(sq(h.$("moneyopen").textContent).includes("−$40"), "the tile's Net too: " + sq(h.$("moneyopen").textContent));
    assert.ok(h.$("moneyopen").getAttribute("aria-label").includes("This Month In $92, Spent $132, Net −$40"), "the tile's Spent includes fees");
    await h.tap("#moneyopen");
    assert.strictEqual(h.sum(), "In$92Spent$132incl.$6FeesNet−$40");
    assert.ok(sq(h.R.querySelector(".mfee").textContent) === "incl. $6 Fees");
    await h.tap('[data-mtab="cat"]'); assert.strictEqual(h.rows().find((r) => r[0] === "Shrimp").slice(0, 4).join(" "), "Shrimp $80 $6 +$74", "a row's Spent includes its fees");
    // the Sale form: Fees saved as fee (a number), price stays what the buyer paid
    h.$("close").click(); await tick(); await h.tap("#saleopen");
    h.$("swhat").value = "Amano"; h.$("sqty").value = "2"; h.$("sprice").value = "30"; h.$("sfee").value = "4.50";
    await h.tap("#ssave"); await tick(150); assert.ok(/Logged/.test(h.last()), h.last());
    const d = h.st.lists.log.map((x) => P(x.description)).find((x) => x.what === "Amano");
    assert.strictEqual(d.fee, 4.5); assert.strictEqual(d.price, 30);
    await h.tap("#saleopen"); h.$("swhat").value = "Bad"; h.$("sprice").value = "3"; h.$("sfee").value = "abc"; await h.tap("#ssave"); await tick();
    assert.ok(/^⚠️/.test(h.last()) && !h.st.lists.log.some((x) => P(x.description).what === "Bad"), "a bad fee is refused: " + h.last());
    h.$("close").click(); await tick();
    // Edit Entry shows and saves it
    await h.tap("#moneyopen"); await h.tap('[data-mview]:not([aria-selected="true"])');
    [...h.R.querySelectorAll("#ov [data-mentry]")].find((x) => x.textContent.includes("Amano")).click(); await tick(); await h.tap("#mentryedit");
    assert.strictEqual(h.$("le_fee").value, "4.5"); h.$("le_fee").value = "5"; await h.tap("#lesave"); await tick(150);
    assert.strictEqual(h.st.lists.log.map((x) => P(x.description)).find((x) => x.what === "Amano").fee, 5);
    // the exports: a Fee column
    const csv = h.card._exportData("money", "2026").text.replace(/^\uFEFF/, "").split(/\r?\n/);
    assert.ok(csv[0].includes(",Amount $,Fee $,") && csv.some((l) => l.includes("Amano") && l.includes(",30,5,")), csv.join("\n"));
    assert.ok(h.card._exportData("log").text.split(/\r?\n/)[0].includes(",Price,Fee,"));
  }

  // ---------- 14. repeat buyers ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#moneyopen"); await h.tap('[data-mtab="buyer"]');
    const jamie = h.rows().find((r) => r[0] === "Jamie"), sam = h.rows().find((r) => r[0] === "Sam");
    assert.ok(jamie[4].startsWith("Repeat · 2 Sales") && !sam[4].includes("Repeat"), jamie[4]);
  }

  // ---------- 15. Need A Look ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#moneyopen");
    // December: Java Moss (no How Many), Heater (no price, no category); Tubing (Other, picked) is fine (Stephen 2026-12-30)
    assert.strictEqual(sq(h.$("mattn").textContent), "⚠️ 2 Need A Look");
    await h.tap("#mattn");
    assert.ok(h.R.querySelector('[data-mview][aria-selected="true"]').textContent.includes("Transactions"));
    assert.ok(h.$("mattnclear") && !h.R.querySelector(".mfilter [data-mtab].on"), "the filter chip is on instead");
    const rows = [...h.R.querySelectorAll("#ov .mbody [data-mentry]")].map((x) => sq(x.textContent));
    assert.strictEqual(rows.length, 2);
    assert.ok(rows.find((t) => t.includes("Java Moss")).includes("Missing: How Many"));
    assert.ok(!rows.some((t) => t.includes("Tubing")), "a category of Other is not missing");
    const heater = rows.find((t) => t.includes("Heater")); assert.ok(heater.includes("Missing: Price · Category") && heater.includes("No Price"), heater);
    // an unpriced entry opens too, and its sheet says what's missing
    [...h.R.querySelectorAll("#ov .mbody [data-mentry]")].find((x) => x.textContent.includes("Heater")).click(); await tick();
    assert.ok(h.$("mentry").textContent.includes("Missing: Price · Category"));
    [...h.R.querySelectorAll("#ov .mbody [data-mentry]")].find((x) => x.textContent.includes("Heater")).click(); await tick(); assert.ok(!h.$("mentry"));
    await h.tap("#mattnclear"); assert.ok(!h.$("mattnclear") && h.R.querySelectorAll("#ov .mbody [data-mentry]").length === 5, "back to all (an unpriced entry is only under Need A Look)");
    // a filter chip clears it too; a month with nothing to fix has no link
    await h.tap("#mattn"); await h.tap('[data-mtab="sales"]'); assert.ok(!h.$("mattnclear"));
    await h.tap("#mprev"); assert.ok(!h.$("mattn"), "November is complete");
    assert.deepStrictEqual(P(J(h.M.needs({ price: 5, cat: "Fish", qty: 0 }, true))), ["How Many"]);
    assert.deepStrictEqual(P(J(h.M.needs({ price: 5, cat: "Fish", isTrade: true }, true))), [], "a trade needs no How Many");
  }

  // ---------- a row doesn't repeat the tank when it is the item's name; huge percents become dollars ----------
  {
    const T2 = [...TANKS, rec("Yellow Golden Back", { id: "ygb", name: "Yellow Golden Back", group: "Shrimp" })];
    const h = await boot({ tanks: T2, log: [L({ type: "sale", date: "2026-12-02", tankId: "ygb", what: "yellow golden back ", count: 3, price: 15, cat: "Shrimp" }), L({ type: "sale", date: "2026-12-03", tankId: "ygb", what: "Snails", count: 3, price: 6, cat: "Snails" })] });
    await h.tap("#moneyopen"); await h.tap('[data-mview]:not([aria-selected="true"])');
    const subs = [...h.R.querySelectorAll("#ov .mi-sub")].map((x) => sq(x.textContent));
    assert.ok(subs.some((t) => t === "3 × $5 = $15 · Dec 2"), "no tank when it is the name: " + subs.join(" | "));
    assert.ok(subs.some((t) => t.includes("Dec 3 · Yellow Golden Back")), "the tank when it isn't");
    const M = h.M;
    assert.deepStrictEqual(P(J(M.change(535, 26.5, "in"))), { text: "↑ $508.50", cls: "pos" }, "1919%: dollars");
    assert.deepStrictEqual(P(J(M.change(100, 10, "in"))), { text: "↑ 900%", cls: "pos" }, "900%: still a percent");
    assert.deepStrictEqual(P(J(M.change(20, 1, "spent"))), { text: "↑ $19", cls: "neg" });
    assert.deepStrictEqual(P(J(M.change(1, 30, "in"))), { text: "↓ 97%", cls: "neg" }, "a fall is at most 100%");
  }

  // ---------- AGENTS.md ----------
  const ag = read("AGENTS.md");
  assert.ok(/test105/.test(ag) && /`fee`/.test(ag) && /Need A Look/.test(ag) && /opens its details right under it/.test(ag) && !/entry sheet/.test(ag));
  console.log("test105 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
