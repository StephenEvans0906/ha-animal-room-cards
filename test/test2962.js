// Leaflitter Maintenance Days with a trip and the Pet Sitter Sheet (test2962; the app's clock: Thu Dec 24 2026). Trips
// still win: the due date moves onto a Maintenance Day first, then Away Dates hold it to the first day home. The Pet Sitter
// Sheet's days for a moved schedule fall on the Maintenance Days (each counted from the care day before it), its first date
// is the one the card's own schedule has, and a schedule that doesn't move keeps the sheet's every-N-days rule.
const B = require("./iso-boot.js");
const { check, done, tick } = B;
async function seed(a, list) {
  const run = (s, d) => a.w.IsoScripts.runScript(a.w.IsoApp.store, s, d);
  await a.w.IsoApp.local.run(async () => {
    for (const [n] of list) { const r = await run("isopod_add", { species: n, count: "" }); if (!r.ok) throw new Error(r.error); }
    const ops = list.map(([n, d]) => { const it = a.lists().tanks.find((x) => x.summary === n); return { op: "update", list: "tanks", uid: it.uid, description: JSON.stringify({ ...JSON.parse(it.description), ...d }), status: "completed" }; });
    await a.w.IsoApp.store.applyOps(ops);
  });
  a.w.IsoApp.local.notify(); await tick(150);
}
const dayOf = (sch, bin, kind = "Misting") => { for (const d of sch) if (d.items.some((x) => x.bin === bin && x.kind === kind)) return d.date; return ""; };
(async () => {
  const a = await B.boot({});
  await seed(a, [
    ["Dairy Cow", { id: "b-dc", added: "2026-11-01", last_care: "2026-12-20", protein: "2026-12-20", every: { mist: 7, protein: 14, calcium: 0, topup: 0 } }], // mist real Sun Dec 27, protein real Sun Jan 3
    ["Rubber Ducky", { id: "b-rd", added: "2026-11-01", last_care: "2026-12-23", every: { mist: 3, protein: 0, calcium: 0, topup: 0 } }],
  ]);
  const A = a.w.IsoApp;
  A.maintSave({ days: [1], mode: "closest" });
  check(dayOf(a.card.dueSchedule(14), "Dairy Cow") === "2026-12-28", "Mon · Closest: Dairy Cow's misting moves to Mon Dec 28");
  // ---- a trip Mon Dec 28 → Back Thu Dec 31 (away Dec 28-30) ----
  await A.sitterSave({ ...A.sitterLoad(), away: true, from: "2026-12-28", to: "2026-12-31" }); await tick(900);
  const plan = A.remPlan(), at = (d) => plan.find((n) => n.extra.wall.startsWith(d));
  check(!at("2026-12-28") || !/Dairy Cow/.test(at("2026-12-28").body), "moved onto a trip day: no reminder on Mon Dec 28");
  check(at("2026-12-31") && /Dairy Cow/.test(at("2026-12-31").body), `trips still win: it waits for the first day home, Thu Dec 31 (${at("2026-12-31") && at("2026-12-31").body})`);
  check(at("2026-12-27") === undefined || !/Dairy Cow/.test(at("2026-12-27").body), "and it isn't left on Sun Dec 27 (the move comes first, then the trip)");
  await A.sitterSave({ ...A.sitterLoad(), away: false }); await tick(400);
  // ---- the Pet Sitter Sheet for Sat Dec 26 → Back Tue Jan 12 ----
  const H = a.w.IsoSitter.host(), FROM = "2026-12-26", TO = "2027-01-12";
  const dc = await H.item("b-dc", FROM, TO), rd = await H.item("b-rd", FROM, TO);
  const sheet = a.w.SitterSheet.build({ app: H.app, word: H.word, vetLabel: H.vetLabel, from: FROM, to: TO, today: "2026-12-24", items: [dc, rd], settings: {} });
  const by = (id) => sheet.items.find((x) => x.id === id);
  const feed = by("b-dc").feed.dates, mist = by("b-dc").tasks.find((t) => t.key === "mist").dates, pro = by("b-dc").tasks.find((t) => t.key === "protein").dates;
  check(JSON.stringify(feed) === JSON.stringify(["2026-12-28", "2027-01-04", "2027-01-11"]), `feeding falls on Mondays (${feed})`);
  check(JSON.stringify(mist) === JSON.stringify(feed), "and misting with it");
  check(JSON.stringify(pro) === JSON.stringify(["2027-01-04"]), `protein (real Sun Jan 3) on Mon Jan 4 (${pro})`);
  check(feed[0] === dayOf(a.card.dueSchedule(14), "Dairy Cow"), "the sheet's first date is the card's own (Mon Dec 28)");
  const rdm = by("b-rd").feed.dates;
  check(rdm[0] === "2026-12-26" && rdm[1] === "2026-12-29" && rdm[2] === "2027-01-01", `every 3 days doesn't move: Dec 26, 29, Jan 1 (${rdm.slice(0, 3)})`);
  // off: the sheet's every-N-days rule as before
  A.maintSave({ days: [], mode: "closest" });
  const dc2 = await H.item("b-dc", FROM, TO);
  check(!("on" in dc2.feed) && dc2.feed.next === "2026-12-27", "Maintenance Days off: no day list, next Sun Dec 27 as before");
  done("test2962");
})().catch((e) => { console.log("FAIL - " + (e.stack || e)); process.exit(1); });
