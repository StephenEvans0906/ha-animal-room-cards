const path=require("path"),fs=require("fs"); const NB=require("/root/w/d9wU/test/iso-boot.js");
(async()=>{ const st=JSON.parse(fs.readFileSync("/root/w/d9U/out/state-leaf-old-l0.json","utf8"));
const n=await NB.boot({files:{...st.files},freeColonies:50,now:"2026-12-10T12:00:00"}); await new Promise(r=>setTimeout(r,200));
for (const t of ["today","colonies"]) { await n.tab(t); const tx=n.sr().textContent.replace(/\s+/g," "); console.log(t, (tx.match(/[^.]{0,40}(Isopods|Animals|Total|Colonies)[^.]{0,40}/g)||[]).slice(0,4).join(" || ")); }
console.log("widget:", JSON.stringify(n.widget.slice(-1)[0]||null).slice(0,400));
let csv=""; try { csv = n.card._csv ? n.card._csv("bins") : ""; } catch(e){ csv="ERR "+e.message; } console.log("csv", String(csv).slice(0,300));
process.exit(0); })();
