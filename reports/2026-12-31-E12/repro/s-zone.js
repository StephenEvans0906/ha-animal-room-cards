// E12 Siphon (Free and Pro) on Android: the plan is made in Phoenix at 7:30 AM; the phone flies to Sydney (time zone
// changed, Siphon not opened). When does the next reminder post, and does any day post twice or get skipped?
//   TZ=America/Phoenix REPO=<checkout> node s-zone.js
const { Sim } = require("./s-sim"); const B = require("./s-boot"); const { Droid } = require("./droid");
const T = (s) => new B.ND(s).getTime();
const loc = (ms, tz) => new Date(ms).toLocaleString("en-US", { timeZone: tz, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
(async () => {
  for (const pro of [false, true]) {
    const D = new Droid("America/Phoenix");
    const s = new Sim("z", { start: "2027-01-04", build: { number: 1, store: "play", ...(pro ? { proForAll: true } : {}) }, daily: async () => {} });
    s.day = "2027-01-04"; await s.open("06:00", true);
    await s.addTankForm({ name: "Reef", vol: 20, wc: 7, feed: 1 });
    await s.reminders(true, "07:30"); await s.quit();
    await D.cmd(`now ${B.clockNow()}`); console.log(`\n#### ${pro ? "Pro" : "Free"}: plan made Mon Jan 4 6:00 AM Phoenix; ${await D.cmd(`plan ${JSON.stringify(s.lastPlan())}`)}`);
    let r = await D.cmd(`runto ${T("2027-01-04T07:31:00")}`); console.log("  Jan 4 7:31 AM Phoenix:", r);
    // 8 PM Phoenix Jan 4 = 2 PM Jan 5 in Sydney: land, the zone changes
    const land = T("2027-01-04T20:00:00"); await D.cmd(`now ${land}`); await D.cmd("tz Australia/Sydney"); await D.cmd("tzchanged");
    const a = (await D.cmd("alarm")).split(" ")[1]; console.log(`  landed (Sydney ${loc(land, "Australia/Sydney")}): next alarm ${loc(+a, "Australia/Sydney")} Sydney`);
    r = await D.cmd(`runto ${land + 4 * 864e5}`);
    const fires = r.split("\n").filter((l) => l.startsWith("fire")).map((l) => loc(+l.slice(6), "Australia/Sydney"));
    console.log(`  the next 4 days in Sydney, posts at: ${fires.join(" · ")}`);
    console.log("  " + (await D.cmd("posts")).split("\n").filter((l) => /post siphon:summary/.test(l)).length + " day summaries posted in all (Jan 4 in Phoenix + Sydney days)");
    D.close();
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
