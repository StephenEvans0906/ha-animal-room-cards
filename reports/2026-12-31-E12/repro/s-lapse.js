// E12 Siphon Pro ending: what a Log It pressed on a notification becomes. A: a cancelled subscription that ends Jan 5 at
// 3 PM (the plan knows: per-task reminders only before then); its 7:30 AM per-task notifications stay in the shade, and a
// Log It at 6 PM says "Logged ✓"; Siphon opened Jan 6 drops it. B: Pro ends with no warning (a refund: willCancel false), so
// the phone keeps posting per-task reminders with Log It until Siphon is opened. C: Pro bought again, no doubles.
//   TZ=America/Phoenix REPO=<checkout> node s-lapse.js
const { Sim } = require("./s-sim"); const B = require("./s-boot"); const { Droid } = require("./droid");
const T = (s) => new B.ND(s).getTime();
(async () => {
  const log = (...a) => console.log(...a);
  for (const mode of ["A", "B"]) {
    const D = new Droid(process.env.TZ || "America/Phoenix");
    const store = { sub: { plan: "monthly", expires: mode === "A" ? "2027-01-05T22:00:00.000Z" : "2027-02-04T22:00:00.000Z", willCancel: mode === "A" }, lifetime: false };
    const s = new Sim("l" + mode, { start: "2027-01-04", build: { number: 1, store: "play" }, store, daily: async () => {} });
    const sync = () => D.cmd(`now ${B.clockNow()}`);
    const hand = async (why) => { const p = s.lastPlan(); await sync(); const r = await D.cmd(`plan ${JSON.stringify(p)}`); log(`  plan (${why}): ${p.free ? "FREE" : "PRO"}${p.ends ? ` ends ${new B.ND(p.ends).toISOString()}` : ""}; ${p.days.map((d) => `${d.date.slice(5)}:${d.tasks.length}t`).join(" ")} · ${r}`); };
    const nl = () => JSON.parse(s.phone.files["fishroom/log.json"] || "[]").length;
    log(`\n#### ${mode === "A" ? "A: cancelled subscription, ends Jan 5 3:00 PM Phoenix" : "B: Pro ends with no warning (refund) on Jan 5 at noon"}`);
    s.day = "2027-01-04"; await s.open("06:00", true);
    log(`  Pro: ${s.H.w.SiphonPro.active}`);
    await s.addTankForm({ name: "Reef", vol: 20, wc: 7, feed: 1 });
    await s.addTankForm({ name: "Nano", vol: 5, wc: 7, feed: 1 });
    await s.reminders(true, "07:30"); await hand("reminders on"); s.H.pause();
    if (mode === "B") store.sub = null; // refunded Jan 4 (the phone isn't told until Siphon asks the store)
    const r1 = await D.cmd(`runto ${T("2027-01-05T07:31:00")}`); B.setNow("2027-01-05T07:31:00");
    log("  Jan 5 7:31 AM shade:\n" + await D.cmd("shade"));
    if (mode === "B") { const r = await D.cmd(`runto ${T("2027-01-08T07:31:00")}`); B.setNow("2027-01-08T07:31:00"); log("  Jan 8 7:31 AM shade (Siphon not opened since the refund):\n" + await D.cmd("shade")); }
    const at = mode === "A" ? "2027-01-05T18:00:00" : "2027-01-08T18:00:00";
    await D.cmd(`now ${T(at)}`); B.setNow(at);
    log(`  ${at.slice(5, 16)} Log It on Reef's feeding: ${await D.cmd("press task:feed|reef :: Log It")}`);
    log(await D.cmd("shade"));
    await D.cmd(`runto ${T(at) + 8000}`);
    const q = (await D.cmd("take")).split("\n"); log(`  queue held by the phone: ${JSON.parse(q[0]).length} tick(s)`);
    s.phone.widgetQueue = JSON.parse(q[0]);
    const day = mode === "A" ? "2027-01-06" : "2027-01-09"; s.day = day; const n0 = nl();
    if (process.env.COLD) await s.quit(); await s.open("08:00", !!process.env.COLD); await s.H.tick(900); await s.H.w.SiphonWidgetTake(); await s.H.tick(500);
    log(`  ${day} 8:00 AM Siphon opened: Pro ${s.H.w.SiphonPro.active}; log entries +${nl() - n0}; queue left on the phone ${JSON.stringify(s.phone.widgetQueue || [])} (put back ${s.phone.putBacks || 0}x); toast "${s.toast()}"`);
    const fed = JSON.parse(s.phone.files["fishroom/log.json"]).filter((e) => /feed/i.test(JSON.stringify(e)) && /2027-01-0[58]/.test(JSON.stringify(e))).length;
    log(`  ${fed ? "✓" : "✗"} the feeding the keeper ticked "Logged ✓" on is in the log (${fed} found)`);
    await s.quit(); D.close();
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
