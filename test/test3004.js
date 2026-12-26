// test3004 (Duet R5 finding 10): a Sale, Trade or Loss with no How Many leaves a "20-30" count as it was: the number stays 25
// and the range stays with it (countNote, and countBase.text), so the colony still reads "25 (20-30)". An entry that does
// change the number drops the range, as before.
const assert = require("assert");
const L = require("../app/www/isopodlogic.js");
const J = JSON.stringify;
const item = (d) => ({ summary: "Dairy Cow", status: "needs_action", description: J({ id: "b", added: "Dec 1, 2026", ...d }) });
const ent = (id, event, qty) => ({ it: {}, d: { type: "event", id, species: "Dairy Cow", event, date: "2026-12-20", sortKey: Date.parse("2026-12-20T19:00:00Z"), ...(qty != null ? { qty } : {}), fx: { bin: "Dairy Cow", at: Date.parse("2026-12-20T19:00:00Z") } } });
const t0 = Date.parse("2026-12-20T18:00:00Z");
for (const ev of ["Traded", "Sold", "Loss"]) {
  const e = ent("t1", ev), r = L.IsoLogic.fix(item({ count: "20-30" }), [e], { added: [e.d], pre: { count: "20-30" }, t0 }).next;
  assert.deepStrictEqual([r.count, r.countNote, r.countBase.text], [25, "20-30", "20-30"], `${ev} with no How Many keeps 20-30`);
  // the same bin saved as the card saves it (count 25, countNote 20-30) gives the same
  const r2 = L.IsoLogic.fix(item({ count: 25, countNote: "20-30" }), [e], { added: [e.d], pre: { count: 25, countNote: "20-30" }, t0 }).next;
  assert.deepStrictEqual([r2.count, r2.countNote], [25, "20-30"], `${ev}: count 25 (20-30) stays`);
  const q = ent("t2", ev, 5), r3 = L.IsoLogic.fix(item({ count: "20-30" }), [q], { added: [q.d], pre: { count: "20-30" }, t0 }).next;
  assert.deepStrictEqual([r3.count, "countNote" in r3], [20, false], `${ev} 5 takes 5 from 25 and drops the range`);
}
// a plain number stays plain
{ const e = ent("t1", "Traded"), r = L.IsoLogic.fix(item({ count: 40 }), [e], { added: [e.d], pre: { count: 40 }, t0 }).next; assert.deepStrictEqual([r.count, "countNote" in r], [40, false]); }
// and isoLog (the script) leaves the bin alone for one with no How Many
{ const r = L.isoLog(item({ count: 25, countNote: "20-30" }), { species: "Dairy Cow", event: "Traded" }, { now: 1798000000000, today: "2026-12-26" }); assert.deepStrictEqual([r.next.count, r.next.countNote], [25, "20-30"]); }
console.log("test3004 ok");
