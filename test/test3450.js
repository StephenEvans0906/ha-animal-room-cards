// R9 findings 4 and 5 (Leaflitter part L 1 and 2): Edit Entry never deletes a field the form didn't show. A Note-only save on
// an older line whose event no form offers ("sold 5 · $10", "bought 10 · $30 · Orange Dairy Cow", "Fed · carrot",
// "Teleported 5") keeps its How Many, price and What, and its line keeps them. A purchase whose Category alone changes into
// Isopods gets the Purchase form's line check ("⚠️ Lines Stay Separate: Cubaris Can't Go Into Dairy Cow"). From r9L-hunt.js 1, 2.
const { app, tick, check, done } = require("./d9leaf.js");
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return {}; } };
const L1 = (id, date, sp, ev, extra = {}, summary) => ({ summary: summary || `${date} · ${sp} · ${ev}`, d: { type: "event", id, date, species: sp, event: ev, sortKey: Date.parse(`${date}T12:00:00Z`), ...extra } });
(async () => {
  const a = await app({ freeColonies: 99 });
  await a.seed({
    tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }],
    log: [
      L1("h1", "2026-12-20", "Dairy Cow", "sold", { qty: 5, price: 10 }, "Dec 20 · Dairy Cow · sold 5 · $10"),
      L1("h2", "2026-12-21", "Dairy Cow", "bought", { qty: 10, price: 30, what: "Orange Dairy Cow" }, "Dec 21 · Dairy Cow · bought 10 · $30 · Orange Dairy Cow"),
      L1("h3", "2026-12-10", "Dairy Cow", "Fed", { what: "carrot" }, "Dec 10 · Dairy Cow · Fed · carrot"),
      L1("h4", "2026-12-11", "Dairy Cow", "Teleported", { qty: 5 }, "Dec 11 · Dairy Cow · Teleported 5"),
      L1("p1", "2026-12-21", "Dairy Cow", "Bought", { qty: 5, price: 20, what: "Cubaris", cat: "Supplies" }, "Dec 21 · Dairy Cow · Bought 5 · $20 · Cubaris"),
    ],
  });
  const edit = async (id, set) => {
    await a.closeAll(); await a.tab("log");
    const it = a.lists().log.find((y) => P(y).id === id), b = it && a.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid);
    if (!b) return { err: "no ✏️" };
    await a.click(b, 150);
    for (const [k, v] of Object.entries(set)) { const el = a.$(`#le_${k}`); if (!el) return { err: `no box ${k}` }; a.type(el, v); }
    await a.click("#lesave", 300); const t = a.toast(); await tick(100);
    const now = a.lists().log.find((y) => P(y).id === id);
    return { toast: t, d: P(now), summary: now.summary };
  };
  for (const [id, keep, line] of [["h1", { qty: 5, price: 10 }, "Dec 20 · Dairy Cow · sold 5 · $10 · checked"], ["h2", { qty: 10, price: 30, what: "Orange Dairy Cow" }, "Dec 21 · Dairy Cow · bought 10 · $30 · Orange Dairy Cow · checked"], ["h3", { what: "carrot" }, "Dec 10 · Dairy Cow · Fed · carrot · checked"], ["h4", { qty: 5 }, "Dec 11 · Dairy Cow · Teleported 5 · checked"]]) {
    const r = await edit(id, { note: "checked" });
    check(!r.err && /^✅ Saved/.test(r.toast) && r.d.note === "checked" && Object.entries(keep).every(([k, v]) => r.d[k] === v), `${id}: a Note-only save keeps ${JSON.stringify(keep)}: ${r.err || r.toast} ${JSON.stringify(r.d)}`);
    check(r.summary === line, `${id}: its line keeps them: ${r.summary}`);
  }
  const before = P(a.lists().log.find((y) => P(y).id === "p1"));
  const r = await edit("p1", { cat: "Isopods" });
  check(/Lines Stay Separate: Cubaris Can't Go Into Dairy Cow/.test(r.toast) && r.d.cat === "Supplies", `only the Category into Isopods gets the line check: ${r.toast} · cat ${r.d.cat}`);
  check(JSON.stringify(P(a.lists().log.find((y) => P(y).id === "p1"))) === JSON.stringify(before), "and nothing was written");
  // the Edit Entry hook: an unchanged event strips nothing; a changed one drops the boxes the new event doesn't have
  const c = a.card;
  check(JSON.stringify(c._isoStrip({ event: "Misted & Fed", price: 5, note: "x" }, { event: "Misted & Fed" })) === JSON.stringify({ event: "Misted & Fed", price: 5, note: "x" }), "an unchanged event keeps a field the form didn't show");
  check(!("price" in c._isoStrip({ event: "Misted & Fed", price: 5 }, { event: "Sold" })), "a changed event drops the boxes it doesn't have");
  done("test3450");
})();
