// R6 part L: the D9 findings whose repro output doesn't settle them alone.
//  a. D9 #9: a yearless Added "Dec 7": the colony's age in its popup
//  b. D9 #7: Edit Entry on an old "1,250.50" price, Note changed: what is stored and what the line says
//  c. D9 #5: "2 bags" − Used / + Bought: the stored qty and unit
//  d. D9 #10: a $0 sale in Money's Transactions reads "Free"
//  e. D9 #12: every.protein "14 days" sets the next Protein 14 days after the last
// Run: REPO=<checkout> node r6L-recheck.js   → out/r6L-recheck.txt
const { app, tick, show } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
(async () => {
  const a = await app();
  // a
  await a.seed({ tanks: [{ summary: "First Card", d: { added: "Dec 7", count: "about 40" } }, { summary: "Iso Added", d: { id: "x2", added: "2026-12-07", count: 40 } }], log: [], supplies: [] });
  for (const n of ["First Card", "Iso Added"]) { await a.open(n); const kv = a.$$(".modal .kv").map(txt).filter((t) => /Added|Age|Old/i.test(t)); say(`a. ${n}: popup rows ${show(kv)}`); await a.closeAll(); }
  // b
  await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }], log: [{ summary: "Dec 9 · Dairy Cow · Sold 10 · $1,250.50", d: { type: "event", id: "e1", date: "2026-12-09", species: "Dairy Cow", event: "Sold", qty: "10", price: "1,250.50", buyer: "Kim" } }], supplies: [] });
  await a.closeAll(); await a.tab("log");
  await a.click(a.$$("[data-editlog]")[0], 150); a.type("#le_note", "checked"); await a.click("#lesave", 300);
  const e = JSON.parse(a.lists().log[0].description);
  say(`b. Edit Entry, Note changed on price "1,250.50": toast ${show(a.toast())} · stored price ${show(e.price)} · line ${show(a.lists().log[0].summary)}`);
  // c
  await a.seed({ tanks: [], log: [], supplies: [{ summary: "Leaf Litter", d: { id: "s1", qty: "2 bags", low: "1" } }] });
  await a.tab("more");
  const btn = (attr) => a.$$(`[${attr}]`)[0];
  await a.click(btn("data-supused"), 200); const s1 = JSON.parse(a.lists().supplies[0].description);
  say(`c. "2 bags" − Used → ${show(a.toast())} · stored ${show({ qty: s1.qty, unit: s1.unit })} · row ${show(txt(a.$$(".suprow")[0]).replace(/− Used.*$/, ""))}`);
  // d
  await a.seed({ tanks: [{ summary: "Zebra", d: { id: "z1", added: "2026-12-01", count: 40 } }], log: [{ summary: "Dec 20 · Zebra · Sold 5 · $0", d: { type: "event", id: "f1", date: "2026-12-20", species: "Zebra", event: "Sold", qty: 5, price: 0, buyer: "Kim" } }], supplies: [] });
  await a.tab("money"); const mt = txt(a.sr()); say(`d. a $0 Sold in Money: ${show((mt.match(/.{0,40}Free.{0,40}/) || ["(no \"Free\" on the Money tab)"])[0])} · Need A Look shown: ${/Need A Look/.test(mt)}`);
  // e
  await a.seed({ tanks: [{ summary: "Every Text", d: { id: "t1", added: "2026-12-01", count: 30, protein: "2026-12-20", every: { protein: "14 days" } } }, { summary: "Every Num", d: { id: "t2", added: "2026-12-01", count: 30, protein: "2026-12-20", every: { protein: 14 } } }], log: [], supplies: [] });
  const due = a.card.dueSchedule(30), when = (n) => (due.find((d) => d.items.some((x) => x.bin === n && x.kind === "Protein")) || {}).date;
  say(`e. Protein last 2026-12-20, every "14 days" → next ${show(when("Every Text"))} · every 14 → next ${show(when("Every Num"))}`);
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "r6L-recheck.txt"), lines.join("\n") + "\n");
  process.exit(0);
})();
