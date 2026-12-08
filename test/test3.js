const { JSDOM } = require("jsdom");
const fs = require("fs");
const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;
w.eval(fs.readFileSync(""+require("path").join(__dirname,"../cards/animal-room-cards.js")+"", "utf8"));
const J = JSON.stringify, calls = [];
const now = Date.now();
const data = {
 "todo.reptiles": [
  {uid:"u1", summary:"Snakey", description:J({id:"gtp",feedDays:14,freezerItem:"weanedrat",prey:"Weaned rat (30-37 g), F/T",preyPct:[10,15],species:"Green tree python",haTemp:"sensor.t",haRh:"sensor.h",tgt:{tDay:[80,86],tNight:[72,78],rhDay:[50,70],rhNight:[60,80],dayStart:7,dayEnd:19},morph:"Sorong",price:"450"})},
  {uid:"u2", summary:"Kyle", description:J({id:"cham",noFeedTracking:true})}],
 "todo.reptile_log": [
  {uid:"l1",summary:"2026-12-06 · Snakey · Fed · Weaned rat · 33 g",description:J({id:"a1",animalId:"gtp",type:"feed",date:"2026-12-06",sortKey:Date.parse("2026-12-06T07:00:00Z")+3600000,ts:1,freezerItem:"weanedrat",preyG:33,prey:"Weaned rat"})},
  {uid:"l2",summary:"2026-11-25 · Snakey · Weighed · 244 g",description:J({id:"a2",animalId:"gtp",type:"weight",date:"2026-11-25",sortKey:2,grams:244})},
  {uid:"f1",summary:"2026-12-02 · Freezer · Bought 25 · Weaned rat",description:J({id:"a3",type:"freezer",item:"weanedrat",kind:"buy",qty:25,date:"2026-12-02",sortKey:3})}],
 "todo.reptile_freezer": [{uid:"z",summary:"Weaned",description:J({id:"weanedrat",name:"Weaned rat",low:2,source:"order",vendor:"RodentPro",nextItem:"smallrat",unitCost:2.19})},{uid:"z2",summary:"Small",description:J({id:"smallrat",name:"Small rat",low:2,source:"order",unitCost:2.47})}],
 "todo.fish_tanks":[{uid:"t1",summary:"Murder Bowl 75g",description:J({id:"mb",group:"Fish",wcDays:7,livestock:[{name:"Exodon juveniles",count:23},{name:"Feeder guppies",count:null}],equipmentList:[{name:"FX6",kind:"canister",every:60,last:"2026-10-01"},{name:"Heater",kind:"heater",every:null,last:null}]})},
   {uid:"t2",summary:"Red Rili",description:J({id:"red-rili",group:"Shrimp",founders:10,salePrice:2,saleBulk:"10 for $15",keepMin:20,livestock:[{name:"Red Rili",count:null}]})},
   {uid:"t3",summary:"Fire Red",description:J({id:"fire-red",group:"Shrimp",salePrice:1.5,keepMin:10,livestock:[{name:"Fire Red",count:50}]})}],
 "todo.fish_log":[
   {uid:"w1",summary:"wc",description:J({id:"c1",tankId:"mb",type:"wc",pct:30,date:"2026-12-01",sortKey:1})},
   {uid:"cnt",summary:"cnt",description:J({id:"c2",tankId:"fire-red",type:"count",count:60,date:"2026-12-01",sortKey:2})},
   {uid:"s1",summary:"x",description:J({id:"b3",tankId:"red-rili",type:"sale",count:10,price:20,buyer:"Adrian (Facebook)",cat:"Shrimp",date:"2026-12-01",sortKey:3})},
   {uid:"e1",summary:"2026-09-16 · Red Rili · Expense · 10 Red Rili · $33.76",description:J({id:"e1",tankId:"red-rili",type:"expense",what:"10 Red Rili",price:33.76,cat:"Shrimp",date:"2026-09-16",sortKey:0})},
   {uid:"e2",summary:"x",description:J({id:"e2",type:"expense",what:"200-pack",price:165.43,cat:"Shrimp",date:"2026-12-01",sortKey:4})}]
};
const hist = { "sensor.t": Array.from({length:30},(_,i)=>({s:String(78+Math.sin(i)*5),lu:(now-86400000+i*2880000)/1000})), "sensor.h": [{s:"60",lu:(now-80000000)/1000},{s:"65",lu:(now-1000000)/1000}] };
const hass = { states: {"sensor.t":{state:"80",attributes:{unit_of_measurement:"°F"}},"sensor.h":{state:"62",attributes:{}}}, connection:{ subscribeMessage:(cb,msg)=>{ setTimeout(()=>cb({items:data[msg.entity_id]}),0); return Promise.resolve(()=>{}); },
  sendMessagePromise: async(m)=>{ if (m.type==="history/history_during_period") { calls.push("HIST "+m.entity_ids); return hist; } calls.push(m.service+" "+JSON.stringify(m.service_data)); return {response:{ok:true,summary:"x",id:"b2"}}; } },
  callService: async(d,s,x)=>{ calls.push(d+"."+s+" "+JSON.stringify(x)); } };
w.navigator.clipboard = { writeText: async (t)=>{ calls.push("CLIP "+t); } };
const txt = (el) => el ? el.textContent.replace(/\s+/g," ") : "(none)";
const R = w.document.createElement("reptile-room-card"); R.setConfig({}); w.document.body.appendChild(R); R.hass = hass;
const F = w.document.createElement("fish-room-card"); F.setConfig({}); w.document.body.appendChild(F); F.hass = hass;
let toasts=[]; w.document.body.addEventListener("hass-notification",(e)=>toasts.push(e.detail.message));
const tick=(n=30)=>new Promise(x=>setTimeout(x,n));
setTimeout(async ()=>{
  let r = R.shadowRoot;
  console.log("R head:", txt(r.querySelector(".sect2")));
  r.querySelector("[data-open='u1']").click(); await tick();
  const m = txt(r.querySelector(".modal"));
  console.log("R modal food:", /Food cost[^W]*/.exec(m)?.[0]);
  console.log("R hist:", /Enclosure History.{0,200}/.exec(m)?.[0]);
  console.log("svg rects:", r.querySelectorAll(".hist rect").length, "polyline pts:", r.querySelector(".hist polyline")?.getAttribute("points").split(" ").length);
  r.querySelector("[data-hrs='168']").click(); await tick();
  console.log("7d on:", r.querySelector(".segb.on").textContent);
  console.log("details:", /Morph.{0,80}/.exec(txt(r.querySelector(".modal")))?.[0]);
  // log feed with prey pick smallrat
  r.getElementById("ev").value="feed"; r.getElementById("ev").dispatchEvent(new w.Event("change")); await tick();
  r.getElementById("fpick").value="fz:smallrat"; r.getElementById("logbtn").click(); await tick();
  r.getElementById("ev").value="feed"; r.getElementById("ev").dispatchEvent(new w.Event("change")); await tick();
  r.getElementById("fpick").value="shop"; r.getElementById("fprey").value="Hopper"; r.getElementById("logbtn").click(); await tick();
  // edit a log entry
  r.querySelector("[data-editlog='l1']").click(); await tick();
  console.log("editor:", txt(r.querySelector(".logedit")).slice(0,150));
  r.getElementById("le_date").value="2026-12-05"; r.getElementById("le_preyG").value="35"; r.getElementById("lesave").click(); await tick();
  // edit freezer entry
  r.getElementById("close").click(); 
  let f = F.shadowRoot;
  console.log("F money:", txt(f.querySelector(".money")));
  console.log("F forsale:", /For Sale.{0,200}/.exec(txt(f.querySelector("ha-card")))?.[0]);
  console.log("tiles:", [...f.querySelectorAll(".tile")].map(txt).join(" || "));
  f.getElementById("copypost").click(); await tick();
  f.querySelector("[data-open='t1']").click(); await tick();
  console.log("MB modal:", /Livestock.{0,400}/.exec(txt(f.querySelector(".modal")))?.[0]);
  f.querySelector("[data-gear='FX6']").click(); await tick();
  f.getElementById("editbtn").click(); await tick();
  f.getElementById("ed_livestockTxt").value="Exodon juveniles: 22\nFeeder guppies: ?\nBN pleco x 1"; f.getElementById("ed_gearTxt").value="FX6 | canister | 60\nHeater | heater |\nCO2 | co2"; f.getElementById("ed_salePrice").value="3";
  f.getElementById("edsave").click(); await tick();
  f.getElementById("close")?.click(); f.getElementById("salesopen").click(); await tick();
  console.log("Sales:", txt(f.querySelector(".modal")).slice(0,700));
  f.querySelector("[data-editlog='e2']").click(); await tick();
  f.getElementById("le_tankId").value="red-rili"; f.getElementById("le_price").value="$160"; f.getElementById("lesave").click(); await tick();
  console.log("CALLS:\n"+calls.join("\n")); console.log("TOASTS:", toasts.join(" | "));
},50);
