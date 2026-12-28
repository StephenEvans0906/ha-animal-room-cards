// R6 part L, class "two readers for one value": a colony's schedule as the card (Today, due dates) reads it and as the Pet
// Sitter Sheet (isositter.js) reads it; and the Monday reset (isoapp.js) reading Added.
// Run: REPO=<checkout> node r6L-readers2.js   → out/r6L-readers2.txt
const { app, tick, show } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
(async () => {
  const a = await app();
  const W = a.w;
  const BINS = [
    ["Added US", { id: "r1", added: "12/01/2026", count: 30, last_care: "2026-12-22" }],
    ["Added Yearless", { id: "r2", added: "Dec 7", count: 30, last_care: "2026-12-22" }],
    ["Added ISO", { id: "r3", added: "2026-12-01", count: 30, last_care: "2026-12-22" }],
    ["Every 21 Days", { id: "r4", added: "2026-12-01", count: 30, last_care: "2026-12-22", protein: "2026-12-10", every: { protein: "21 days" } }],
    ["Protein US", { id: "r5", added: "2026-12-01", count: 30, last_care: "2026-12-22", protein: "12/20/2026" }],
  ];
  await a.seed({ tanks: BINS.map(([summary, d]) => ({ summary, d })), log: [], supplies: [] });
  const m = a.card._model(), due = a.card.dueSchedule(40);
  const cardNext = (n, kind) => { const x = due.find((d) => d.items.some((i) => i.bin === n && i.kind === kind)); return x ? `${x.date}${x.items.find((i) => i.bin === n && i.kind === kind).late ? ` (${x.items.find((i) => i.bin === n && i.kind === kind).late} days late)` : ""}` : "(none in 40 days)"; };
  for (const [n] of BINS) {
    const b = m.bins.find((x) => x.summary === n), s = W.IsoSitter.sched(b, "protein");
    say(`${n} ${show({ added: b._d.added, protein: b._d.protein, every: b._d.every })}: card's next Protein ${show(cardNext(n, "Protein"))} · Pet Sitter Sheet's Protein ${show(s && { every: s.every, last: s.last, next: s.next })}`);
  }
  // the Monday reset: a bin checked off (Tended) with no misting on record, added before this week, is unchecked (due)
  const R = [["Reset ISO", "2026-12-01"], ["Reset US", "12/01/2026"], ["Reset Yearless", "Dec 1"], ["Reset Slash", "2026/12/01"]];
  await a.seed({ tanks: R.map(([summary, added], i) => ({ summary, status: "completed", d: { id: `w${i}`, added, count: 30 } })), log: [], supplies: [] });
  const n = await W.IsoApp.weeklyReset(); await tick(150);
  say(`Monday reset unchecked ${n} of ${R.length}: ${show(a.bins().map((b) => [b.name, b.d.added, b.status]))}`);
  const m2 = a.card._model();
  say(`   the card's own mist due for them: ${show(R.map(([nm]) => { const b = m2.bins.find((x) => x.summary === nm); return [nm, a.card._mistDue ? a.card._mistDue(b) : "?"]; }))}`);
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "r6L-readers2.txt"), lines.join("\n") + "\n");
  process.exit(0);
})();
