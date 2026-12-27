// R10 blocker 3 (Leaflitter part L 2), the app: a Note-only (or Date-only) Edit Entry save changes only that box for every
// stored shape: an Event with outer spaces (" Sold ", "Bought "), an empty or missing Event (shown "Not Set"), and a Bin with
// outer spaces ("Dairy Cow "). Nothing is deleted, no count moves, no care date is set. From r10L-blockers.js A, r10L-hunt.js 8.
const { app, tick, check, done } = require("./d9leaf.js");
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return {}; } };
const E = (id, extra, summary) => ({ summary, d: { type: "event", id, date: "2026-12-20", sortKey: Date.parse("2026-12-20T12:00:00Z"), species: "Dairy Cow", ...extra } });
const SHAPES = [
  E("s1", { event: " Sold ", qty: 5, price: 10, buyer: "Lee", seller: "Bug Shop", what: "Starter Culture" }, "Dec 20 · Dairy Cow · Sold 5"),
  E("s2", { event: "Bought ", qty: 5, price: 10, buyer: "Lee", fee: 1.5, what: "Starter Culture" }, "Dec 20 · Dairy Cow · Bought 5"),
  E("s3", { event: "Sold ", qty: 5, price: 10, seller: "Bug Shop" }, "Dec 20 · Dairy Cow · Sold 5"),
  E("s4", { event: "", qty: 5, what: "carrot", note: "old note" }, "Dec 20 · Dairy Cow · ?"),
  E("s5", { qty: 5, what: "carrot", note: "old note" }, "Dec 20 · Dairy Cow · ?"),
  E("s6", { species: "Dairy Cow ", event: "Sold", qty: 5, price: 10 }, "Dec 20 · Dairy Cow · Sold 5"),
  E("s7", { species: " Dairy Cow", event: "Loss", qty: 3 }, "Dec 20 · Dairy Cow · Loss 3"),
  E("s8", { event: "Bought", qty: 5, price: 10, what: "Cork Bark", cat: " Supplies" }, "Dec 20 · Dairy Cow · Bought 5"),
];
(async () => {
  const a = await app({ freeColonies: 99 });
  const bin = () => P(a.lists().tanks.find((x) => x.summary === "Dairy Cow"));
  const edit = async (id, set) => {
    await a.closeAll(); await a.tab("log");
    const it = a.lists().log.find((y) => P(y).id === id), b = it && a.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid);
    if (!b) return { err: "no ✏️" };
    await a.click(b, 150);
    const ev = a.$("#le_event"), evShown = ev ? [ev.value, ev.options[ev.selectedIndex] && ev.options[ev.selectedIndex].textContent] : null;
    for (const [k, v] of Object.entries(set)) { const el = a.$(`#le_${k}`); if (!el) return { err: `no box ${k}` }; a.type(el, v); }
    await a.click("#lesave", 300); const t = a.toast(); await tick(100);
    return { toast: t, d: P(a.lists().log.find((y) => P(y).id === id)), evShown };
  };
  const strip = (b) => { const o = { ...b }; delete o.countBase; delete o.updated; delete o.v; return JSON.stringify(o); };
  for (const [label, set, allow] of [["Note", { note: "checked R10" }, ["note"]], ["Date", { date: "2026-12-22" }, ["date", "sortKey"]]]) {
    for (const sh of SHAPES) {
      await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }], log: [sh] });
      const b0 = strip(bin()), r = await edit(sh.d.id, set);
      const keys = new Set([...Object.keys(sh.d), ...Object.keys(r.d || {})]);
      const changed = [...keys].filter((k) => !["updated", "v"].includes(k) && JSON.stringify(sh.d[k]) !== JSON.stringify((r.d || {})[k]));
      const b1 = bin();
      check(!r.err && /^✅ Saved/.test(r.toast) && changed.every((k) => allow.includes(k)), `${label}-only on ${JSON.stringify(sh.d.event)} / ${JSON.stringify(sh.d.species)}: ${r.err || r.toast} · changed ${changed.join(",")}`);
      check(String(b1.count) === "40" && strip(b1) === b0, `  and Dairy Cow is untouched: ${strip(b1)}`);
      if (!sh.d.event && label === "Note") check(r.evShown && r.evShown[0] === "" && r.evShown[1] === "Not Set" && /· Not Set 5 · carrot/.test(r.toast), `  the empty Event shows Not Set: ${JSON.stringify(r.evShown)} ${r.toast}`);
    }
  }
  // a real change still works: " Sold " made a Loss drops the sale's boxes
  await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }], log: [SHAPES[0]] });
  const r = await edit("s1", { event: "Loss" });
  check(/^✅ Saved/.test(r.toast) && r.d.event === "Loss" && r.d.price == null && r.d.buyer == null, `an Event really changed still strips the sale's boxes: ${r.toast}`);
  done("test3508");
})();
