const src=require('fs').readFileSync(require('path').join(__dirname,'test3.js'),'utf8');
let head=src.slice(0, src.indexOf('setTimeout(async'));
head=head.replace('const data = {','const data = {"todo.reptile_briefing":[{uid:"ps",summary:"Page Settings",description:JSON.stringify({current:{labels:{title:"Scale Room",purchase:"Buy"},hide:["spending"],order:["freezer","animals"],tile:["status","sensor"],density:"compact",accent:"jade",thresholds:{shopWeeks:3}},prev:{}})}],"todo.fish_notes":[{uid:"n1",summary:"Notes",description:"x"},{uid:"ps2",summary:"Page Settings",description:JSON.stringify({current:{hide:["money"],order:["groups","forsale"],tile:["status","count"],accent:"coral"},prev:{}})}],');
eval(head+`
setTimeout(async ()=>{
  let r=R.shadowRoot, f=F.shadowRoot;
  console.log("R:", txt(r.querySelector("ha-card")).slice(0,500));
  console.log("R style has jade:", r.querySelector("style").textContent.includes("#4fb38a"), "compact:", r.querySelector("style").textContent.includes("minmax(135px"));
  console.log("F:", txt(f.querySelector("ha-card")).slice(0,500));
  r.getElementById("layoutundo").click(); await tick();
  console.log(calls.join("\\n"));
},60);`);
