const { JSDOM } = require("jsdom");
const fs = require("fs");
const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;
w.eval(fs.readFileSync(require("path").join(__dirname,"../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(""+require("path").join(__dirname,"../cards/animal-room-cards.js")+"", "utf8"));
w.eval(fs.readFileSync(""+require("path").join(__dirname,"../cards/reptile-room-card.js")+"", "utf8"));
const J = JSON.stringify;
const calls = [];
const data = {
 "todo.reptiles": [
  {uid:"u1", summary:"Snakey", description:J({id:"gtp",feedDays:14,freezerItem:"weanedrat",prey:"Weaned rat (30-37 g), F/T",preyPct:[10,15],species:"Green tree python"})},
  {uid:"u2", summary:"Kyle", description:J({id:"cham",noFeedTracking:true})},
  {uid:"u3", summary:"Old", description:J({id:"old",archived:true})}],
 "todo.reptile_log": [
  {uid:"l1",summary:"fed",description:J({id:"a1",animalId:"gtp",type:"feed",date:"2026-12-06",sortKey:5,ts:1,freezerItem:"weanedrat",preyG:33})},
  {uid:"l2",summary:"w",description:J({id:"a2",animalId:"gtp",type:"weight",date:"2026-11-25",sortKey:2,grams:400})},
  {uid:"f1",summary:"buy",description:J({id:"a3",type:"freezer",item:"weanedrat",kind:"buy",qty:25,date:"2026-12-02",sortKey:3}),},
  {uid:"f2",summary:"buy",description:J({id:"a4",type:"freezer",item:"smallrat",kind:"buy",qty:2,date:"2026-12-02",sortKey:3})}],
 "todo.reptile_freezer": [{uid:"z",summary:"Weaned",description:J({id:"weanedrat",name:"Weaned rat",low:2,source:"order",vendor:"RodentPro",nextItem:"smallrat"})},{uid:"z2",summary:"Small",description:J({id:"smallrat",name:"Small rat",low:2,source:"order",vendor:"RodentPro",nextItem:""})}],
 "todo.fish_tanks":[{uid:"t1",summary:"Prawn 75g",description:J({id:"cray-75",group:"Invert",size:"75g",wcDays:30,order:4,started:"2026-10-30",startedNote:"Shrimpy alone"})},
   {uid:"t2",summary:"Blue Dreams",description:J({id:"blue-dreams",group:"Shrimp",founders:30,started:"2026-08-10",order:13})},
   {uid:"t3",summary:"Opae",description:J({id:"opae",group:"Invert",planned:true})}],
 "todo.fish_log":[{uid:"m1",summary:"x",description:J({id:"b1",tankId:"cray-75",type:"molt",what:"Prawn",date:"2026-10-30",sortKey:1})},
   {uid:"m2",summary:"x",description:J({id:"b2",tankId:"cray-75",type:"molt",what:"Prawn",date:"2026-12-05",sortKey:2})},
   {uid:"s1",summary:"x",description:J({id:"b3",tankId:"blue-dreams",type:"sale",count:40,price:100,buyer:"Adrian (Facebook)",cat:"Shrimp",date:"2026-12-01",sortKey:3})},
   {uid:"s2",summary:"x",description:J({id:"b4",tankId:"blue-dreams",type:"sale",count:6,price:15,buyer:"Noah (Facebook)",cat:"Shrimp",date:"2026-11-19",sortKey:2})},
   {uid:"s3",summary:"x",description:J({id:"b5",tankId:null,type:"sale",count:1,price:13.3,buyer:"SAS Christmas auction",cat:"Equipment",what:"API kit",date:"2026-12-06",sortKey:4})}]
};
const hass = { states: {}, connection:{ subscribeMessage:(cb,msg)=>{ setTimeout(()=>cb({items:data[msg.entity_id]}),0); return Promise.resolve(()=>{}); },
  sendMessagePromise: async(m)=>{ calls.push(m.service+" "+JSON.stringify(m.service_data)); return {response:{ok:true,summary:"x",id:"b2"}}; } },
  callService: async(d,s,x)=>{ calls.push(d+"."+s+" "+JSON.stringify(x)); } };
const txt = (el) => el.textContent.replace(/\s+/g," ");
const R = w.document.createElement("reptile-room-card"); R.setConfig({}); w.document.body.appendChild(R); R.hass = hass;
const F = w.document.createElement("fish-room-card"); F.setConfig({}); w.document.body.appendChild(F); F.hass = hass;
let toasts=[]; w.document.body.addEventListener("hass-notification",(e)=>toasts.push(e.detail));
setTimeout(async ()=>{
  let r = R.shadowRoot;
  console.log("R:", txt(r.querySelector("ha-card")).slice(0,600));
  r.querySelector("[data-open='u1']").click();
  console.log("R modal:", txt(r.querySelector(".modal")).slice(0,500));
  r.getElementById("editbtn").click(); console.log("edit:", txt(r.querySelector(".modal")).slice(0,200));
  r.getElementById("ed_prey").value="Small rat (45-60 g), F/T"; r.getElementById("ed_freezerItem").value="smallrat";
  r.getElementById("edsave").click(); await new Promise(x=>setTimeout(x,20));
  r.getElementById("close")?.click();
  r.getElementById("buyopen").click(); r.getElementById("bcat").value="Animal"; r.getElementById("bcat").dispatchEvent(new w.Event("change")); r.getElementById("bwhat").value="FWC"; r.getElementById("bprice").value="0"; r.getElementById("bsave").click(); await new Promise(x=>setTimeout(x,20));
  r.querySelector("[data-open='u1']").click(); r.querySelector("[data-q='feed']").click(); await new Promise(x=>setTimeout(x,20));
  let f = F.shadowRoot;
  console.log("F:", txt(f.querySelector("ha-card")).slice(0,700));
  f.querySelector("[data-open='t1']").click(); console.log("F modal:", txt(f.querySelector(".modal")).slice(0,600));
  f.querySelector("[data-molt]").click(); await new Promise(x=>setTimeout(x,20));
  f.getElementById("editbtn").click(); f.getElementById("ed_stock").value="Prawn"; f.getElementById("edsave").click(); await new Promise(x=>setTimeout(x,20));
  f.getElementById("close")?.click(); f.getElementById("moneyopen").click(); console.log("Sales:", txt(f.querySelector(".modal")));
  f.getElementById("close").click(); f.querySelector("[data-open='t2']").click(); console.log("Shrimp:", txt(f.querySelector(".modal")).slice(0,400));
  console.log("CALLS:\n"+calls.join("\n")); console.log("TOASTS:", toasts.map(t=>t.message+(t.action?" [undo]":"")).join(" | "));
},50);
