// E5 finding (CONFUSING): weeks spent in Away Mode (or marked with "Mark The Gap As Away", whose card says "so those days
// don't count as missed care") still show as ✗ missed on the colony's Weekly Tending strip, and "Tended 3 of the last 6
// weeks" counts them. Today itself is calm about the trip (Due Today, Welcome Back).
// Run: REPO=<checkout> node f5-away-weeks.js
const L = require("./lib.js"); const { tick, vis } = L;
(async () => {
  let a = await L.boot({ now: "2027-01-04T19:00:00" });
  await L.addColony(a, { name: "Dairy Cow", count: 40 });
  const ls = () => { const o = {}; for (let i = 0; i < a.w.localStorage.length; i++) { const k = a.w.localStorage.key(i); o[k] = a.w.localStorage.getItem(k); } return o; };
  for (const d of ["2027-01-04", "2027-01-11", "2027-01-18"]) { a = await L.boot({ files: a.files, ls: ls(), now: `${d}T19:00:00` }); await L.logAllDue(a); }
  // Away Mode: leave Jan 23, back Feb 13 (More › Away Mode)
  await L.closeAll(a); await a.tab("more"); a.$('[data-app="away"]').click(); await tick(150);
  a.put("#aw_from", "2027-01-23"); a.put("#aw_to", "2027-02-13"); a.w.document.getElementById("aw_save").click(); await tick(300); console.log("Away Mode:", a.toast());
  a = await L.boot({ files: a.files, ls: ls(), now: "2027-02-13T17:00:00" });
  await L.today(a); console.log("Today, back:", vis(a).slice(0, 220));
  await L.logAllDue(a);
  await L.open(a, "Dairy Cow"); const tx = vis(a);
  const strip = (tx.match(/Weekly Tending.{0,200}?weeks?\./) || [""])[0];
  console.log("Weekly Tending:", strip);
  console.log(/✗ Feb 1|✗ Jan 25/.test(strip) ? "BAD  the Away Mode weeks (Jan 25, Feb 1) read as missed" : "ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
