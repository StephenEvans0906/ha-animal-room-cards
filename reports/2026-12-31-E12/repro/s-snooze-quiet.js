// E12 Siphon Pro on Android (real SiphonReminders.java, droid.js): Snooze › Tomorrow on Monday's water change when
// Tuesday is a quiet day (No Reminders On Tuesdays). With 2 tasks on Tuesday the snoozed task comes back at the reminder
// time; with 6 (more than 5: the app sends the day with no tasks, E3 #2) it never comes back and nothing else posts.
//   TZ=America/Phoenix REPO=<checkout> node s-snooze-quiet.js
const { Droid } = require("./droid");
const T = (s) => new Date(s).getTime();
const task = (key, title, sub, late = 0) => ({ key, tank: sub.toLowerCase(), kind: key.split("|")[0], title, sub, late, log: { type: key.split("|")[0] } });
(async () => {
  for (const n of [2, 6]) {
    const D = new Droid("America/Phoenix");
    const tue = Array.from({ length: n }, (_, i) => task(i ? `feed|t${i}` : "wc|nano", i ? "Feed" : "30% Water Change", i ? `T${i}` : "Nano", i ? 0 : 1));
    const plan = { v: 1, pro: true, single: false, time: "07:30", zone: "America/Phoenix", made: T("2027-01-04T06:00:00"), days: [
      { date: "2027-01-04", at: T("2027-01-04T07:30:00"), remind: true, title: "Siphon", lines: ["Water Change Due: Nano"], tasks: [task("wc|nano", "30% Water Change", "Nano")] },
      // Tuesday: a quiet day; the app sends its tasks so a snooze can find them, or none when there are more than 5
      { date: "2027-01-05", at: T("2027-01-05T07:30:00"), remind: false, title: "Siphon", lines: ["Water Change Due: Nano", `Feeding Due: ${n - 1} tanks`], tasks: n > 5 ? [] : tue },
    ] };
    await D.cmd(`now ${T("2027-01-04T06:00:00")}`); await D.cmd(`plan ${JSON.stringify(plan)}`);
    await D.cmd(`runto ${T("2027-01-04T07:31:00")}`);
    await D.cmd(`now ${T("2027-01-04T18:00:00")}`); await D.cmd("press task:wc|nano :: Tomorrow");
    const pr = await D.cmd("prefs");
    await D.cmd("posts");
    await D.cmd(`runto ${T("2027-01-05T12:00:00")}`);
    const posts = (await D.cmd("posts")).trim();
    console.log(`Tuesday quiet, ${n} tasks due (${n > 5 ? "sent with no tasks" : "sent with its tasks"}): snooze saved ${/snoozes=\[\{"key":"wc\|nano"/.test(pr) ? "yes" : "no"}; Tuesday morning posts: ${posts ? posts.replace(/\n\s*/g, " ‖ ") : "nothing"}`);
    console.log(`  ${/post siphon:task:wc\|nano/.test(posts) ? "✓" : "✗"} the snoozed water change comes back Tuesday at 7:30 AM`);
    D.close();
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
