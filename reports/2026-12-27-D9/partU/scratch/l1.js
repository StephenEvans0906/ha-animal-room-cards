const path=require("path"); const fs=require("fs");
const REPO=process.env.REPO||"/root/w/d9wU"; const NB=require(path.join(REPO,"test/iso-boot.js"));
const st=JSON.parse(fs.readFileSync("/root/w/d9U/out/state-leaf-old-l0.json","utf8"));
(async()=>{
  for (const now of ["2026-12-10T12:00:00","2026-12-20T12:00:00","2026-12-30T12:00:00"]) {
    const n=await NB.boot({files:{...st.files},freeColonies:50,now}); await new Promise(r=>setTimeout(r,150));
    const sch=n.card.dueSchedule(14).filter(d=>d.items.length).map(d=>`${d.date}:${d.items.map(x=>x.kind+"/"+x.bin).join("+")}`);
    console.log(now.slice(0,10), "old-l0 phone on main:", JSON.stringify(sch));
  }
  // a split made on main
  const m=await NB.boot({freeColonies:50,now:"2026-12-10T09:00:00"});
  await m.card._script("isopod_add",{species:"Dairy Cow",count:"60"}); await new Promise(r=>setTimeout(r,100));
  const r=await m.card._split(m.card._model().bins.find(b=>b.summary==="Dairy Cow"),"10","\u0001new","Dairy Cow #2","","2026-12-10"); await new Promise(r=>setTimeout(r,100));
  console.log("main split:", JSON.stringify(r&&r.ok), m.lists().tanks.map(x=>x.summary+" "+x.status+" "+x.description.slice(0,200)).join("\n"));
  const f=m.files; for (const now of ["2026-12-20T12:00:00","2026-12-30T12:00:00"]) { const n=await NB.boot({files:{...f},freeColonies:50,now}); await new Promise(r=>setTimeout(r,150)); console.log(now.slice(0,10),"main-made:",JSON.stringify(n.card.dueSchedule(3).filter(d=>d.items.length).map(d=>`${d.date}:${d.items.map(x=>x.kind+"/"+x.bin).join("+")}`))); }
  process.exit(0);
})();
