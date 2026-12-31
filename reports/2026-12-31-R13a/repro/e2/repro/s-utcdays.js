// E2 Siphon: dates taken from the UTC day instead of the phone's day. The Stocking Planner's "Turn Into Tank"
// (app/www/planner.js:355 `added: new Date().toISOString().slice(0, 10)`), compared with Add Tank (the card: todayStr()).
// Run: REPO=<checkout> node s-utcdays.js  (runs Phoenix 8 PM Dec 31 and Sydney 8 AM Jan 1 itself)
const L = require("./lib.js"), J = L.J;
const T = L.results();
(async () => {
  for (const [tz, now] of [["America/Phoenix", "2026-12-31T20:00:00"], ["Australia/Sydney", "2027-01-01T08:00:00"], ["Europe/London", "2026-12-31T20:00:00"]]) {
    L.setTZ(tz);
    const h = await L.siphon({ now });
    await L.siphonSeed(h, [["Old Tank", { group: "Fish" }]]);
    const c = h.card(), P = h.w.ARC.PLANNER, today = h.w.ARC.todayStr();
    P.open(c, {}); await h.tick(60);
    h.R("#plnnew").click(); await h.tick(60);
    const nm = h.R("#plnname"); nm.value = "Year End Plan"; nm.dispatchEvent(new h.w.Event("input"));
    const add = h.R("[data-plnadd]");
    if (!add) { const q = h.R("#plnq") || h.R('input[type="search"]'); if (q) { q.value = "neon"; q.dispatchEvent(new h.w.Event("input")); await h.tick(60); } }
    const add2 = h.R("[data-plnadd]"); if (add2) { add2.click(); await h.tick(60); }
    const btn = h.R("#plntank"); T.ok(`${tz} ${now}: Turn Into Tank button`, !!btn, L.vtext(h.R(".plnbody")).slice(0, 300));
    if (btn) { btn.click(); await h.tick(300); }
    const tk = h.recs("tanks").find((x) => x.summary === "Year End Plan");
    T.info(`${tz} ${now}: phone's day ${today}; toast "${h.toast()}"; planned tank's added = ${tk && tk.d.added}`);
    T.ok(`${tz} ${now}: a planned tank made from the Stocking Planner is added on the phone's day (${today})`, tk && tk.d.added === today, tk && tk.d.added);
    // the Add Tank form's own path, for comparison
    const r = await h.send("fish_tank_update", { add: true, tank: "Added By Form", changes: { group: "Fish", added: today } });
    T.ok(`${tz} ${now}: (Add Tank's path saves the phone's day)`, r.ok !== false && h.recs("tanks").find((x) => x.summary === "Added By Form").d.added === today);
  }
  process.exit(T.print("s-utcdays") ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
