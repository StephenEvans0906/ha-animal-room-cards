// D9 systemic sweep, Leaflitter. (B) One reader per value: stored quantities through IsopodLogic.qtyOf, typed whole numbers
// through wholeNum / wholeErr, prices through priceOf (stored) and moneyErr / moneyNum (typed), dates through careIso; a guard
// keeps the screens that read raw records (not the parsed model) from reading `+d.qty` / `+d.price` on their own again. A log
// entry dated "12/12/2026" counts in that month's Money; a Top-Up From Supply takes 1 off "2 bags". (A) Competing boxes: on
// the Available List a new Starter Size works Ready out again (a typed Ready is the keeper's own until Size changes); Edit
// Bin's Temp boxes show the range the room check reads from older text.
const fs = require("fs"), path = require("path");
const { app, tick, check, done } = require("./d9leaf.js");
const L = require("../app/www/isopodlogic.js");
// the readers
check(L.qtyOf("1,500") === 1500 && L.qtyOf("3 adults") === 3 && L.qtyOf("1,5") == null && L.qtyOf(12) === 12, "qtyOf");
check(L.wholeNum("1,000") === 1000 && Number.isNaN(L.wholeNum("1.5")) && Number.isNaN(L.wholeNum("1,5")), "wholeNum");
check(L.wholeErr("1,5", "Days") === "Days: Use A Period For Decimals (3.5)" && L.wholeErr("-2", "Days") === "Days Can't Be Negative" && L.wholeErr("200", "Days", 1, 100) === "Days Must Be 1 To 100" && L.wholeErr("50", "Days", 1, 100) === "", "wholeErr");
check(L.priceOf("$1,250.50") === 1250.5 && L.priceOf("12.99 each") == null && L.priceOf(-5) == null && L.moneyNum("$1,250.50") === "1250.50", "priceOf / moneyNum");
// the guard: raw records are read through the readers (p / e / x are the card model's parsed entries: numbers already)
const files = ["cards/isopod-room-card.js", ...["isoapp", "isobreed", "isosell", "isoscripts", "isoroom", "isoguide", "isocharts", "isolayout", "isositter", "isolabel", "isoarrive", "isotend"].map((f) => `apps/isopod/src/${f}.js`)];
const bad = [];
for (const f of files) {
  const s = fs.readFileSync(path.join(__dirname, "..", f), "utf8");
  for (const m of s.matchAll(/\+\(?([a-zA-Z_]+)(\._d)?\.(price|qty|count|starterPrice|starterSize|low|refund|fee|size)\b|replace\(\/\[\$,\]\/g/g)) if (!["p", "e", "x"].includes(m[1])) bad.push(`${f}: ${m[0]}`);
}
check(!bad.length, `no screen reads a stored number on its own: ${JSON.stringify(bad)}`);
(async () => {
  const a = await app({ freeColonies: 100 });
  await a.seed({
    tanks: [{ summary: "Zebra", d: { id: "b2", added: "2026-12-01", count: 100 } }, { summary: "Warm", d: { id: "b3", added: "2026-12-01", count: 30, care: { name: "P. laevis", temperature: "72-80°F is ideal" } } }],
    log: [{ summary: "12/12/2026 · Zebra · Sold 5 · $30", d: { type: "event", id: "e1", date: "12/12/2026", species: "Zebra", event: "Sold", qty: "5", price: "30" } }],
    supplies: [{ summary: "Leaf Litter", d: { id: "s1", qty: "2 bags" } }],
  });
  const m = a.card._model();
  const e = m.money.sales.find((x) => x.entity === "Zebra");
  check(e && e.date === "2026-12-12", `a sale dated "12/12/2026" is that day in Money: ${JSON.stringify(e && e.date)}`);
  check(JSON.parse(a.lists().log[0].description).date === "12/12/2026", "the entry keeps what was typed");
  // Top-Up From Supply on "2 bags"
  await a.open("Zebra"); a.type("#ev", "Litter / Substrate Top-Up"); a.$("#ev").dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(80);
  a.type("#fsup", a.lists().supplies[0].uid); await a.click("#logbtn", 300);
  const sup = JSON.parse(a.lists().supplies[0].description);
  check(sup.qty === 1 && sup.unit === "bags" && /Leaf Litter Now 1 bags/.test(a.toast()), `Top-Up takes 1 off "2 bags": ${a.toast()} · ${JSON.stringify(sup)}`);
  // Available List: a new Starter Size works Ready out again
  await a.closeAll(); a.card._state.isoAvail = null; a.w.ARC.ISOBREED.open(a.card, "avail"); await tick(150);
  const zi = a.$$("[data-avsize]").findIndex((el) => /Zebra/.test(el.closest(".isosell-av").textContent));
  const rd = () => a.$(`[data-avready="${zi}"]`).value;
  check(rd() === "8", `Ready at 10 ct: ${rd()}`);
  a.put(a.$(`[data-avready="${zi}"]`), "3"); await tick(40);
  check(/Zebra · 10 ct · Ask · 3 Ready/.test(a.$("#isoavtext").textContent), "a typed Ready is used");
  a.put(a.$(`[data-avsize="${zi}"]`), "20"); await tick(60);
  check(rd() === "4" && /Zebra · 20 ct · Ask · 4 Ready/.test(a.w.ARC.ISOSELL.availText(a.card, { parsed: a.card._model().parsed, live: a.card._model().bins }) || a.$("#isoavtext").textContent), `a new Starter Size works Ready out again: ${rd()}`);
  // Edit Bin shows the range the room check reads from the care card
  await a.open("Warm"); await a.click("#editbtn", 100);
  check(a.doc("gt_lo").placeholder === "72" && a.doc("gt_hi").placeholder === "80" && /uses 72–80°F from the care card/.test((a.doc("gt_from") || {}).textContent || ""), "Edit Bin shows 72–80°F from the care card");
  await a.click("#edsave", 300);
  check(!a.bins().find((b) => b.name === "Warm").d.tgt, "a save that leaves the boxes empty doesn't write a target");
  done("test3232");
})().catch((e) => { console.error(e); process.exit(1); });
