// R9 finding 16 (Leaflitter part L 5): a quarantine saved with a since no reader takes ("Dec 99") is said on the popup
// ("⚠️ Quarantine Since Dec 99 Isn't A Real Date: Fix It In Edit Bin") and in Edit Bin, and the Available List doesn't offer
// the colony (off, its tick disabled, the reason named) until Edit Bin puts it right. quarBad names it. From r9L-hunt.js 8.
const { app, tick, check, done } = require("./d9leaf.js");
(async () => {
  const a = await app({ freeColonies: 99 });
  const L = a.L;
  check(L.quarBad({ quarantine: { since: "Dec 99", days: 30 } }) === "Dec 99" && L.quarBad({ quarantine: { since: "sometime" } }) === "sometime", "quarBad names a since no reader takes");
  check(L.quarBad({ quarantine: { since: "2026-12-20" } }) === "" && L.quarBad({ quarantine: { since: "12/20/26" } }) === "" && L.quarBad({}) === "" && L.quarBad({ quarantine: { since: "" } }) === "", "and nothing else");
  await a.seed({ tanks: [
    { summary: "Q Bin", d: { id: "b1", added: "2026-12-01", count: 300, quarantine: { since: "Dec 99", days: 30 } } },
    { summary: "Zebra", d: { id: "b2", added: "2026-12-01", count: 300 } },
  ] });
  await a.open("Q Bin");
  const pop = a.$("#ov").textContent.replace(/\s+/g, " ");
  check(/⚠️ Quarantine Since Dec 99 Isn't A Real Date: Fix It In Edit Bin/.test(pop), `the popup says so: ${pop.slice(0, 300)}`);
  const S = a.w.ARC.ISOSELL;
  const rows = S.rowsNow ? S.rowsNow(a.card) : null;
  const html = S.html(a.card, undefined, "avail");
  if (rows) {
    const q = rows.find((x) => x.line === "Q Bin"), z = rows.find((x) => x.line === "Zebra");
    check(q && !q.on && q.quarBad && z && z.on, `the Available List doesn't offer Q Bin: ${JSON.stringify(rows.map((x) => [x.line, x.on, x.quarBad]))}`);
  }
  check(/Q Bin: Quarantine Since Dec 99 Isn(&#39;|&#x27;|')t A Real Date: Fix It In Edit Bin/.test(html) && /data-avon="\d+" (checked)?\s*disabled/.test(html), `the sheet names it, its tick disabled: ${(html.match(/Q Bin[^<]{0,120}/g) || []).join(" | ")}`);
  const txt = S.availText ? S.availText(a.card) : "";
  check(!/Q Bin/.test(txt) && /Zebra/.test(txt), `not in the list text: ${txt}`);
  // Edit Bin says it too, and ticking In Quarantine starts it today
  const b = a.card._items("todo.isopod_bins").find((x) => x.summary === "Q Bin") || a.card._model().bins.find((x) => x.summary === "Q Bin");
  const edt = a.card._editBinHtml(a.card._model().bins.find((x) => x.summary === "Q Bin") || b).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  check(/Quarantine was saved since Dec 99, which isn(&#39;|&#x27;|')t a real date, so it is off/.test(edt), `Edit Bin says so: ${(edt.match(/Quarantine was[^.]*\./) || [edt.slice(0, 200)])[0]}`);
  done("test3453");
})();
