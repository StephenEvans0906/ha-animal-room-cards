// Duet item E: shows how odd Home Assistant records look on the main page, the tank popup and Money.
// Run from the repo root after npm ci:  node reports/2026-12-18-E/duet-E-odd-records.js  (it reuses the F walk boot code)
const fs=require("fs");const src=fs.readFileSync(require("path").join(process.cwd(),"reports/2026-12-18-F/duet-F-walk.js"),"utf8");
const head=src.slice(0,src.indexOf("// ---- census of words on screen ----"));
eval(head+`;(async()=>{
const tank=(id,name,extra={})=>({uid:"u-"+id,summary:name,status:"needs_action",description:J({id,name,group:"Fish",wcDays:7,livestock:[{name:"Guppy",count:5}],...extra})});
const logI=(id,extra)=>({uid:"u-"+id,summary:"entry "+id,status:"needs_action",description:J({id,tankId:"t5",type:"wc",date:"2026-12-10",ts:1,...extra})});
const files={"fishroom/tanks.json":J([tank("t5","Days Bad",{wcDays:"often",feedDays:-3,testDays:1e12,volume:"big",livestock:[null,5,{name:5,count:"many"},{name:"Ok Row",count:-4}],doses:"daily",equipmentList:[{name:"F",every:"soon",last:"yesterday"}]})]),
"fishroom/log.json":J([logI("l1",{}),logI("l4",{type:"sale",what:"Guppy",count:"many",price:"free"}),logI("l5",{type:"sale",what:{a:1},note:[1,2],buyer:7}),logI("l2",{date:"2026-02-30",pct:1e9}),logI("l6",{type:"explode"})]),"fishroom/supplies.json":J([{uid:"s",summary:"Supply Bad",status:"needs_action",description:J({id:"s1",qty:"lots",low:{},unit:5,exp:"never"})}])};
const h=await boot(files);
console.log("MAIN:",h.R().querySelector("ha-card").textContent.replace(/\\s+/g," ").slice(0,1500));
openTank(h,"Days Bad");await tick();
console.log("\\nPOPUP:",h.R().querySelector(".modal").textContent.replace(/\\s+/g," ").slice(0,2500));
click(h,"close");await tick();click(h,"moneyopen");await tick();
console.log("\\nMONEY:",h.R().querySelector(".modal").textContent.replace(/\\s+/g," ").slice(0,1200));
process.exit(0)})().catch(e=>{console.log("ERR",e);process.exit(1)});`);
