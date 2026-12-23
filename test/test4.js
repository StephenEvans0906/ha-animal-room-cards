const src=require('fs').readFileSync(require('path').join(__dirname,'test3.js'),'utf8');
const head=src.slice(0, src.indexOf('setTimeout(async'));
eval(head.replace('"todo.fish_log":[', '"todo.fish_log":[').replace('{uid:"f1",', '{uid:"e9",summary:"2026-12-03 · General · Expense · UVB · $35",description:J({id:"e9",type:"expense",what:"UVB",price:35,cat:"Heat / Light",date:"2026-12-03",sortKey:9})},{uid:"f1",') + `
setTimeout(async ()=>{
  let r=R.shadowRoot;
  console.log("money:", txt(r.querySelector(".money")));
  r.getElementById("buyopen").click(); await tick();
  r.getElementById("bwhat").value="Bulb"; r.getElementById("bprice").value="20"; r.getElementById("bcat").value="Supplies"; r.getElementById("bfor").value="Snakey"; r.getElementById("bsave").click(); await tick();
  r.getElementById("moneyopen").click(); await tick();
  r.querySelector('[data-mtab="buys"]').click(); await tick();
  console.log("spend:", txt(r.querySelector(".modal")).slice(0,400));
  r.querySelector("[data-mentry='e9']").click(); await tick(); r.getElementById("mentryedit").click(); await tick();
  r.getElementById("le_price").value="36"; r.getElementById("lesave").click(); await tick();
  r.getElementById("close").click(); r.getElementById("fzopen").click(); await tick();
  r.getElementById("fzqty").value="20"; r.getElementById("fzprice").value="54.8"; r.getElementById("fzbuy").click(); await tick();
  let f=F.shadowRoot; f.getElementById("buyopen").click(); await tick();
  console.log("fbuy:", txt(f.querySelector(".modal")).slice(0,300));
  f.getElementById("bfor").value="mb"; f.getElementById("bwhat").value="Food"; f.getElementById("bprice").value="12"; f.getElementById("bsave").click(); await tick();
  f.getElementById("moneyopen").click(); await tick(); console.log("money modal:", /Category.{0,200}/.exec(txt(f.querySelector(".modal")))?.[0]);
  console.log(calls.join("\\n")); console.log(toasts.join(" | "));
},50);`);
