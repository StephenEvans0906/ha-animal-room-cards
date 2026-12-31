// E12 Siphon Free's daily summary: Away Dates (a Whole Room trip and a trip for one tank), and what a lapsed Pro keeper's
// own reminder settings (no reminders on Sundays, Feeding off) become once the plan is the free one.
//   TZ=America/Phoenix REPO=<checkout> node s-free.js
const { Sim } = require("./s-sim"); const B = require("./s-boot");
const show = (p) => p.days.map((d) => `    ${d.date} ${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new B.ND(d.at).getDay()]} ${new B.ND(d.at).toTimeString().slice(0, 5)} remind=${d.remind} ${JSON.stringify(d.lines)}${d.tasks.length ? ` +${d.tasks.length} tasks` : ""}`).join("\n");
(async () => {
  const log = (...a) => console.log(...a);
  // ---- A/B: Free, a Whole Room trip Jan 8 → back Jan 12, then a trip for Reef alone ----
  for (const trip of ["room", "tank"]) {
    const s = new Sim("f", { start: "2027-01-04", build: { number: 1, store: "play" }, daily: async () => {} });
    s.day = "2027-01-04"; await s.open("06:00", true); const h = s.H;
    log(`\n#### Free (Pro ${h.w.SiphonPro.active}), ${trip === "room" ? "Whole Room trip" : "a trip for Reef only"}: Leave Jan 8, Back Jan 12`);
    await s.addTankForm({ name: "Reef", vol: 20, wc: 7, feed: 2 });
    await s.addTankForm({ name: "Nano", vol: 5, wc: 3 });
    const c = h.card(), A = h.w.ARC.AWAY, reef = c._model().tanks.find((t) => t.name === "Reef");
    const ok = await A.save(c, "", { from: "2027-01-08", to: "2027-01-12", ...(trip === "room" ? { room: true } : { ids: [reef.id] }) }); await h.tick(200);
    log(`  trip saved: ${!!ok}`);
    await s.reminders(true, "07:30");
    const p = s.lastPlan(); log(`  plan: free=${!!p.free}\n${show(p)}`);
    const bad = p.days.filter((d) => d.date >= "2027-01-08" && d.date <= "2027-01-11" && (trip === "room" ? true : d.lines.some((l) => /Reef/.test(l))));
    log(`  ${bad.length ? "✗" : "✓"} nothing for ${trip === "room" ? "the room" : "Reef"} on a trip day (${bad.map((d) => d.date).join(", ") || "none"})`);
    const back = p.days.find((d) => d.date === "2027-01-12");
    log(`  ${back && back.lines.some((l) => /Reef/.test(l)) ? "✓" : "✗"} the first day home names Reef's jobs: ${back ? JSON.stringify(back.lines) : "no reminder"}`);
    await s.quit();
  }
  // ---- C: Pro (a subscription) with No Reminders On Sundays and Feeding off; Pro ends Jan 5 ----
  {
    const store = { sub: { plan: "monthly", expires: "2027-01-05T10:00:00.000Z", willCancel: false }, lifetime: false };
    const s = new Sim("c", { start: "2027-01-04", build: { number: 1, store: "play" }, store, daily: async () => {} });
    s.day = "2027-01-04"; await s.open("06:00", true); let h = s.H;
    log(`\n#### Pro (${h.w.SiphonPro.active}) with No Reminders On Sundays and Feeding: No Reminders; Pro ends Jan 5`);
    await s.addTankForm({ name: "Reef", vol: 20, wc: 7, feed: 1 });
    await s.addTankForm({ name: "Nano", vol: 5, wc: 3 });
    await s.reminders(true, "07:30");
    // the keeper's own choices, through the Phone Reminders card
    const kb = h.$("remkinds").querySelector("[data-k=feed]");
    kb.click(); await h.tick(300); log(`  ${s.toast()}`); h.$("remquiet").querySelector("[data-d=\"0\"]").click(); await h.tick(300); log(`  ${s.toast()}`);
    let p = s.lastPlan();
    log(`  Pro plan: Sundays ${p.days.filter((d) => new B.ND(d.at).getDay() === 0).map((d) => `${d.date} remind=${d.remind}`).join(", ")}; any feeding line: ${p.days.some((d) => d.lines.some((l) => /Feed/.test(l)))}`);
    s.day = "2027-01-06"; await s.quit(); await s.open("08:00", true); h = s.H; await h.tick(1500);
    p = s.lastPlan();
    log(`  Jan 6, Pro ${h.w.SiphonPro.active}; toast "${s.toast()}"; Phone Reminders card: "${h.sq(h.vis(h.$("remcard"))).slice(0, 300)}"`);
    log(`  the card shows the Sunday and Feeding choices: ${!h.hidden(h.$("remopts"))}`);
    log(`  free plan:\n${show(p)}`);
    const sundays = p.days.filter((d) => new B.ND(d.at).getDay() === 0 && d.remind), feeds = p.days.filter((d) => d.lines.some((l) => /Feed/.test(l)));
    log(`  ${sundays.length ? "✗" : "✓"} no reminder on a Sunday (the keeper turned Sundays off): ${sundays.map((d) => d.date).join(", ") || "none"}`);
    log(`  ${feeds.length ? "✗" : "✓"} no feeding in the summary (the keeper turned Feeding off): ${feeds.length} days name a feeding`);
    log(`  saved choices still on the phone: ${h.w.localStorage.getItem("fishroom/pref.remopts")}`);
    await s.quit();
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
