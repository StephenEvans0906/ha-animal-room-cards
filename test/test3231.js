// D9 systemic sweep, Reptiles dashboard card. (B) One reader per value: every stored price, quantity, count and gram weight
// is read through rNum ("$12", "1,250.50", "30g", "60%" read; "1,5", "0x10", "1e3", "abc" not), so Money, the freezer and the
// weights read old text the same way; a guard keeps screens from reading `+d.price` on their own again. (A) Competing boxes:
// the Day / Night Temps and Humidity notes stay as typed, and the targets the warnings use are shown in Details and named in
// Edit.
const fs = require("fs"), path = require("path");
const R = require("./reptile-rig.js");
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } else console.log("ok -", m); };
const src = fs.readFileSync(path.join(__dirname, "../cards/reptile-room-card.js"), "utf8");
// the guard: no screen reads a stored number with a bare "+" (typed-edit checks excepted)
const raw = src.match(/\+\(?[a-zA-Z_]+(\._d)?\.(price|qty|count|grams|preyG|unitCost|low|feedDays|refund|fee)\b/g) || [];
ok(raw.every((x) => /^\+(d\.grams|pc\.preyG)$/.test(x)), `stored numbers go through rNum (typed-edit checks and computed values excepted): ${JSON.stringify(raw)}`);
(async () => {
  const h = R.make({
    "todo.reptiles": [{ uid: "a1", summary: "Loki", description: { id: "loki", name: "Loki", species: "Ball Python", price: "$150", tempDay: "88-90°F warm hide", tgt: { tDay: [86, 92], rhDay: ["55", "65"] } } }],
    "todo.reptile_log": [
      { uid: "l1", summary: "Expense", description: { id: "e1", type: "expense", animalId: "loki", what: "Hide", price: "$1,250.50", date: "2026-12-10", sortKey: 1 } },
      { uid: "l2", summary: "Expense", description: { id: "e2", type: "expense", animalId: "loki", what: "Odd", price: "1,5", date: "2026-12-11", sortKey: 2 } },
      { uid: "l3", summary: "Weighed", description: { id: "w1", type: "weight", animalId: "loki", grams: "1500g", date: "2026-12-12", sortKey: 3 } },
    ],
  });
  await h.ready();
  const m = h.card._model ? h.card._model() : null;
  const sp = m && m.spend;
  ok(sp && sp.moneySpends.some((e) => e.price === 1250.5), "a stored \"$1,250.50\" is read as 1250.5 in Money");
  ok(sp && sp.moneyUnpriced.some((e) => e.what === "Odd") && !sp.moneySpends.some((e) => e.what === "Odd"), "\"1,5\" is never read as 15: it goes under Need A Look");
  const loki = m && m.animals.find((a) => a.name === "Loki");
  ok(loki && loki.weights.length === 1 && loki.weights[0].g === 1500, `a weight "1500g" is read: ${JSON.stringify(loki && loki.weights)}`);
  await h.click("[data-open='a1']");
  const pop = h.modal();
  ok(/Day Temp\s*88-90°F warm hide/.test(pop) && /Day Target\s*86–92°F/.test(pop) && /Day RH Target\s*55–65%/.test(pop), "Details shows the note as typed and the targets the warnings use");
  ok(/Paid\s*\$150/.test(pop), "Paid \"$150\" is read by the same reader");
  await h.click("#editbtn");
  ok(/Warnings use these numbers/.test(h.modal()), "Edit says which boxes the warnings use");
  console.log(fails ? `test3231: ${fails} FAILED` : "test3231: all passed");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
