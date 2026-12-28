// Is the Due First big line colored? Parses each card's <style> text and checks the cascade in jsdom (no shadow DOM).
const fs=require("fs"),{JSDOM}=require(process.env.REPO+"/node_modules/jsdom");
const cards={"isopod-room-card.js":["neg","bad"],"animal-room-cards.js":["neg","warnc"],"reptile-room-card.js":["late","warnc"]};
for(const [f,classes] of Object.entries(cards)){
  const src=fs.readFileSync(process.env.REPO+"/cards/"+f,"utf8");
  const rules=src.split("\n").filter(l=>/^\.[a-z].*\{.*color/.test(l)).join("\n");
  for(const c of classes){
    const dom=new JSDOM(`<style>:root{--w-soft:grey;--t-soft:grey;--t-late:red;--t-warn:orange}${rules}</style><div class="kv"><span>Name</span><span><span id="d" class="duebig ${c}">Overdue 5d</span></span></div><span id="ref" class="${c}">ref</span>`);
    const w=dom.window,g=id=>w.getComputedStyle(w.document.getElementById(id)).color;
    console.log(f, "."+c, "due line color:", g("d"), "| same class outside a row:", g("ref"));
  }
}
