// Print a row's old log (from out/old-phone-files.json): node hist.js "Tank:regex" ...
const f=JSON.parse(require("fs").readFileSync(require("path").join(__dirname,"out/old-phone-files.json"),"utf8"));
const tanks=JSON.parse(f["tanks.json"]).map(x=>JSON.parse(x.description));
const log=JSON.parse(f["log.json"]).map(x=>JSON.parse(x.description));
for (const w of process.argv.slice(2)){const [tn,rx]=w.split(":");const t=tanks.find(t=>t.name===tn);
console.log("==",tn,JSON.stringify(t.livestock));
log.filter(o=>String(o.tankId)===String(t.id)&&["added","loss","sale","birth","count"].includes(o.type)&&new RegExp(rx,"i").test(o.what||"")).sort((a,b)=>(a.date+a.ts).localeCompare(b.date+b.ts)).forEach(o=>console.log(o.date,o.type,JSON.stringify(o.what),o.count,o.note||"",o.source||"",o.fx?JSON.stringify(o.fx):"",o.move||""));}
