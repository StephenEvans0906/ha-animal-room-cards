// R10 blocker 2 (Leaflitter part L 1): an online order stays a purchase of isopods. Edit Entry refuses moving an open order out
// of Isopods ("⚠️ An Online Order Stays In Isopods…"), and a What that is another line is refused on an open order whatever
// its stored Category ("⚠️ Lines Stay Separate: Cubaris Can't Go Into Dairy Cow"). From r10L-order.js.
const { app, tick, check, done } = require("./d9leaf.js");
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return {}; } };
const ord = (id, what, cat) => ({ summary: `Dec 21 · Dairy Cow · Bought 10 · $30 · ${what}`, d: { type: "event", id, date: "2026-12-21", sortKey: Date.parse("2026-12-21T19:00:00Z"), species: "Dairy Cow", event: "Bought", qty: 10, price: 30, what, cat, order: "open" } });
(async () => {
  const a = await app({ freeColonies: 99 });
  await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }, { summary: "Cubaris Rubber Ducky", d: { id: "b2", added: "2026-12-01", count: 20 } }], log: [ord("o1", "Starter Culture", "Isopods"), ord("o2", "Starter Culture", "Supplies")] });
  const edit = async (id, set) => {
    await a.closeAll(); await a.tab("log");
    const it = a.lists().log.find((y) => P(y).id === id), b = it && a.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid);
    if (!b) return { err: "no ✏️" };
    await a.click(b, 150);
    for (const [k, v] of Object.entries(set)) { const el = a.$(`#le_${k}`); if (!el) return { err: `no box ${k}` }; a.type(el, v); }
    await a.click("#lesave", 300); const t = a.toast(); await tick(100);
    return { toast: t, d: P(a.lists().log.find((y) => P(y).id === id)) };
  };
  for (const set of [{ cat: "Supplies", what: "Cubaris" }, { cat: "Other", what: "Orange Dairy Cow" }, { cat: "Supplies" }]) {
    const r = await edit("o1", set);
    check(/An Online Order Stays In Isopods/.test(r.toast) && r.d.cat === "Isopods" && r.d.what === "Starter Culture", `${JSON.stringify(set)} on an open Isopods order refused: ${r.err || r.toast}`);
  }
  const w1 = await edit("o1", { what: "Cubaris" });
  check(/Lines Stay Separate: Cubaris Can't Go Into Dairy Cow/.test(w1.toast) && w1.d.what === "Starter Culture", `What alone still refused: ${w1.toast}`);
  // an open order already stored as Supplies (a restore, older HA): its What gets the line check too
  const w2 = await edit("o2", { what: "Cubaris" });
  check(/Lines Stay Separate: Cubaris Can't Go Into Dairy Cow/.test(w2.toast) && w2.d.what === "Starter Culture", `What on a Supplies open order refused: ${w2.toast}`);
  const w3 = await edit("o2", { cat: "Isopods" });
  check(/^✅ Saved/.test(w3.toast) && w3.d.cat === "Isopods", `putting it back in Isopods is fine: ${w3.toast}`);
  const n = await edit("o1", { note: "tracking 123" });
  check(/^✅ Saved/.test(n.toast) && n.d.note === "tracking 123" && n.d.order === "open" && n.d.cat === "Isopods", `a Note on an order saves: ${n.toast}`);
  done("test3505");
})();
