// E12 Siphon Pro on Android, end to end: the app's plan (jsdom, s-boot.js) handed to the real SiphonReminders.java
// (droid.js), the clock run through the days, Log It / In 2 Hours / Tomorrow / a tap pressed on the notifications, the
// widget queue handed back to the app (takeQueue), the app's new plan handed over again. Prints what the shade shows.
//   TZ=America/Phoenix REPO=<checkout> node s-native.js
const { Sim } = require("./s-sim"); const B = require("./s-boot"); const { Droid } = require("./droid");
const T = (s) => new B.ND(s).getTime();
(async () => {
  const D = new Droid(process.env.TZ || "America/Phoenix");
  const log = (...a) => console.log(...a);
  const s = new Sim("n", { start: "2027-01-04", build: { number: 1, store: "play", proForAll: true }, daily: async () => {} });
  const sync = async () => D.cmd(`now ${B.clockNow()}`);
  const hand = async (why) => { const p = s.lastPlan(); await sync(); const r = await D.cmd(`plan ${JSON.stringify(p)}`); log(`  plan handed over (${why}): ${p.days.length} days, ${r}`); };
  const at = async (iso, what) => { B.setNow(iso); await sync(); log(`\n== ${iso} ${what || ""}`); };
  const shade = async () => log(await D.cmd("shade"));
  const run = async (iso) => { const r = await D.cmd(`runto ${T(iso)}`); B.setNow(iso); log(`  (clock to ${iso}) ${r.replace(/\n/g, " · ")}`); };
  // the app opens (resume) and takes the widget queue as SiphonWidget.takeQueue hands it over
  const openApp = async (iso, cold) => {
    const q = await D.cmd("take"); const [queue, open] = q.split("\n");
    s.phone.widgetQueue = JSON.parse(queue || "[]"); s.phone.open = open || "";
    const nl = () => JSON.parse(s.phone.files["fishroom/log.json"] || "[]").length; const n0 = nl(); const plans0 = s.phone.plans.length;
    await s.open(iso.slice(11, 16), cold); await s.H.tick(900);
    if (s.H.w.SiphonWidgetTake) await s.H.w.SiphonWidgetTake(); await s.H.tick(600);
    log(`  app opened (${cold ? "cold" : "warm"}): took ${s.phone.widgetQueue.length === 0 ? JSON.parse(queue || "[]").length : "?"} queued, open note ${open || "none"}; log +${nl() - n0}; toast "${s.toast()}"; ${s.phone.plans.length - plans0} new plans`);
    const st = s.H.card()._state; log(`  screen: tab ${st.appTab || st.tab} · open ${st.open || "-"} · modal ${st.modal || "-"}`);
    await hand("after open");
  };
  s.day = "2027-01-04"; await s.open("06:00", true);
  await s.addTankForm({ name: "Reef", vol: 20, wc: 7, feed: 2 });
  await s.addTankForm({ name: "Nano", vol: 5, wc: 3 });
  await s.addTankForm({ name: "Betta", vol: 5, wc: 7, test: 5 });
  await s.reminders(true, "07:30");
  await hand("reminders on");
  s.H.pause();
  await run("2027-01-04T07:31:00"); await shade();
  log(await D.cmd("posts"));
  // Log It on the feeding, from the shade, Siphon closed
  await at("2027-01-04T07:40:00", "Log It on Reef's feeding");
  log(await D.cmd("press task:feed|reef :: Log It")); await shade();
  await run("2027-01-04T07:40:08"); log("  after the undo time:"); await shade();
  log("  queue: " + await D.cmd("queue"));
  // Siphon opens: the tick is logged once, the plan follows
  s.day = "2027-01-04"; await openApp("2027-01-04T08:00:00", false); await shade();
  // Jan 7: two tasks. In 2 Hours on the water change, then the tick on Reef from yesterday's
  s.H.pause();
  await run("2027-01-07T07:31:00"); log("  Jan 7 reminder:"); await shade(); log(await D.cmd("posts"));
  await at("2027-01-07T07:45:00", "In 2 Hours on Nano's water change"); log(await D.cmd("press task:wc|nano :: In 2 Hours")); await shade();
  await run("2027-01-07T09:46:00"); log("  2 hours later:"); await shade(); log(await D.cmd("posts"));
  await at("2027-01-07T20:30:00", "In 2 Hours at 8:30 PM (quiet night)"); log(await D.cmd("press task:wc|nano :: In 2 Hours")); log("  " + await D.cmd("prefs"));
  await run("2027-01-08T07:31:00"); log("  Jan 8 morning:"); await shade(); log(await D.cmd("posts"));
  // Tomorrow on the feeding; a phone restart in between
  await at("2027-01-08T07:50:00", "Tomorrow on Reef's feeding"); log(await D.cmd("press task:feed|reef :: Tomorrow")); await shade();
  log(await D.cmd("boot")); log("  " + await D.cmd("alarm"));
  await run("2027-01-09T07:31:00"); log("  Jan 9 morning:"); await shade(); log(await D.cmd("posts"));
  // a tap on one task (cold start): which page opens
  await at("2027-01-09T07:35:00", "tap the water test notification body, Siphon closed (cold)"); log(await D.cmd("tap task:test|betta")); await shade();
  s.day = "2027-01-09"; await s.quit(); await openApp("2027-01-09T07:35:30", true); await shade();
  await at("2027-01-09T07:40:00", "tap Nano's water change, Siphon in the background (warm)"); s.H.pause(); log(await D.cmd("tap task:wc|nano")); await openApp("2027-01-09T07:40:10", false); await shade();
  await at("2027-01-09T07:41:00", "tap the day's summary (warm)"); s.H.pause(); log(await D.cmd("tap siphon:summary")); await openApp("2027-01-09T07:41:10", false);
  log("\nerrors: " + JSON.stringify(s.phone.errors.slice(0, 5)));
  await s.quit(); D.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
