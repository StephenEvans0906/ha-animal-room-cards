// test6555 (Duet campaign 4, E5 #2 scale): with 60 bins and a year of a breeder's log (6,000 entries), a Today chip tap and
// a colony page parse the log about once per change, not once per bin and job (it parsed every entry for every bin asked
// about: 5 s a tap after a year). IsopodLogic.IsoLogic.ents keeps the log split by bin until an entry changes (an entry
// edited in place, added or removed is seen at once), and the card's model cache is checked field by field.
const L = require("./e5leaf.js"), { tick } = L;
const { check, done } = require("./iso-boot.js");
const N = 6000, LINES = ["Dairy Cow", "Rubber Ducky", "Powder Orange", "Zebra", "Magic Potion", "Panda King"];
function state() {
  const bins = [], log = [];
  for (let i = 0; i < 60; i++) bins.push({ uid: `b${i}`, summary: `${LINES[i % 6]} #${Math.floor(i / 6) + 1}`, status: "needs_action", description: JSON.stringify({ id: `bin-${i}`, added: "2026-01-02", count: 200, last_care: "2026-12-20", protein: "2026-12-10", calcium: "2026-12-01", v: 1 }) });
  const t0 = Date.parse("2026-01-03T12:00:00Z"), t1 = Date.parse("2026-12-26T12:00:00Z"), kinds = ["Misted & Fed", "Note", "Protein", "Misted & Fed", "Note", "Count Update", "Sold"];
  for (let j = 0; j < N; j++) {
    const t = t0 + Math.floor(((t1 - t0) * j) / N), date = new Date(t).toISOString().slice(0, 10), b = bins[j % 60].summary, ev = kinds[j % kinds.length];
    const d = { type: "event", id: `e${j}`, date, sortKey: t, species: b, event: ev, v: 1, ...(ev === "Note" ? { note: "Looks Fine" } : ev === "Count Update" ? { qty: 200 } : ev === "Sold" ? { qty: 0, price: 15, cat: "Isopods" } : {}) };
    log.push({ uid: `l${j}`, summary: `${date} · ${b} · ${ev}`, status: "needs_action", description: JSON.stringify(d) });
  }
  return { "fishroom/tanks.json": JSON.stringify(bins), "fishroom/log.json": JSON.stringify(log), "fishroom/supplies.json": "[]", "fishroom/deleted.json": "[]" };
}
(async () => {
  const a = await L.boot({ files: state(), now: "2026-12-28T19:00:00" });
  const W = a.w, LG = W.IsopodLogic.IsoLogic, C = a.card();
  // the cache itself: the same entries as a fresh read, and fresh again after any change
  const log = C._items("todo.isopod_log"), name = "Zebra #3";
  const plain = (items, n) => items.map((it) => ({ it, d: JSON.parse(it.description) })).filter((x) => x.d.type === "event" && x.d.species === n);
  const ids = (l) => l.map((x) => x.d.id).sort().join(",");
  check(ids(LG.ents(log, name)) === ids(plain(log, name)) && LG.ents(log, name).length === N / 60, `ents gives the bin's ${N / 60} entries`);
  const e0 = LG.ents(log, name);
  check(e0.every((x, i, l) => i === 0 || (x.d.sortKey || 0) >= (l[i - 1].d.sortKey || 0)), "oldest first");
  e0.pop(); check(LG.ents(log, name).length === N / 60, "a caller's array is its own (pop leaves the cache whole)");
  const it = log.find((x) => JSON.parse(x.description).species === name), was = it.description;
  it.description = JSON.stringify({ ...JSON.parse(was), species: "Zebra #4" });
  check(LG.ents(log, name).length === N / 60 - 1, "an entry edited in place moves to its new bin at once");
  it.description = was;
  const more = log.concat([{ uid: "lx", summary: "x", description: JSON.stringify({ type: "event", id: "ex", date: "2026-12-27", species: name, event: "Protein" }) }]);
  check(LG.ents(more, name).length === N / 60 + 1 && LG.ents(log, name).length === N / 60, "another list, another cache");
  // parses during one Today chip tap and one colony page
  let n = 0; const P = W.JSON.parse; W.JSON.parse = function (...x) { n++; return P.apply(this, x); };
  await L.today(a); const v = a.$('[data-tview="bin"]'); if (v) { v.click(); await tick(60); }
  const c = L.chips(a).find((x) => !x.done); check(!!c, "a chip to tap");
  n = 0; const t0 = Date.now(); c.el.click();
  for (let i = 0; i < 600 && !L.chips(a).some((x) => x.bin === c.bin && x.k === c.k && x.done); i++) await tick(10);
  const tap = n, ms = Date.now() - t0;
  check(L.chips(a).some((x) => x.bin === c.bin && x.k === c.k && x.done), "the chip is ticked");
  check(tap < N * 5, `a chip tap parses about the log a few times, not per bin (${tap} parses, ${ms} ms; was over a million)`);
  n = 0; await L.open(a, "Zebra #3");
  check(n < N * 4, `a colony page parses the log at most a few times (${n})`);
  n = 0; for (let i = 0; i < 50; i++) C._model();
  check(n === 0, `50 more model reads with nothing changed parse nothing (${n})`);
  W.JSON.parse = P;
  check(!a.errs.length, `no script errors (${a.errs.slice(0, 2).join(" | ")})`);
  done("test6555");
})().catch((e) => { console.error(e); process.exit(1); });
