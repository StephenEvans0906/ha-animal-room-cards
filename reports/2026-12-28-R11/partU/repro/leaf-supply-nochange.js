// R6 part U: Leaflitter Edit Supply saved with no change on the 3541799 phone's supply (out/state-leaf-old-room.json, or a state file as the first argument). Run: REPO=<checkout> node leaf-supply-nochange.js
const fs=require("fs"),path=require("path");const REPO=require("path").resolve(process.env.REPO||"/root/w/r11wU");const B=require(path.join(__dirname, "iso-kit.js"))(REPO);
const tick=(ms)=>new Promise(r=>setTimeout(r,ms));
(async()=>{const st=JSON.parse(fs.readFileSync(process.argv[2]||path.join(__dirname,"..","out","state-leaf-old-room.json"),"utf8"));
const n=await B.boot({files:{...st.files},ls:st.ls,freeColonies:50,now:"2026-12-10T12:00:00"});await tick(150);
const c=n.w.document.querySelector("isopod-room-card"),s=c._state;
const x=JSON.parse(n.files["fishroom/supplies.json"])[0];
// the real way in: the Supplies list's edit button
await n.tab("more").catch(()=>{}); let b=c.shadowRoot.querySelector(`[data-supedit]`); if(!b&&c.shadowRoot.getElementById("supshow")){c.shadowRoot.getElementById("supshow").click();await tick(80);b=c.shadowRoot.querySelector(`[data-supedit]`);}
console.log("edit button:", !!b); if(b){b.click();await tick(80);} else {Object.assign(s,{modal:"supply",supEdit:x.uid,supBase:{uid:x.uid,d:JSON.parse(x.description)},open:null});c._render();await tick(60);}
const R=c.shadowRoot; console.log("form:", ["su_name","su_qty","su_unit","su_low","su_exp","su_note","su_prep","su_how"].map(id=>{const e=R.getElementById(id);return `${id}=${e?JSON.stringify(e.value):"-"}`}).join(" "));
console.log("before", n.files["fishroom/supplies.json"]);
R.getElementById("susave").click();await tick(200);console.log("toast", n.toast());console.log("after ", n.files["fishroom/supplies.json"]);process.exit(0);})();
