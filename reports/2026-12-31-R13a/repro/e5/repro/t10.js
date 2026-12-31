const L = require("./lib.js"); const { tick } = L;
(async () => { let a = await L.boot({ now: "2027-01-01T08:00:00" });
 await L.addColony(a, { name: "Dairy Cow", count: 40 });
 a = await L.boot({ files: a.files, now: "2027-01-05T08:00:00" }); await L.logAllDue(a); await L.logEv(a, "Dairy Cow", "Count Update", { qty: 44 }); await L.saleForm(a, { bin: "Dairy Cow", qty: 10, price: 30, buyer: "X" });
 for (const x of a.lists().log) console.log(JSON.stringify({ summary: x.summary, status: x.status, description: x.description }).slice(0, 600));
 console.log(JSON.stringify(a.lists().tanks[0]).slice(0, 1500)); console.log(Object.keys(a.files));
 process.exit(0); })();
