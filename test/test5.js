const src=require('fs').readFileSync(require('path').join(__dirname,'test3.js'),'utf8');
eval(src.slice(0, src.indexOf('setTimeout(async')) + `
setTimeout(async ()=>{
  let r=R.shadowRoot;
  console.log("hbtns:", txt(r.querySelector(".hbtns")));
  r.getElementById("buyopen").click(); await tick();
  r.getElementById("bcat").value="Animal"; r.getElementById("bcat").dispatchEvent(new w.Event("change")); await tick();
  console.log(txt(r.querySelector(".modal")).slice(0,300));
  r.getElementById("bwhat").value="Nova"; r.getElementById("bspecies").value="False water cobra"; r.getElementById("bprice").value="300"; r.getElementById("bsave").click(); await tick(60);
  r.getElementById("buyopen").click(); await tick(); r.getElementById("bwhat").value="Bulb"; r.getElementById("bprice").value="12"; r.getElementById("bsave").click(); await tick();
  console.log(calls.join("\\n")); console.log(toasts.join(" | "));
},50);`);
