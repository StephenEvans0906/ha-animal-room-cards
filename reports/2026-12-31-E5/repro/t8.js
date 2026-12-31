// Orange Dairy Cow, linked to the Dairy Cow guide entry on Add (the only chip offered), and the line checks
const L = require("./lib.js"); const { tick, vis } = L;
(async () => { const a = await L.boot({ now: "2027-01-05T19:00:00" });
 await L.addColony(a, { name: "Dairy Cow", count: 40 });
 await L.closeAll(a); await a.tab("colonies"); a.$("#addbtn").click(); await tick(100); a.put("#newname", "Orange Dairy Cow"); a.put("#newcount", "30"); await tick(200);
 const chip = [...a.$$("[data-gadd]")].find((b) => b.dataset.gadd !== "none"); console.log("chip:", chip && chip.outerHTML.slice(0, 160)); chip.click(); await tick(150);
 await a.click("#addgo", 500); console.log("add:", a.toast()); await L.closeAll(a);
 const o = a.bins().find((b) => b.name === "Orange Dairy Cow"); console.log("Orange Dairy Cow guide:", o.d.guide, "care:", o.d.care && o.d.care.name);
 await L.open(a, "Dairy Cow"); a.put("#ev", "Split"); await tick(80); console.log("Dairy Cow Split Into:", [...a.$("#fsplit").options].map((x) => x.value).join(", "));
 console.log("split:", await L.logEv(a, "Dairy Cow", "Split", { qty: 5, into: "Orange Dairy Cow" }));
 console.log("buy Dairy Cow into Orange Dairy Cow:", (await L.buyForm(a, { bin: "Orange Dairy Cow", what: "Dairy Cow", qty: 10, price: 10, cat: "Isopods" })).t);
 console.log("buy Orange Dairy Cow into Dairy Cow:", (await L.buyForm(a, { bin: "Dairy Cow", what: "Orange Dairy Cow", qty: 10, price: 10, cat: "Isopods" })).t);
 console.log("lineIssues:", JSON.stringify(a.w.IsoApp.lineIssues(a.lists().tanks, a.lists().log)));
 console.log("counts:", a.bins().map((b) => `${b.name}=${b.d.count}`).join(", "));
 process.exit(0); })();
