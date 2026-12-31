const L = require("./lib.js"); const { tick, vis } = L;
(async () => { let a = await L.boot({ now: "2027-01-01T08:00:00", pro: false });
 for (const n of ["Dairy Cow", "Powder Orange", "Rubber Ducky", "Zebra", "Magic Potion"]) await L.addColony(a, { name: n, count: 10 });
 const t = await L.addColony(a, { name: "Panda King", count: 10, keep: true });
 console.log("toast:", t); console.log("appsheet hidden?", a.w.document.getElementById("appsheet").className, "|", a.sheet().slice(0, 600));
 console.log("body:", vis(a, a.w.document.body).slice(0, 600));
 console.log("card modal:", a.$("#ov") ? vis(a, a.$("#ov")).slice(0, 400) : "none");
 // gap: last seen Jan 1, next open Jan 15
 const ls = {}; for (let i = 0; i < a.w.localStorage.length; i++) { const k = a.w.localStorage.key(i); ls[k] = a.w.localStorage.getItem(k); }
 console.log("ls keys", Object.keys(ls));
 a = await L.boot({ files: a.files, ls, now: "2027-01-15T19:00:00", pro: false });
 await L.today(a); console.log("TODAY:", vis(a).slice(0, 700));
 console.log("gapbtn", !!a.$('[data-app="gapaway"]'));
 process.exit(0); })();
