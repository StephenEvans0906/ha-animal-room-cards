// E12 Siphon: Pro ends with 5 tanks (Free keeps 3 fully usable and pauses the rest). Which tanks does the free daily
// summary name: before the keeper picks the 3, and after?
//   TZ=America/Phoenix REPO=<checkout> node s-paused.js
const { Sim } = require("./s-sim");
const J = JSON.stringify;
(async () => {
  const store = { sub: { plan: "monthly", expires: "2027-01-05T10:00:00.000Z", willCancel: false }, lifetime: false };
  const s = new Sim("pz", { start: "2027-01-04", build: { number: 1, store: "play" }, store, daily: async () => {} });
  s.day = "2027-01-04"; await s.open("06:00", true);
  for (const n of ["A1", "B2", "C3", "D4", "E5"]) await s.addTankForm({ name: n, vol: 10, wc: 7, feed: 1 });
  await s.reminders(true, "07:30");
  s.day = "2027-01-06"; await s.quit(); await s.open("08:00", true); const h = s.H; await h.tick(1500);
  const names = (p) => [...new Set(p.days.flatMap((d) => d.lines.join(" ").match(/\b[A-E]\d\b/g) || []))].sort();
  const st = h.card()._state;
  console.log(`Jan 6: Pro ${h.w.SiphonPro.active}; modal ${st.modal}; screen: ${h.sq(h.screen()).slice(0, 200)}`);
  console.log(`  free summary names: ${J(names(s.lastPlan()))}; Jan 6: ${J(s.lastPlan().days[0] && s.lastPlan().days[0].lines)}`);
  // pick the first three to keep, if the card asks
  const picks = h.RA("[data-keep], [data-pick], input[type=checkbox]").filter((e) => !h.hidden(e));
  console.log(`  pick controls: ${picks.length}; ${picks.slice(0, 6).map((e) => h.nameOf(e) || e.outerHTML.slice(0, 80)).join(" | ")}`);
  const model = h.card()._model().tanks.map((t) => `${t.name}${t.archived ? " (archived)" : ""}${t.paused ? " (paused)" : ""}${t.frozen ? " (frozen)" : ""}`);
  console.log(`  tanks: ${model.join(", ")}`);
  await s.quit(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
