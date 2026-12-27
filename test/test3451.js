// R9 finding 7 (Leaflitter part L 3): isoLog (script.isopod_log's copy; the live YAML:
// docs/playbook/ha-prompt-2026-12-27-r9-leaflitter.md) reads Category as the forms offer it, case, spaces and a plural ignored:
// "isopods", "ISOPODS", "Isopod" are Isopods, so another line's purchase is refused and a Starter Culture is counted in. A
// sale or purchase Category the forms don't offer is refused; Category and Pair are capped at 200 like What. The app's line
// check (lineIssues), Money and the card's Edit Entry read a stored "isopods" the same way. From r9L-hunt.js 3, r9L-voice.js.
const { app, check, done } = require("./r6leaf.js");
(async () => {
  const a = await app({ freeColonies: 99 });
  const L = a.w.IsopodLogic;
  const bd = { id: "b1", added: "2026-12-01", count: 40 }, bin = { summary: "Dairy Cow", description: JSON.stringify(bd), status: "needs_action" };
  const log = (input, b = bin) => L.isoLog(b, input, { today: "2026-12-24", now: Date.UTC(2026, 11, 24, 17), bins: [bin] });
  for (const c of ["Isopods", "isopods", "ISOPODS", "Isopod", " isopods "]) {
    const r = log({ species: "Dairy Cow", event: "Bought", quantity: "10", price: "30", what: "Orange Dairy Cow", cat: c });
    check(!r.ok && /isn't Dairy Cow's species, morph or line/.test(r.error), `cat ${JSON.stringify(c)}: another line refused (${r.ok ? "ok" : r.error})`);
    const s = log({ species: "Dairy Cow", event: "Bought", quantity: "10", price: "30", what: "Starter Culture", cat: c });
    check(s.ok && s.entry.cat === "Isopods" && String(s.next.count) === "50", `cat ${JSON.stringify(c)}: a Starter Culture is counted in, stored Isopods (${s.ok ? `${s.entry.cat} ${s.next.count}` : s.error})`);
  }
  const sup = log({ species: "Dairy Cow", event: "Bought", quantity: "2", price: "8", what: "Cork Bark", cat: "supply" });
  check(sup.ok && sup.entry.cat === "Supplies" && String(sup.next.count) === "40", `"supply" is Supplies and counts nothing (${sup.ok ? sup.entry.cat : sup.error})`);
  for (const [input, err] of [
    [{ event: "Sold", price: "5", cat: "Teleporters" }, "Category Must Be One Of Isopods, Other"],
    [{ event: "Bought", price: "5", cat: "Livestock" }, "Category Must Be One Of Isopods, Supplies, Food, Substrate, Enclosure, Other"],
    [{ event: "Bought", price: "5", cat: "C".repeat(5000) }, "Category Can Be At Most 200 Characters"],
    [{ species: "Dairy Cow", event: "Sold", quantity: "1", price: "5", pair: "P".repeat(5000) }, "Pair Can Be At Most 200 Characters"],
  ]) { const r = log(input, input.species ? bin : null); check(!r.ok && r.error === err, `${input.event} ${String(input.cat || "pair").slice(0, 12)} → ${r.ok ? "ok" : r.error}`); }
  check(L.catOf("Other", "Sold") === "Other" && L.catOf("", "Sold") === "" && L.catOf("Food", "Sold") === null && L.isoCat(undefined) && L.isoCat("isopod") && !L.isoCat("Food"), "catOf / isoCat");
  // a stored "isopods" purchase is one of isopods everywhere: the app's line check and Money's category
  await a.seed({ tanks: [{ summary: "Dairy Cow", d: bd }], log: [{ summary: "Dec 22 · Dairy Cow · Bought 10 · $30 · Orange Dairy Cow", d: { type: "event", id: "p5", date: "2026-12-22", species: "Dairy Cow", event: "Bought", qty: 10, price: 30, what: "Orange Dairy Cow", cat: "isopods" } }] });
  const iss = a.A.lineIssues(a.lists().tanks, a.lists().log);
  check(iss.some((x) => x.kind === "buy" && x.what === "Orange Dairy Cow"), `lineIssues flags it: ${JSON.stringify(iss)}`);
  const sp = (a.card._model().money.spends || []).find((e) => e.what === "Orange Dairy Cow");
  check(sp && sp.cat === "Isopods", `Money files it under Isopods: ${sp && sp.cat}`);
  done("test3451");
})();
