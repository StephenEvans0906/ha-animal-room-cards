// Leaflitter reminders (Dec 30 2026): off at first and found only in More, so Today asks once when something is due:
// Turn On Reminders (the phone's permission, then they're on and say when) or Not Now (put away, and says where they
// are); it doesn't ask again on this phone. Not asked with nothing due, nor once they're on.
const { app, check, done, tick } = require("./leaftend-rig.js");
(async () => {
  let a = await app();
  await a.tab("today");
  check(!!a.$(".iso-remask") && /Turn On Reminders/.test(a.$(".iso-remask").textContent), "Today asks once, with something due");
  await a.click('[data-remask="on"]', 300);
  check(/Reminders On: 9:00 AM/.test(a.toast()) && a.w.localStorage.getItem("isopod/remind") === "on" && a.pending.size >= 1, `on, scheduled (${a.toast()})`);
  check(!a.$(".iso-remask"), "and the card is gone");
  a = await app();
  await a.tab("today");
  await a.click('[data-remask="no"]', 100);
  check(/Reminders Stay Off: Turn Them On In More › Daily Reminder/.test(a.toast()) && !a.$(".iso-remask"), "Not Now: put away, says where");
  await a.tab("colonies"); await a.tab("today");
  check(!a.$(".iso-remask"), "not asked again");
  // nothing due: no card
  a = await app({ files: {} });
  await a.tab("today");
  check(!a.$(".iso-remask"), "no colonies, nothing due: no card");
  done();
})().catch((e) => { console.error(e); process.exit(1); });
