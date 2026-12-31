const L = require("./lib.js"); const { tick, vis } = L;
(async () => { const a = await L.boot({ now: "2027-01-05T19:00:00" });
 await L.addColony(a, { name: "Dairy Cow", count: 40 });
 await L.closeAll(a); await a.tab("colonies"); a.$("#addbtn").click(); await tick(100); a.put("#newname", "Orange Dairy Cow"); await tick(200);
 console.log("ADD FORM:", vis(a, a.$("#ov")).slice(0, 700)); console.log(L.btns(a).filter((b) => /ig|guide|gm|None/i.test(b)).join(" | "));
 process.exit(0); })();
