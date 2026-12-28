// R11 findings 10 and 14 (part L 4, 6, 7): with the kit, Money's tiles count as See All Money does (a trade is a Trade, not a
// Sale; a sale's fee is a Fee, not a Purchase); Latest shows a $0 trade as "Trade", never "+$0"; the Log's filter chips put
// every event under a chip besides All: Arrived (Counts, Sales), Selected (Counts), Treatment (Problems), Note (Notes).
const { app, tick, check, done } = require("./iso-kit.js");
const sk = (date) => Date.parse(`${date}T19:00:00Z`);
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "(none)");
const ev = (id, date, species, event, extra = {}) => ({ summary: `${date} · ${species || "General"} · ${event}`, d: { type: "event", id, date, sortKey: sk(date), species, event, ...extra } });
(async () => {
  {
    const a = await app({ freeColonies: 99 });
    await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-11-01", count: 40 } }], log: [ev("s1", "2026-12-20", "Dairy Cow", "Sold", { qty: 5, price: 50, buyer: "Lee", fee: 6.5, cat: "Isopods" }), ev("t1", "2026-12-21", "Dairy Cow", "Traded", { qty: 3, what: "Dairy Cow", buyer: "Kim", cat: "Isopods" })] });
    await a.tab("money");
    const t = a.$$(".k-stats.k-money .k-stat").map(txt);
    check(/1 Sale · 1 Trade/.test(t[0]) && !/2 Sales/.test(t[0]), `In: a trade is a Trade: "${t[0]}"`);
    check(/1 Fee/.test(t[1]) && !/Purchase/.test(t[1]), `Spent: a fee is a Fee, not a Purchase: "${t[1]}"`);
    const latest = txt(a.$(".iso-money .k-group"));
    check(!/\+\$0\b/.test(latest) && /Trade/.test(a.$$(".iso-money .k-row-amt").map(txt).join("|")), `Latest shows the trade as Trade: "${latest}"`);
    check(/\+\$50/.test(latest), "and the sale as +$50");
  }
  {
    const a = await app({ freeColonies: 99 });
    await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-11-01", count: 40 } }], log: [ev("p1", "2026-12-18", "", "Bought", { price: 12, what: "Leaf Litter", cat: "Supplies" }), ev("p2", "2026-12-19", "", "Bought", { price: 8, what: "Cork Bark", cat: "Supplies" })] });
    await a.tab("money");
    const t = a.$$(".k-stats.k-money .k-stat").map(txt);
    check(/2 Purchases/.test(t[1]) && /Nothing Sold/.test(t[0]), `control: purchases still count: "${t[0]}" | "${t[1]}"`);
  }
  {
    const a = await app({ freeColonies: 99 });
    const evs = ["Misted & Fed", "Protein", "Calcium", "Count Update", "Sold", "Bought", "Traded", "Mancae Spotted", "Mold / Mites", "Problem Cleared", "Litter / Substrate Top-Up", "Treatment", "Split", "Split In", "Selected", "Arrived", "Loss", "Note", "Added"];
    await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-11-01", count: 40 } }, { summary: "Dairy Cow #2", d: { id: "b2", added: "2026-11-01", count: 4 } }], log: evs.map((e, i) => ev(`f${i}`, "2026-12-20", "Dairy Cow", e, { qty: 1, price: 1, note: `ev ${i}x` })) });
    await a.tab("log");
    const chips = a.$$("[data-isologf]").map((c) => c.dataset.isologf), shownBy = {};
    for (const k of chips) { await a.click(a.$(`[data-isologf="${k}"]`), 100); shownBy[k] = evs.filter((e, i) => a.sr().textContent.includes(`ev ${i}x`)); }
    const none = evs.filter((e) => !chips.filter((k) => k !== "all").some((k) => shownBy[k].includes(e)));
    check(!none.length, `every event is under a chip besides All (none left: ${none.join(", ") || "-"})`);
    check(chips.includes("notes") && shownBy.notes.join() === "Note", `Notes shows the Note: ${(shownBy.notes || []).join()}`);
    check(["Arrived", "Selected"].every((e) => shownBy.counts.includes(e)) && shownBy.sales.includes("Arrived") && shownBy.problems.includes("Treatment"), "Arrived and Selected under Counts, Arrived under Sales, Treatment under Problems");
    const b = a.$('[data-isologf="notes"]'); check(b && b.textContent === "Notes" && b.getAttribute("aria-pressed") !== null, "the chip reads Notes, a toggle");
  }
  done("test3624");
})();
