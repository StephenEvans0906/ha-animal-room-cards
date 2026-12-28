// R12 blocker 1 (Leaflitter, Duet part L r12L-evswap): an entry that changed a colony's count (a Sold, Loss, Count Update,
// or a counted purchase first made a Note) keeps that count effect (fx.count), so turned into a Bought in Edit Entry it
// would be counted into the colony. It can only become a purchase of Isopods (with the line check); a Supplies / Other
// purchase is refused and the count stays. A plain Note (no count effect) still becomes any purchase.
const { app, tick, check, done } = require("./iso-kit.js");
const P = (x) => { try { return JSON.parse(typeof x === "string" ? x : x.description || "{}"); } catch (e) { return {}; } };
const sk = Date.parse("2026-12-21T19:00:00Z");
const fx = (count) => ({ bin: "Dairy Cow", at: sk, count, countNote: "" });
const E = (summary, d) => ({ summary, d: { type: "event", id: "c1", date: "2026-12-21", sortKey: sk, species: "Dairy Cow", ...d } });
async function fresh(count, entry) {
  const a = await app({ freeColonies: 99 });
  await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count } }], log: [entry] });
  a.cnt = () => P(a.lists().tanks.find((x) => x.summary === "Dairy Cow")).count;
  a.entry = () => P(a.lists().log.find((y) => P(y).id === "c1"));
  a.edit = async (set) => {
    await a.closeAll(); await a.tab("log");
    const it = a.lists().log.find((y) => P(y).id === "c1"), b = it && a.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid);
    if (!b) return "(no ✏️)";
    await a.click(b, 150);
    for (const [k, v] of Object.entries(set)) { const el = a.$(`#le_${k}`); if (!el) return `(no box ${k})`; a.type(el, v); await tick(60); }
    await a.click("#lesave", 300); const t = a.toast(); await tick(100); return t;
  };
  return a;
}
const buy = (cat, what) => ({ event: "Bought", price: "30", cat, what, qty: "30" });
(async () => {
  const cases = [
    ["Sold 5", 35, E("Dec 21 · Dairy Cow · Sold 5 · $10", { event: "Sold", qty: 5, price: 10, fx: fx(40) })],
    ["Loss 3", 37, E("Dec 21 · Dairy Cow · Loss 3", { event: "Loss", qty: 3, fx: fx(40) })],
    ["Count Update 45", 45, E("Dec 21 · Dairy Cow · Count Update 45", { event: "Count Update", qty: 45, fx: fx(40) })],
    ["a counted purchase made a Note", 50, E("Dec 21 · Dairy Cow · Note", { event: "Note", fx: fx(40) })],
  ];
  for (const [name, n, entry] of cases) for (const [cat, what] of [["Supplies", "Cubaris"], ["Supplies", "Cork Bark"], ["Other", "Dairy Cow"]]) {
    const a = await fresh(n, entry);
    const t = await a.edit(buy(cat, what));
    check(/Can Only Become A Purchase Of Isopods/.test(t) && a.cnt() === n && a.entry().event === entry.d.event, `${name} → Bought ${cat} "${what}" refused, count stays ${n}: ${t} · ${a.cnt()} · ${a.entry().event}`);
  }
  {
    const a = await fresh(35, cases[0][2]);
    const t = await a.edit(buy("Isopods", "Cubaris"));
    check(/Lines Stay Separate/.test(t) && a.cnt() === 35, `Sold → Bought Isopods "Cubaris" gets the line check: ${t} · ${a.cnt()}`);
  }
  {
    const a = await fresh(40, E("Dec 21 · Dairy Cow · Note · hello", { event: "Note", note: "hello" }));
    const t = await a.edit(buy("Supplies", "Cubaris"));
    check(/^✅ Saved/.test(t) && a.cnt() === 40 && a.entry().cat === "Supplies", `control: a plain Note becomes a Supplies purchase, not counted: ${t} · ${a.cnt()}`);
  }
  done("test3670");
})().catch((e) => { console.error(e); process.exit(1); });
