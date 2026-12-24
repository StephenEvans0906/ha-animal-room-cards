// Isopod I9 final sweep, stream B (test261): 90 days of use through the card with a faithful script stand-in (isoLog):
// Edit Entry repairs later entries, backdated Split / Arrived recount, uncounted Undo, Count Kept on a move, misting 0, restock vs starter.
const fs=require("fs"),path=require("path").join(__dirname, "..");
const {JSDOM}=require(path+"/node_modules/jsdom");
const J=JSON.stringify;
const tick=(ms=15)=>new Promise(r=>setTimeout(r,ms));
function make(start="2026-09-23T17:00:00Z"){
  const dom=new JSDOM(`<!DOCTYPE html><body></body>`,{runScripts:"outside-only",url:"https://localhost/"});
  const w=dom.window,RealDate=w.Date; const st=w.setTimeout.bind(w);w.setTimeout=(f,ms,...a)=>st(f,ms===700?1:ms,...a); const clk={now:Date.parse(start)};
  w.Date=class extends RealDate{constructor(...a){if(a.length)super(...a);else super(++clk.now);}static now(){return ++clk.now;}};
  for(const f of ["cards/shared.js","app/www/isopodlogic.js","cards/isopod-room-card.js"]) w.eval(fs.readFileSync(path+"/"+f,"utf8"));
  const M=w.IsopodLogic;
  const data={"todo.isopods":[],"todo.isopod_log":[],"todo.isopod_notes":[],"todo.isopod_supplies":[],"todo.isopod_deleted":[]},subs={};
  let u=0; const push=e=>subs[e]&&subs[e]({items:data[e].map(x=>({...x}))});
  const today=()=>new RealDate(clk.now-7*3600000).toISOString().slice(0,10);
  const pretty=s=>new RealDate(s+"T12:00:00Z").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
  const script=(svc,sd)=>{
    if(svc==="isopod_add"){data["todo.isopods"].push({uid:`nb${++u}`,summary:sd.species,status:"needs_action",description:J({id:`bin-${u}`,added:pretty(today()),care:{looks:"x"},...(sd.count?{count:/^\d+$/.test(sd.count)?+sd.count:sd.count}:{})})});push("todo.isopods");return{ok:true,summary:`Added ${sd.species}`};}
    if(svc==="isopod_log"){
      const bin=sd.species?data["todo.isopods"].find(b=>b.summary===sd.species):null;
      const r=M.isoLog(bin,sd,{now:++clk.now,today:today()});
      if(!r.ok)return r;
      data["todo.isopod_log"].push({uid:`u${++u}`,summary:r.summary,status:"needs_action",description:J(r.entry)});
      if(bin){bin.description=J(r.next);bin.status=r.status;push("todo.isopods");}
      push("todo.isopod_log");return{ok:true,id:r.entry.id,summary:r.summary};
    }
    return{ok:true,summary:"ok"};
  };
  const hass={states:{},connection:{
    subscribeMessage:(cb,m)=>{subs[m.entity_id]=cb;setTimeout(()=>push(m.entity_id),0);return Promise.resolve(()=>{});},
    sendMessagePromise:async m=>{if(m.service==="get_items")return{response:{[m.target.entity_id]:{items:data[m.target.entity_id].map(x=>({...x}))}}};return{response:script(m.service,m.service_data)};}},
    callService:async(dm,sv,d)=>{const l=data[d.entity_id];
      if(sv==="add_item")l.push({uid:`a${++u}`,summary:d.item,status:"needs_action",description:d.description});
      if(sv==="update_item"){const it=l.find(x=>x.uid===d.item);if(!it)throw new Error("no item");if(d.description)it.description=d.description;if(d.rename)it.summary=d.rename;if(d.status)it.status=d.status;}
      if(sv==="remove_item"){const i=l.findIndex(x=>x.uid===d.item);if(i>=0)l.splice(i,1);}
      push(d.entity_id);}};
  const card=w.document.createElement("isopod-room-card");card.setConfig({});w.document.body.appendChild(card);
  const notes=[];card.addEventListener("hass-notification",e=>notes.push(e.detail));card.hass=hass;
  const R=card.shadowRoot;
  const h={w,card,R,M,data,notes,clk,today,script,hass,$:id=>R.getElementById(id),
    last:()=>notes.length?notes[notes.length-1].message:"",
    bin:n=>data["todo.isopods"].find(x=>x.summary===n), bd:n=>JSON.parse(h.bin(n).description),
    ents:n=>M.IsoLogic.ents(data["todo.isopod_log"],n),
    all:()=>data["todo.isopod_log"].map(x=>({it:x,d:JSON.parse(x.description)})).filter(x=>x.d.type==="event"),
    log:(ev,bin,extra={})=>card._logVia("isopod_log",{species:bin,event:ev,...extra},bin,"todo.isopod_log"),
    del:async uid=>{await card._removeLog("todo.isopod_log",uid,"x");},
    edit:async(uid,ch)=>{const it=data["todo.isopod_log"].find(x=>x.uid===uid);const old=JSON.parse(it.description),d={...old,...ch};
      Object.keys(d).forEach(k=>{if(d[k]===undefined)delete d[k];});
      if(ch.date&&ch.date!==old.date){d.sortKey=Date.parse(ch.date+"T07:00:00Z")+(old.sortKey-Date.parse(old.date+"T07:00:00Z"));}
      const why=card._editCheck(d,old);if(why)return{error:why};
      const r=await card._commitEdit("todo.isopod_log",it,old,d,card._summaryFor(d,it.summary));await tick(5);return r;},
    open:async n=>{card._state.open=n;card._state.modal=null;card._render();await tick();},
    addDays:(n)=>{const wk=()=>M.weekStartOf(today());for(let i=0;i<n;i++){const a=wk();clk.now+=86400000;if(wk()!==a)data["todo.isopods"].forEach(b=>{const d=JSON.parse(b.description);if(!d.archived)b.status="needs_action";});}push("todo.isopods");},
  };
  return h;
}


const assert = require("assert");
const bin = async (h, extra) => { h.script("isopod_add", { species: "Zebra", ...extra }); await tick(); };
const uid = (h, f) => h.all().find((x) => f(x.d)).it.uid;
const add = (h, u, name, d) => h.data["todo.isopods"].push({ uid: u, summary: name, status: "needs_action", description: J({ id: "bin-" + u, care: { looks: "x" }, ...d }) });
(async () => {
  let h;
  // Edit Entry repairs later entries' undo data, as a delete does
  h = make(); await bin(h);
  await h.log("Protein", "Zebra"); const d1 = h.today(); h.addDays(14); await h.log("Protein", "Zebra");
  await h.edit(uid(h, (d) => d.date === d1), { event: "Note", note: "oops, not protein" });
  await h.del(uid(h, (d) => d.event === "Protein"));
  assert.strictEqual(h.bd("Zebra").protein, undefined, "A: no Protein entry left, no protein date");
  h = make(); await bin(h);
  await h.log("Protein", "Zebra"); const a = h.today(); h.addDays(14); await h.log("Protein", "Zebra");
  await h.edit(uid(h, (d) => d.date === a), { date: "2026-09-01" });
  await h.del(uid(h, (d) => d.date !== "2026-09-01"));
  assert.strictEqual(h.bd("Zebra").protein, "2026-09-01", "B");
  h = make("2026-12-22T17:00:00Z"); await bin(h);
  await h.log("Misted & Fed", "Zebra", { date: "2026-12-21" }); await h.log("Misted & Fed", "Zebra");
  h.script("isopod_add", { species: "Other" }); await tick();
  await h.edit(uid(h, (d) => d.date === "2026-12-21"), { species: "Other" });
  await h.del(uid(h, (d) => d.species === "Zebra"));
  assert.deepStrictEqual([h.bd("Zebra").last_care, h.bin("Zebra").status], [undefined, "needs_action"], "C");
  h = make(); await bin(h);
  await h.log("Mold / Mites", "Zebra", { note: "mites" }); h.addDays(2); await h.log("Problem Cleared", "Zebra");
  await h.edit(uid(h, (d) => d.event === "Mold / Mites"), { note: "just white fuzz" });
  await h.del(uid(h, (d) => d.event === "Problem Cleared"));
  assert.ok(/: just white fuzz$/.test(h.bd("Zebra").problem), `D: ${h.bd("Zebra").problem}`);
  h = make(); await bin(h);
  await h.log("Mold / Mites", "Zebra", { note: "mites" }); h.addDays(2); await h.log("Problem Cleared", "Zebra");
  await h.edit(uid(h, (d) => d.event === "Mold / Mites"), { event: "Note" });
  await h.del(uid(h, (d) => d.event === "Problem Cleared"));
  assert.ok(!h.bd("Zebra").problem, "E");
  // Undo of the purchase that first counted a bin: uncounted again, not 0
  h = make(); await bin(h);
  await h.log("Bought", "Zebra", { quantity: 6, price: 10, date: "2026-09-10" }); assert.strictEqual(h.bd("Zebra").count, 6);
  await h.notes[h.notes.length - 1].action.action(); await tick();
  assert.strictEqual(h.bd("Zebra").count, undefined, "F");
  // moving an old Count Update to another bin says the source count was kept
  h = make(); await bin(h, { count: "30" }); h.script("isopod_add", { species: "Other", count: "10" }); await tick();
  const born = h.today ? h.today() : null; assert.ok(born); h.addDays(5); // (dated after the bin was added: an earlier one is only a log line)
  await h.log("Count Update", "Zebra", { quantity: 40, date: new Date(Date.parse(born) + 86400000).toISOString().slice(0, 10) });
  const r = await h.edit(uid(h, (d) => d.event === "Count Update"), { species: "Other" });
  assert.ok(/Zebra Count Kept/.test(r.note), J(r));
  // a backdated Split and Arrived recount from the log (a Count Update after them already says the number)
  h = make("2026-12-22T19:00:00Z");
  for (const [s, c] of [["Zebra", "50"], ["Other", "10"]]) h.script("isopod_add", { species: s, count: c }); await tick();
  await h.log("Count Update", "Zebra", { quantity: 60 }); await h.log("Count Update", "Other", { quantity: 10 });
  await h.open("Zebra"); await h.card._split(h.card._model().bins.find((x) => x.summary === "Zebra"), "3", "Other", "", "", "2026-12-15"); await tick(50);
  assert.deepStrictEqual([h.bd("Zebra").count, h.bd("Other").count], [60, 10]);
  h = make("2026-12-01T19:00:00Z"); h.script("isopod_add", { species: "Zebra", count: "10" }); await tick();
  await h.log("Bought", "Zebra", { quantity: 10, price: 60, order: "open" });
  h.addDays(20); await h.log("Count Update", "Zebra", { quantity: 25 });
  await h.open("Zebra"); h.R.querySelector("[data-arrive]").click(); await tick();
  h.$("oalive").value = "8"; h.$("odoa").value = "2"; h.$("oarrdate").value = "2026-12-10"; h.$("oarrsave").click(); await tick(100);
  assert.strictEqual(h.bd("Zebra").count, 25);
  // misting every 0 days: never due, and Tend All leaves it
  h = make("2026-12-22T19:00:00Z"); await tick(); add(h, "a", "NoMist", { every: { mist: 0 }, last_care: "2026-12-01" });
  await h.hass.callService("todo", "update_item", { entity_id: "todo.isopods", item: "a" }); await tick();
  h.card._render(); assert.ok(!/Need Tending/.test(h.R.querySelector(".big").textContent), h.R.querySelector(".big").textContent);
  await h.card._tendAll(); await tick(); assert.strictEqual(h.all().length, 0, h.last());
  // a later restock doesn't hide the starter price
  h = make("2026-12-22T19:00:00Z"); await tick(); add(h, "r", "Ruby", { starterPrice: 40, added: "Dec 1, 2026", count: 10 });
  await h.hass.callService("todo", "update_item", { entity_id: "todo.isopods", item: "r" }); await tick();
  await h.log("Bought", "Ruby", { quantity: 5, price: 15 }); await tick();
  assert.strictEqual(h.card._model().money.spends.reduce((s, e) => s + (+e.price || 0), 0), 55);
  console.log("test261 OK"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
