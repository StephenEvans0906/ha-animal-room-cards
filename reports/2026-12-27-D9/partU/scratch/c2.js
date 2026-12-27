const C = require("/root/w/d9U/repro/cork-lib.js"); const fs=require("fs");
(async () => {
  const OLD="/root/w/d9U/old-room";
  const st = JSON.parse(fs.readFileSync("/root/w/d9U/out/state-cork-old-room.json","utf8"));
  const o = await C.boot(OLD, st, Date.parse("2026-12-20T09:00:00"));
  for (const n of ["Kyle","Loki"]) { await o.openAnimal(n); await o.click('[data-act="editanimal"]',80); console.log(n, "a_prey value:", JSON.stringify(o.$("#a_prey") && o.$("#a_prey").value), "tag", o.$("#a_prey") && o.$("#a_prey").tagName); await o.click('#sheethost [data-act="save"]',120); console.log(o.toast(), JSON.stringify(C.recs(C.keepStore(o),"animals").find(x=>x.s===n).d.prey)); }
  // now a main-touched record: main's Edit Animal save then old
  const n = await C.boot(C.REPO, st, Date.parse("2026-12-20T09:00:00"));
  await n.openAnimal("Loki"); await n.click('[data-act="editanimal"]',80); await n.click('#sheethost [data-act="save"]',120);
  const st2 = C.keepStore(n); console.log("main Loki", JSON.stringify(C.recs(st2,"animals").find(x=>x.s==="Loki").d));
  const o2 = await C.boot(OLD, st2, Date.parse("2026-12-20T09:00:00"));
  await o2.openAnimal("Loki"); await o2.click('[data-act="editanimal"]',80); console.log("old form a_prey:", JSON.stringify(o2.$("#a_prey").value)); await o2.click('#sheethost [data-act="save"]',120); console.log(o2.toast(), JSON.stringify(C.recs(C.keepStore(o2),"animals").find(x=>x.s==="Loki").d.prey));
  process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
