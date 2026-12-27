// R7 findings 8, 16 and 32 (Leaflitter, one reader per log date): an open order dated "Dec 20", "December 20", "2026/12/20"
// or "12/20/2026" shows its date on the On Order row and can be marked 📦 Arrived with the boxes as drawn; an order of
// "14 adults" pre-fills Arrived Alive with 14 (a box it takes); an Arrived dated before the order is still refused. A
// Treatment dated in those shapes runs its course note ("Day 5 Of 14"). Edit Entry's rebuilt line reads "Dec 12", never the
// raw "12/12/2026". A new DOA report starts with How Many Arrived Dead empty (never the whole sale). From Duet's
// r7L-nochange.js section 2, r7L-readers.js, d9L-editentry.js and r6L-nochange.js.
const { app, tick, check, done, P } = require("./r6leaf.js");
(async () => {
  const a = await app({ freeColonies: 99 });
  const bins = [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }];
  for (const [date, qty] of [["Dec 20", 11], ["December 20", 12], ["2026/12/20", 13], ["12/20/2026", 10], ["2026-12-20", "14 adults"]]) {
    await a.closeAll();
    await a.seed({ tanks: bins, log: [
      { summary: `${date} · Dairy Cow · Bought ${qty} · $30`, d: { type: "event", id: "o1", date, species: "Dairy Cow", event: "Bought", qty, price: 30, order: "open" } },
      { summary: `${date} · Dairy Cow · Treatment 14 days`, d: { type: "event", id: "t1", date, species: "Dairy Cow", event: "Treatment", qty: 14, note: "mites" } },
    ] });
    await a.open("Dairy Cow");
    const row = (a.$$(".modal .kv.order")[0] || {}).textContent || "", course = a.$$(".modal .note.course").map((x) => x.textContent);
    check(/Dec 20/.test(row), `order "${date}": the On Order row has its date: ${row}`);
    check(course.some((t) => /mites: Day 5 Of 14/.test(t)), `Treatment "${date}": ${JSON.stringify(course)}`);
    await a.click("[data-arrive]", 120);
    const n = parseInt(qty, 10);
    check(a.$("#oalive").value === String(n), `order of ${JSON.stringify(qty)}: Arrived Alive pre-filled ${a.$("#oalive").value}`);
    if (date === "Dec 20") {
      a.put("oarrdate", "2026-12-18"); await tick(1600); await a.click("#oarrsave", 300);
      check(/Before/.test(a.toast()) && P(a.lists().log.find((x) => P(x).id === "o1")).order === "open", `an Arrived dated before the order is refused: ${a.toast()}`);
      a.put("oarrdate", "2026-12-24");
    }
    await tick(1600); await a.click("#oarrsave", 400);
    check(/📦 Arrived: /.test(a.toast()) && P(a.lists().log.find((x) => P(x).id === "o1")).order === "arrived", `order "${date}" marked Arrived: ${a.toast()}`);
  }
  // Edit Entry's rebuilt line
  check(a.card._summaryFor({ type: "event", date: "12/12/2026", species: "Zebra", event: "Protein", note: "checked" }) === "Dec 12 · Zebra · Protein · checked", `the rebuilt line: ${a.card._summaryFor({ type: "event", date: "12/12/2026", species: "Zebra", event: "Protein", note: "checked" })}`);
  check(/^Dec 7 · /.test(a.card._summaryFor({ type: "event", date: "Dec 7", species: "Zebra", event: "Calcium" })), "a yearless date reads Dec 7");
  check(/^lots ago · /.test(a.card._summaryFor({ type: "event", date: "lots ago", species: "Zebra", event: "Calcium" })), "a date that can't be read stays as typed");
  // a new DOA report: How Many Arrived Dead starts empty
  await a.closeAll();
  await a.seed({ tanks: bins, log: [{ summary: "Dec 16 · Dairy Cow · Sold 2 · $10", d: { type: "event", id: "l9", date: "2026-12-16", species: "Dairy Cow", event: "Sold", qty: 2, price: 10 } }] });
  const SELL = a.w.ARC.ISOSELL, it = a.lists().log.find((y) => P(y).id === "l9");
  SELL.go(a.card, "saled", { isoSaleUid: it.uid }); await tick(150); a.card._state.isoSaleForm = "doa"; a.card._render(); await tick(100);
  const dead = a.doc("sd_dead");
  check(dead && dead.value === "" && /2/.test(dead.placeholder), `Arrived Dead starts empty: "${dead && dead.value}" (placeholder ${dead && dead.placeholder})`);
  a.doc("sd_doago").click(); await tick(150);
  check(/Type How Many Arrived Dead/.test(a.toast()) && !P(a.lists().log.find((y) => P(y).id === "l9")).doa, `Save with nothing typed saves no report: ${a.toast()}`);
  done("test3372");
})().catch((e) => { console.error(e); process.exit(1); });
