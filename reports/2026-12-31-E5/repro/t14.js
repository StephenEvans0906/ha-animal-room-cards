// Log All Due, then Undo on its toast: every job and Looks Fine taken back, Today due again
const L = require("./lib.js"); const { tick, vis } = L;
(async () => { let a = await L.boot({ now: "2027-01-01T08:00:00" });
 for (const n of ["Dairy Cow", "Powder Orange", "Zebra"]) await L.addColony(a, { name: n, count: 20 });
 a = await L.boot({ files: a.files, now: "2027-01-16T19:00:00" });
 const n0 = a.lists().log.length; const r = await L.logAllDue(a); console.log("Log All Due:", r, "entries +", a.lists().log.length - n0);
 const u = await L.undoToast(a); console.log("undo:", u, a.toast(), "entries now +", a.lists().log.length - n0);
 await L.today(a); console.log("Today after undo:", (a.$("#tendall") || {}).textContent);
 // a bin's own Mark All Done on Today, then the round by bin
 const b = a.$$("[data-talldone]"); console.log("Mark All Done buttons:", b.length);
 process.exit(0); })();
