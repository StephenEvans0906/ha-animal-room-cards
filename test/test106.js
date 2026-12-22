// Money, another round (test106): What suggestions; Rename an item everywhere (Group By Item); notes only in the details
// (📝 on the row); no tank: no tank in the subline, "None" in the details; titles are just the name ("6 Sold", "Free");
// no comparison before the first entry; "N Sold"; Avg / Month and Best Month on a year or All Time; the period button's
// quiet focus; Export names and follows the period; the search placeholder; ⚙ for the dashboard's main-page setting.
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
  L({ type: "sale", date: "2026-12-14", tankId: null, what: "Cherry Shrimp", count: 5, price: 60, buyer: "Jamie", cat: "Shrimp", note: "Porch pickup" }),
  L({ type: "sale", date: "2026-12-10", tankId: null, what: "cherry shrimp", count: 2, price: 20, cat: "Shrimp" }),
  L({ type: "sale", date: "2026-12-08", tankId: null, what: "Moss Ball", count: 6, price: 0, cat: "Plants" }),
  L({ type: "expense", date: "2026-12-05", tankId: "p29", what: "Canister Filter", count: 3, price: 9, cat: "Equipment" }),
  L({ type: "expense", date: "2026-12-04", tankId: null, what: "Tubing", count: 1, price: 6, cat: "Equipment" }),
  L({ type: "sale", date: "2026-11-20", tankId: null, what: "Blue Dream", count: 10, price: 40, cat: "Shrimp" }),
  L({ type: "expense", date: "2026-06-02", tankId: "p29", what: "Light", price: 50, cat: "Equipment" }),
];
const css = (h) => [...h.R.querySelectorAll("style")].map((x) => x.textContent).join("\n");
const opts = (h, id) => [...h.R.querySelectorAll(`#${id} option`)].map((o) => o.value);
const rowOf = (h, w) => [...h.R.querySelectorAll("#ov [data-mentry]")].find((x) => x.querySelector("b").textContent === w);

(async () => {
  // ---------- 1. What: the names already used, newest first, once each; the tank's own first ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#saleopen");
    assert.strictEqual(h.$("swhat").getAttribute("list"), "swhat_l");
    assert.deepStrictEqual(opts(h, "swhat_l"), ["Cherry Shrimp", "Moss Ball", "Canister Filter", "Tubing", "Blue Dream", "Light"], "newest first, case-insensitive once");
    h.set("sfor", "p29"); await tick();
    assert.deepStrictEqual(opts(h, "swhat_l").slice(0, 2), ["Canister Filter", "Light"], "Planted 29's names first");
    h.$("close").click(); await tick(); await h.tap("#buyopen");
    assert.deepStrictEqual(opts(h, "bwhat_l")[0], "Cherry Shrimp");
    h.$("close").click(); await tick();
    // Edit Entry too
    await h.tap("#moneyopen"); await h.tap('[data-mview]:not([aria-selected="true"])');
    rowOf(h, "Tubing").click(); await tick(); await h.tap("#mentryedit");
    assert.strictEqual(h.$("le_what").getAttribute("list"), "le_what_l"); assert.ok(opts(h, "le_what_l").includes("Canister Filter"));
  }

  // ---------- 2. Rename an item everywhere (Group By Item) ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    const logs = () => h.st.lists.log.map((x) => P(x.description));
    await h.tap("#moneyopen"); await h.tap('[data-mper="all"]'); await h.tap('[data-mtab="item"]');
    h.R.querySelector('[data-mgrp="cherry shrimp"]').click(); await tick();
    await h.tap('[data-mrename="cherry shrimp"]');
    assert.strictEqual(h.$("mrnto").value, "Cherry Shrimp", "prefilled with the name shown");
    h.$("mrnto").value = "  "; await h.tap("#mrnnext"); assert.ok(/^⚠️/.test(h.last()) && h.$("mrnto"), "a name is needed");
    await h.tap("#mrncancel"); assert.ok(!h.$("mrnto") && h.R.querySelector('[data-mrename="cherry shrimp"]'), "Cancel");
    await h.tap('[data-mrename="cherry shrimp"]'); h.$("mrnto").value = "Red Cherry  Shrimp"; await h.tap("#mrnnext");
    assert.strictEqual(sq(h.R.querySelector(".mrename").textContent.split("Cancel")[0]), "Rename 2 Entries From “Cherry Shrimp” To “Red Cherry Shrimp”?");
    const before = logs().filter((d) => /cherry shrimp/i.test(d.what)).map((d) => d.updated);
    await h.tap("#mrngo"); await tick(200);
    assert.strictEqual(h.last(), "✅ Renamed 2 Entries To Red Cherry Shrimp");
    const now = logs().filter((d) => d.what === "Red Cherry Shrimp");
    assert.strictEqual(now.length, 2); assert.ok(now.every((d, i) => d.updated > before[i]), "each one stamped");
    assert.ok(h.R.querySelector('[data-mgrp="red cherry shrimp"][aria-expanded="true"]'), "the renamed row stays open");
    // merging into a name already used
    h.R.querySelector('[data-mgrp="blue dream"]').click(); await tick();
    await h.tap('[data-mrename="blue dream"]'); h.$("mrnto").value = "red cherry shrimp"; await h.tap("#mrnnext"); await h.tap("#mrngo"); await tick(200);
    assert.ok(/Renamed 1 Entry/.test(h.last()), h.last());
    assert.ok(h.rows().some((r) => r[0] === "Red Cherry Shrimp" && r[4].startsWith("3 Sales")), "merged: " + J(h.rows()));
    // a failed write: says how many were renamed
    const real = h.card._commitEdit.bind(h.card); let k = 0;
    h.card._commitEdit = async (...a) => { if (++k === 2) throw new Error("Offline"); return real(...a); };
    await h.tap('[data-mrename="red cherry shrimp"]'); h.$("mrnto").value = "Neo"; await h.tap("#mrnnext"); await h.tap("#mrngo"); await tick(200);
    assert.strictEqual(h.last(), "⚠️ Renamed 2 Of 3: Offline");
    // a sale that counts on a tank's livestock: a rename in Money changes only the entry's name, it stays on its row (test117)
    const h2 = await boot({ tanks: TANKS, log: [L({ type: "sale", date: "2026-12-12", tankId: "ra", what: "Amano", count: 2, price: 8, cat: "Shrimp" })] });
    await h2.tap("#moneyopen"); await h2.tap('[data-mtab="item"]'); h2.R.querySelector('[data-mgrp="amano"]').click(); await tick();
    await h2.tap('[data-mrename="amano"]'); h2.$("mrnto").value = "Amano Shrimp"; await h2.tap("#mrnnext"); await h2.tap("#mrngo"); await tick(200);
    assert.strictEqual(h2.last(), "✅ Renamed 1 Entry To Amano Shrimp");
  }

  // ---------- 3–5. rows: the note only in the details (📝), no tank part when there's none, titles are the name ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#moneyopen"); await h.tap('[data-mview]:not([aria-selected="true"])');
    const cs = rowOf(h, "Cherry Shrimp");
    assert.ok(!cs.textContent.includes("Porch pickup") && cs.querySelector(".mnote"), "📝, not the note");
    cs.click(); await tick(); assert.ok(h.$("mentry").textContent.includes("Porch pickup"), "the note is in the details");
    const moss = rowOf(h, "Moss Ball"), sub = (r) => sq(r.querySelector(".mi-sub").textContent);
    assert.strictEqual(sub(moss), "6 Sold · Dec 8", "no \"Plants (No Tank)\"");
    assert.strictEqual(sq(moss.querySelector(".mamt").textContent), "Free"); assert.ok(moss.querySelector(".mamt").classList.contains("muted"));
    assert.strictEqual(sq(moss.querySelector("b").textContent), "Moss Ball", "no × 6 on the title");
    assert.strictEqual(sub(rowOf(h, "Tubing")), "1 Bought · Dec 4"); assert.strictEqual(sub(rowOf(h, "Canister Filter")), "3 × $3 = $9 · Dec 5 · Planted 29");
    assert.ok(![...h.R.querySelectorAll("#ov .mitem b")].some((b) => /×/.test(b.textContent)), "no title has a count");
    moss.click(); await tick();
    const kv = Object.fromEntries([...h.$("mentry").querySelectorAll(".kv")].map((x) => [sq(x.children[0].textContent), sq(x.children[1].textContent)]));
    assert.strictEqual(kv.Tank, "None"); assert.strictEqual(sq(h.$("mentry").querySelector(".mentryamt").textContent), "Sale Free");
    // Group By Tank still lists entries without one
    await h.tap('[data-mview]:not([aria-selected="true"])'); await h.tap('[data-mtab="entity"]'); assert.ok(h.rows().some((r) => /No Tank|General/.test(r[0])));
  }

  // ---------- 6. no comparison with a period before the first entry; 7. "Sold" ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#moneyopen");
    // ($0 gifts, the 6 Moss Balls, are left out of Avg Each: $80 / 7; test122)
    assert.strictEqual(h.count(), "3 Sales · 2 Purchases · 13 Sold · Avg $11.43 Each");
    assert.ok(h.R.querySelector(".mcmps"), "December vs November: both in the data");
    await h.tap('[data-mper="thisYear"]'); assert.ok(!h.R.querySelector(".mcmps") && !/vs 2025/.test(h.R.querySelector("#ov").textContent), "2025 is before the first entry");
    await h.tap('[data-mbar="month:2026-06"]'); assert.ok(!h.R.querySelector(".mcmps"), "May is before the first entry (June)");
    await h.tap('[data-mbar="month:2026-11"]'); const c = sq(h.R.querySelector(".mcmps").textContent); assert.ok(/None In Oct/.test(c), "October is within the data: " + c);
  }

  // ---------- 8. a year or All Time: Avg / Month and Best Month ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    const m = h.card._model().money;
    // 2026 from June (the first entry) to December: 7 months, net $55
    assert.deepStrictEqual(P(J(h.M.monthly(m.moneySales, m.moneySpends, { k: "year", a: "2026" }, "2026-12-21", "2026-06"))), { months: 7, avg: 7.86, best: { ym: "2026-12", net: 65 } });
    assert.strictEqual(h.M.monthly(m.moneySales, m.moneySpends, { k: "month", a: "2026-12" }, "2026-12-21", "2026-06"), null);
    assert.strictEqual(h.M.monthly(m.moneySales, m.moneySpends, { k: "year", a: "2025" }, "2026-12-21", "2025-01").months, 12, "a past year: 12");
    await h.tap("#moneyopen"); assert.ok(!h.R.querySelector(".mmonthly"), "not on a month");
    await h.tap('[data-mper="thisYear"]'); assert.strictEqual(sq(h.R.querySelector(".mmonthly").textContent), "Avg +$8/Month · Best Month: December (+$65)"); // whole, as the summary beside it (test122)
    await h.tap('[data-mper="all"]'); assert.strictEqual(sq(h.R.querySelector(".mmonthly").textContent), "Avg +$8/Month · Best Month: December 2026 (+$65)");
  }

  // ---------- 9. the period button looks the same in every mode (no bright focus ring) ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#moneyopen"); const month = h.$("mperbtn").className;
    await h.tap("#mperbtn"); await h.tap('[data-mper="thisYear"]');
    assert.strictEqual(h.$("mperbtn").className, month); assert.strictEqual(h.R.activeElement, h.$("mperbtn"));
    assert.ok(/\.mperbtn:focus-visible \{ outline: none; \}/.test(css(h)), "no ring or box from the focus that comes back to it");
  }

  // ---------- 10. Export names the period and exports just that ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    const got = []; h.card._download = async (f) => { got.push(f); };
    await h.tap("#moneyopen");
    assert.strictEqual(sq(h.$("moneyexport").textContent), "⬇️ Export December 2026");
    await h.tap("#moneyexport"); await tick();
    assert.strictEqual(got[0].name, "siphon-money-2026-12.csv"); assert.strictEqual(got[0].text.split(/\r?\n/).filter(Boolean).length, 1 + 5, "December's 5 entries");
    await h.tap('[data-mper="thisYear"]'); assert.strictEqual(sq(h.$("moneyexport").textContent), "⬇️ Export 2026");
    await h.tap("#moneyexport"); await tick(); assert.strictEqual(got[1].name, "siphon-money-2026.csv"); assert.strictEqual(got[1].text.split(/\r?\n/).filter(Boolean).length, 1 + 7);
    await h.tap('[data-mper="all"]'); assert.strictEqual(sq(h.$("moneyexport").textContent), "⬇️ Export All Time");
    await h.tap("#moneyexport"); await tick(); assert.strictEqual(got[2].name, "siphon-money-all-time.csv");
  }

  // ---------- 11. search placeholder; 12. ⚙ for the dashboard's main-page setting ----------
  {
    const h = await boot({ tanks: TANKS, log: LOG() });
    await h.tap("#moneyopen"); await h.tap('[data-mview]:not([aria-selected="true"])');
    assert.strictEqual(h.$("moneyq").placeholder, "Search");
    h.set("moneyq", "porch", "input"); await tick(); assert.strictEqual(h.R.querySelectorAll("#ov [data-mentry]").length, 1, "notes are searched");
    // the app: the setting is on its own page, no ⚙
    assert.ok(!h.$("msettings") && !h.$("moneypref"));
    // the dashboard (no app settings page): ⚙ in the header opens it; nothing at the bottom
    h.card._hass.local = false; h.card._render(); await tick();
    assert.ok(h.$("msettings") && !h.$("moneypref"), "behind ⚙");
    assert.strictEqual(h.$("msettings").parentNode.className, "mhbtns"); assert.strictEqual(h.$("msettings").getAttribute("aria-expanded"), "false");
    await h.tap("#msettings"); assert.ok(h.$("msetpanel").contains(h.$("moneypref")) && h.$("msettings").getAttribute("aria-expanded") === "true");
    h.set("moneypref", "show", "change"); await tick(); assert.strictEqual(h.last(), "✅ Money On The Main Page: Always Big");
    await h.tap("#msettings"); assert.ok(!h.$("msetpanel"));
  }

  const ag = read("AGENTS.md");
  assert.ok(/test106/.test(ag) && /Rename/.test(ag) && /Best Month/.test(ag) && /Export <period>|Export December 2026/.test(ag));
  console.log("test106 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
