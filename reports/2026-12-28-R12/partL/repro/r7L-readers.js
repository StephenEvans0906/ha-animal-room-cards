// R7 part L, "two readers for one value": a log entry's date read raw (not through careIso) next to the Log's reading:
//  1. a Treatment's course note on the colony popup ("🧪 mites: Day 5 Of 14") for older date shapes;
//  2. an open order's On Order row (its date and age) for older date shapes (the Log reads them all).
// Run: REPO=<checkout> node r7L-readers.js   → out/r7L-readers.txt
const { app, tick, show } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
(async () => {
  const a = await app();
  for (const date of ["2026-12-20", "12/20/2026", "Dec 20", "2026/12/20", "December 20, 2026"]) {
    await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }], log: [
      { summary: `${date} · Dairy Cow · Treatment 14 days`, d: { type: "event", id: "t1", date, species: "Dairy Cow", event: "Treatment", qty: 14, note: "mites" } },
      { summary: `${date} · Dairy Cow · Bought 10 · $30`, d: { type: "event", id: "o1", date: date, species: "Dairy Cow", event: "Bought", qty: 10, price: 30, order: "open" } },
    ], supplies: [] });
    const m = a.card._model(), pe = m.parsed.filter((e) => e.species === "Dairy Cow").map((e) => [e.event, e.date]);
    await a.open("Dairy Cow");
    const course = a.$$(".modal .note.course").map(txt), order = a.$$(".modal .kv.order").map(txt);
    say(`date ${show(date)}: the card model reads ${show(pe)} · popup course note ${show(course)} · On Order row ${show(order)}`);
    await a.closeAll();
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "r7L-readers.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
