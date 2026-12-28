// Leaflitter colony charts (test1350): the count over time from the log (Added with a count, Count Updates, arrivals,
// sales, losses, splits), each event marked, the backdated rule (a Count Update dated before the bin was added doesn't
// replace its count), the line running on to today, the room-wide sum with springtail cultures on their own, and the
// colony page drawing it in place of the card's small line (apps/isopod/src/isocharts.js).
const { boot, tick, check, done } = require("./iso-boot.js");
const at = (d) => new Date(`${d}T15:00:00Z`).getTime();
async function seed(t, steps) {
  const { w } = t, st = w.IsoApp.store;
  for (const [svc, data, day] of steps) {
    const r = await w.IsoScripts.runScript(st, svc, data, { now: at(day), today: day });
    if (!r.ok) throw new Error(`${svc} ${JSON.stringify(data)}: ${r.error}`);
  }
  w.IsoApp.local.notify(); await tick(80);
}
module.exports = { seed, at };
if (require.main !== module) return;

(async () => {
  const t = await boot();
  const { w } = t, X = w.ARC.ISOCHARTS;
  check(!!X && typeof X.series === "function", "the charts module is loaded in the app");
  await seed(t, [
    ["isopod_add", { species: "Dairy Cow", count: "40" }, "2026-06-01"],
    // a Count Update dated before the bin was added: kept in the log, not on the chart
    ["isopod_log", { species: "Dairy Cow", event: "Count Update", quantity: "500", date: "2026-05-20" }, "2026-06-02"],
    ["isopod_log", { species: "Dairy Cow", event: "Count Update", quantity: "60", date: "2026-07-01" }, "2026-07-01"],
    ["isopod_log", { species: "Dairy Cow", event: "Sold", quantity: "10", price: "30", buyer: "Sam" }, "2026-08-10"],
    ["isopod_log", { species: "Dairy Cow", event: "Loss", quantity: "5" }, "2026-09-01"],
    ["isopod_log", { species: "Dairy Cow", event: "Count Update", quantity: "120" }, "2026-11-01"],
    ["isopod_add", { species: "Springtails", count: "200" }, "2026-10-01"],
  ]);
  // the springtail bin is a culture
  const st = w.IsoApp.store;
  const sp = st.lists.tanks.find((x) => x.summary === "Springtails"); const d = JSON.parse(sp.description); d.kind = "springtail"; sp.description = JSON.stringify(d);
  w.IsoApp.local.notify(); await tick(60);
  const card = t.card, b = card._model().bins.find((x) => x.summary === "Dairy Cow");
  const sr = X.binSeries(card, b, "2026-12-24");
  check(JSON.stringify(sr.pts.map((p) => [p.date, p.n])) === JSON.stringify([["2026-06-01", 40], ["2026-07-01", 60], ["2026-08-10", 50], ["2026-09-01", 45], ["2026-11-01", 120], ["2026-12-24", 120]]), `steps: ${JSON.stringify(sr.pts.map((p) => [p.date, p.n]))}`);
  check(!sr.pts.some((p) => p.n === 500) && !sr.marks.some((m) => m.date === "2026-05-20"), "a Count Update dated before the bin was added isn't on the chart");
  check(b._d.count === 120, "the bin's own count agrees (120)");
  check(sr.marks.map((m) => m.kind).join(",") === "count,count,sale,loss,count", `each event marked: ${sr.marks.map((m) => m.kind)}`);
  check(sr.marks[2].delta === -10 && sr.marks[3].delta === -5, "a sale and a loss take their How Many off");
  // pure: a later bin added date makes an earlier Count Update not count; an entry after today is left out
  const ents = [{ d: { event: "Added", date: "2026-03-01", qty: "20" } }, { d: { event: "Count Update", date: "2026-02-01", qty: "999" } }, { d: { event: "Arrived", date: "2026-04-01", qty: "10", fx: { count: 20 } } }, { d: { event: "Split", date: "2026-05-01", qty: "5", fx: { count: 30 } } }, { d: { event: "Count Update", date: "2027-01-01", qty: "1" } }];
  const p = X.series(ents, { added: "Mar 1, 2026", count: 25 }, "2026-06-01");
  check(JSON.stringify(p.pts.map((x) => x.n)) === "[20,30,25,25]" && p.marks.map((m) => m.kind).join() === "count,arrive,split", `pure series: ${JSON.stringify(p.pts)} ${p.marks.map((m) => m.kind)}`);
  check(X.series([{ d: { event: "Count Update", date: "2026-01-05", qty: "50" } }], { added: "2026-02-01" }, "2026-06-01").pts.length === 0, "only a pre-added Count Update: nothing to draw");
  // room-wide: isopods and springtails apart
  const r = X.room(card, "2026-12-24");
  check(r.iso && r.iso.cur === 120 && r.nIso === 1 && r.spring && r.spring.cur === 200 && r.nSpring === 1, "room: colonies and springtail cultures on their own charts");
  const s2 = X.sum([X.series([{ d: { event: "Added", date: "2026-01-01", qty: "10" } }], {}, "2026-03-01"), X.series([{ d: { event: "Added", date: "2026-02-01", qty: "5" } }], {}, "2026-03-01")], "2026-03-01");
  check(JSON.stringify(s2.pts.map((x) => [x.date, x.n])) === JSON.stringify([["2026-01-01", 10], ["2026-02-01", 15], ["2026-03-01", 15]]), "sum: a colony counts from its first number");
  // the colony page: the step chart with marks (in place of the card's small line)
  await t.click(`[data-open="Dairy Cow"]`);
  const svg = t.$("#isochbin");
  check(!!svg && !t.$("svg.grow"), "the colony page draws the step chart, not the card's little line");
  check(svg && t.$$("#isochbin [data-mark]").length === 5 && /About 40 On Jun 1, About 120 Now/.test(svg.getAttribute("aria-label")), `chart label: ${svg && svg.getAttribute("aria-label")}`);
  check(t.$$("#isochbin title").some((x) => /Sold 10 · About 50/.test(x.textContent)), "a mark says what happened");
  { const cs = t.$$(".sect").find((x) => /Colony Size/.test(x.textContent)); check(cs && /About 40 → About 120 Since Jun 1/.test(cs.parentNode.textContent), "the heading says the change"); } // (Colony Size's heading: with the kit it is no longer the page's first .sect)
  check(t.$$(".isoch-legend span").length === 3, "a legend for the kinds shown");
  await t.click("#close");
  // Colonies: Room Over Time
  check(!!t.$("#isochroom"), "Colonies has Room Over Time");
  await t.click("#isochroom");
  check(/1 Colony · About 40/.test(t.$("#isochov").textContent) && /Room Over Time/.test(t.$("#isochov .mtitle").textContent) && !!t.$("#isochroom-colony") && /Springtail Cultures/.test(t.$("#isochov").textContent), "the room sheet: all colonies and springtail cultures");
  await t.back();
  check(!t.$("#isochov"), "Back closes it");
  done("test1350");
})().catch((e) => { console.log("FAIL -", e && e.stack || e); process.exit(1); });
