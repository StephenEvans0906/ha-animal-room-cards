const { JSDOM } = require("jsdom");
const fs = require("fs");
const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;
w.eval(fs.readFileSync(require("path").join(__dirname,"../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(""+require("path").join(__dirname,"../cards/animal-room-cards.js")+"", "utf8"));
w.eval(fs.readFileSync(""+require("path").join(__dirname,"../cards/reptile-room-card.js")+"", "utf8"));
const J = JSON.stringify, calls = [];
const now = Date.now();
const data = {
 "todo.reptiles": [
  {uid:"u1", summary:"Snakey", description:J({id:"gtp",feedDays:14,freezerItem:"weanedrat",prey:"Weaned rat (30-37 g), F/T",preyPct:[10,15],species:"Green tree python",haTemp:"sensor.t",haRh:"sensor.h",tgt:{tDay:[80,86],tNight:[72,78],rhDay:[50,70],rhNight:[60,80],dayStart:7,dayEnd:19},morph:"Sorong",price:"450"})},
  {uid:"u2", summary:"Kyle", description:J({id:"cham",noFeedTracking:true})}],
 "todo.reptile_log": [
  {uid:"l1",summary:"2026-12-06 · Snakey · Fed · Weaned rat · 33 g",description:J({id:"a1",animalId:"gtp",type:"feed",date:"2026-12-06",sortKey:Date.parse("2026-12-06T07:00:00Z")+3600000,ts:1,freezerItem:"weanedrat",preyG:33,prey:"Weaned rat"})},
  {uid:"l2",summary:"2026-11-25 · Snakey · Weighed · 244 g",description:J({id:"a2",animalId:"gtp",type:"weight",date:"2026-11-25",sortKey:2,grams:244})},
  {uid:"f1",summary:"2026-12-02 · Freezer · Bought 25 · Weaned rat",description:J({id:"a3",type:"freezer",item:"weanedrat",kind:"buy",qty:25,date:"2026-12-02",sortKey:3})}],
 "todo.reptile_freezer": [{uid:"z",summary:"Weaned",description:J({id:"weanedrat",name:"Weaned rat",low:2,source:"order",vendor:"RodentPro",nextItem:"smallrat",unitCost:2.19})},{uid:"z2",summary:"Small",description:J({id:"smallrat",name:"Small rat",low:2,source:"order",unitCost:2.47})}],
 "todo.fish_tanks":[{uid:"t1",summary:"Murder Bowl 75g",description:J({id:"mb",group:"Fish",wcDays:7,livestock:[{name:"Exodon juveniles",count:23},{name:"Feeder guppies",count:null}],equipmentList:[{name:"FX6",kind:"canister",every:60,last:"2026-10-01"},{name:"Heater",kind:"heater",every:null,last:null}]})},
   {uid:"t2",summary:"Red Rili",description:J({id:"red-rili",group:"Shrimp",founders:10,salePrice:2,saleBulk:"10 for $15",keepMin:20,livestock:[{name:"Red Rili",count:null}]})},
   {uid:"t3",summary:"Fire Red",description:J({id:"fire-red",group:"Shrimp",salePrice:1.5,keepMin:10,livestock:[{name:"Fire Red",count:50}]})}],
 "todo.fish_log":[
   {uid:"w1",summary:"wc",description:J({id:"c1",tankId:"mb",type:"wc",pct:30,date:"2026-12-01",sortKey:1})},
   {uid:"cnt",summary:"cnt",description:J({id:"c2",tankId:"fire-red",type:"count",count:60,date:"2026-12-01",sortKey:2})},
   {uid:"s1",summary:"x",description:J({id:"b3",tankId:"red-rili",type:"sale",count:10,price:20,buyer:"Adrian (Facebook)",cat:"Shrimp",date:"2026-12-01",sortKey:3})},
   {uid:"e1",summary:"2026-09-16 · Red Rili · Expense · 10 Red Rili · $33.76",description:J({id:"e1",tankId:"red-rili",type:"expense",what:"10 Red Rili",price:33.76,cat:"Shrimp",date:"2026-09-16",sortKey:0})},
   {uid:"e2",summary:"x",description:J({id:"e2",type:"expense",what:"200-pack",price:165.43,cat:"Shrimp",date:"2026-12-01",sortKey:4})}]
};
const hist = { "sensor.t": Array.from({length:30},(_,i)=>({s:String(78+Math.sin(i)*5),lu:(now-86400000+i*2880000)/1000})), "sensor.h": [{s:"60",lu:(now-80000000)/1000},{s:"65",lu:(now-1000000)/1000}] };
const hass = { states: {"sensor.t":{state:"80",attributes:{unit_of_measurement:"°F"}},"sensor.h":{state:"62",attributes:{}}}, connection:{ subscribeMessage:(cb,msg)=>{ setTimeout(()=>cb({items:data[msg.entity_id]}),0); return Promise.resolve(()=>{}); },
  sendMessagePromise: async(m)=>{ if (m.type==="history/history_during_period") { calls.push("HIST "+m.entity_ids); return hist; } calls.push(m.service+" "+JSON.stringify(m.service_data)); return {response:{ok:true,summary:"x",id:"b2"}}; } },
  callService: async(d,s,x)=>{ calls.push(d+"."+s+" "+JSON.stringify(x)); } };
w.navigator.clipboard = { writeText: async (t)=>{ calls.push("CLIP "+t); } };
const txt = (el) => el ? el.textContent.replace(/\s+/g," ") : "(none)";
const R = w.document.createElement("reptile-room-card"); R.setConfig({}); w.document.body.appendChild(R); R.hass = hass;
const F = w.document.createElement("fish-room-card"); F.setConfig({}); w.document.body.appendChild(F); F.hass = hass;
let toasts=[]; w.document.body.addEventListener("hass-notification",(e)=>toasts.push(e.detail.message));
const tick=(n=30)=>new Promise(x=>setTimeout(x,n));
setTimeout(async ()=>{
 try {
  const assert = require("assert");
  const path = require("path");
  let r = R.shadowRoot;
  console.log("R head:", txt(r.querySelector(".sect2")));
  r.querySelector("[data-open='u1']").click(); await tick();
  const m = txt(r.querySelector(".modal"));
  console.log("R modal food:", /Food Cost[^W]*/.exec(m)?.[0]);
  console.log("R hist:", /Enclosure History.{0,200}/.exec(m)?.[0]);
  console.log("svg rects:", r.querySelectorAll(".hist rect").length, "polyline pts:", r.querySelector(".hist polyline")?.getAttribute("points").split(" ").length);
  r.querySelector("[data-hrs='168']").click(); await tick();
  console.log("7d on:", r.querySelector(".segb.on").textContent);
  console.log("details:", /Morph.{0,80}/.exec(txt(r.querySelector(".modal")))?.[0]);
  // log feed with prey pick smallrat
  r.getElementById("ev").value="feed"; r.getElementById("ev").dispatchEvent(new w.Event("change")); await tick();
  r.getElementById("fpick").value="fz:smallrat"; r.getElementById("logbtn").click(); await tick();
  r.getElementById("ev").value="feed"; r.getElementById("ev").dispatchEvent(new w.Event("change")); await tick();
  r.getElementById("fpick").value="shop"; r.getElementById("fprey").value="Hopper"; r.getElementById("logbtn").click(); await tick();
  // edit a log entry
  r.querySelector("[data-editlog='l1']").click(); await tick();
  console.log("editor:", txt(r.querySelector(".logedit")).slice(0,150));
  r.getElementById("le_date").value="2026-12-05"; r.getElementById("le_preyG").value="35"; r.getElementById("lesave").click(); await tick();
  // edit freezer entry
  r.getElementById("close").click(); 
  let f = F.shadowRoot;
  console.log("F money:", txt(f.querySelector(".money")));
  console.log("tiles:", [...f.querySelectorAll(".tile")].map(txt).join(" || "));
  const fCardTxt = txt(f.querySelector("ha-card"));
  assert.ok(!/\bcopy post\b/i.test(fCardTxt), "Fish card should not render Copy Post");
  assert.ok(!/\bfor sale\b/i.test(fCardTxt), "Fish card should not render For Sale");
  assert.strictEqual(f.getElementById("copypost"), null, "Fish card should not render #copypost");
  f.querySelector("[data-open='t1']").click(); await tick();
  console.log("MB modal:", /Livestock.{0,400}/.exec(txt(f.querySelector(".modal")))?.[0]);
  f.querySelector("[data-gear='FX6']").click(); await tick();
  f.getElementById("editbtn").click(); await tick();
  // list editors are field rows (no typed formats)
  const lsRows = () => [...f.querySelectorAll("#rows_ls .erow")];
  assert.strictEqual(lsRows().length, 2, "one livestock row per animal");
  assert.strictEqual(lsRows()[1].querySelector(".r-count").value, "", "unknown count shows blank");
  lsRows()[0].querySelector(".r-count").value = "22";
  f.querySelector("[data-addrow='ls']").click(); await tick();
  assert.strictEqual(lsRows().length, 3, "+ Add Livestock adds a row");
  lsRows()[2].querySelector(".r-name").value = "BN pleco"; lsRows()[2].querySelector(".r-count").value = "1";
  f.querySelector("[data-addrow='gear']").click(); await tick();
  const gRows = [...f.querySelectorAll("#rows_gear .erow")];
  const kindSel = gRows[2].querySelector(".r-kind"); kindSel.value = "co2"; kindSel.dispatchEvent(new w.Event("change", { bubbles: true })); await tick();
  assert.strictEqual(gRows[2].querySelector(".r-every").placeholder, "30", "kind change shows its default days");
  gRows[2].querySelector(".r-name").value = "CO2";
  const before3 = calls.length;
  f.getElementById("edsave").click(); await tick();
  const p3 = JSON.parse(calls.slice(before3).find((c) => c.startsWith("fish_tank_update ")).slice("fish_tank_update ".length));
  assert.strictEqual(J(p3.changes.livestock), J([{ name: "Exodon Juveniles", count: 22, renamedFrom: "Exodon juveniles" }, { name: "Feeder Guppies", count: null, renamedFrom: "Feeder guppies" }]), "livestock rows saved: " + J(p3.changes.livestock));
  // a row added in Edit Tank with a count is logged as Added (W1 12), not a Count
  const add3 = calls.slice(before3).filter((c) => c.startsWith("fish_log ")).map((c) => JSON.parse(c.slice("fish_log ".length))).find((c) => c.what === "BN Pleco"); // (saved capitalized: test118)
  assert.ok(add3 && add3.type === "added" && add3.count === 1 && add3.as_new === true, "new row logged as Added: " + J(add3));
  assert.strictEqual(J(p3.changes.equipmentList.map((g) => [g.name, g.kind, g.every])), J([["FX6", "canister", 60], ["Heater", "heater", null], ["CO2", "co2", 30]]), "equipment rows saved");
  assert.strictEqual(p3.changes.equipmentList[0].last, "2026-10-01", "existing gear keeps its last clean");
  f.getElementById("close")?.click();
  // Tank with existing salePrice/saleBulk/keepMin: no For Sale UI and saving preserves existing keys
  f.querySelector("[data-open='t2']").click(); await tick();
  const t2ModalTxt = txt(f.querySelector(".modal"));
  assert.ok(!/\bfor sale\b/i.test(t2ModalTxt), "Fish tank modal should not render For Sale");
  assert.ok(!/\bcopy post\b/i.test(t2ModalTxt), "Fish tank modal should not render Copy Post");
  assert.strictEqual(f.getElementById("copypost"), null);
  f.getElementById("editbtn").click(); await tick();
  const t2EditTxt = txt(f.querySelector(".modal"));
  assert.ok(!/\bfor sale\b/i.test(t2EditTxt), "Fish tank editor should not render For Sale");
  assert.strictEqual(f.getElementById("ed_salePrice"), null);
  assert.strictEqual(f.getElementById("ed_saleBulk"), null);
  assert.strictEqual(f.getElementById("ed_saleItem"), null);
  assert.strictEqual(f.getElementById("ed_keepMin"), null);
  f.getElementById("ed_notes").value = "Healthy colony";
  const callsBeforeT2 = calls.length;
  f.getElementById("edsave").click(); await tick();
  const t2CallStr = calls.slice(callsBeforeT2).find((c) => c.startsWith("fish_tank_update "));
  assert.ok(t2CallStr, "Saving tank editor should call fish_tank_update");
  const t2Payload = JSON.parse(t2CallStr.slice("fish_tank_update ".length));
  assert.strictEqual(t2Payload.tank, "red-rili");
  assert.strictEqual(t2Payload.changes.notes, "Healthy colony");
  assert.ok(!("salePrice" in t2Payload.changes), "Saving tank must not overwrite or clear salePrice");
  assert.ok(!("saleBulk" in t2Payload.changes), "Saving tank must not overwrite or clear saleBulk");
  assert.ok(!("saleItem" in t2Payload.changes), "Saving tank must not overwrite or clear saleItem");
  assert.ok(!("keepMin" in t2Payload.changes), "Saving tank must not overwrite or clear keepMin");
  const t2Saved = { ...JSON.parse(data["todo.fish_tanks"].find((x) => x.uid === "t2").description) };
  for (const [k, val] of Object.entries(t2Payload.changes)) { if (val === "") delete t2Saved[k]; else t2Saved[k] = val; }
  assert.strictEqual(t2Saved.salePrice, 2, "Existing salePrice must remain in saved JSON");
  assert.strictEqual(t2Saved.saleBulk, "10 for $15", "Existing saleBulk must remain in saved JSON");
  assert.strictEqual(t2Saved.keepMin, 20, "Existing keepMin must remain in saved JSON");
  f.getElementById("close")?.click(); f.getElementById("moneyopen").click(); await tick();
  f.querySelector('[data-mper="all"]').click(); await tick(); f.querySelector('[data-mtab="sales"]').click(); await tick();
  const salesTxt = txt(f.querySelector(".modal"));
  console.log("Sales:", salesTxt.slice(0,700));
  assert.ok(!/\bcopy post\b/i.test(salesTxt), "Fish Money modal should not render Copy Post");
  assert.ok(!/\bfor sale\b/i.test(salesTxt), "Fish Money modal should not render For Sale");
  assert.strictEqual(f.getElementById("copypost"), null);
  assert.ok(salesTxt.includes("All Time") && /In\$/.test(salesTxt) && /In \(\d+\)/.test(salesTxt) && /Transactions/.test(salesTxt), "Fish Money modal should keep sales totals and list");
  f.querySelector('[data-mtab="buys"]').click(); await tick();
  f.querySelector("[data-editlog='e2']").click(); await tick();
  f.getElementById("le_tankId").value="red-rili"; f.getElementById("le_price").value="$160"; f.getElementById("lesave").click(); await tick();

  // Isopod Grove card: no Copy Post / For Sale UI while keeping sales & logging
  w.eval(fs.readFileSync(path.join(__dirname, "../app/www/isopodlogic.js"), "utf8"));
  w.eval(fs.readFileSync(path.join(__dirname, "../cards/isopod-room-card.js"), "utf8"));
  data["todo.isopods"] = [
    { uid: "i1", summary: "Rubber Ducky", status: "needs_action", description: J({ count: "40", starterPrice: 25, starterSize: 10, keepMin: 15, care: { name: "Cubaris sp.", difficulty: "Moderate" } }) }
  ];
  data["todo.isopod_log"] = [
    { uid: "il1", summary: "Dec 1 · Rubber Ducky · Sold ~10 · $25 · Sam", description: J({ type: "event", date: "2026-12-01", species: "Rubber Ducky", event: "Sold", qty: 10, price: 25, note: "Sam" }) }
  ];
  const I = w.document.createElement("isopod-room-card"); I.setConfig({}); w.document.body.appendChild(I); I.hass = hass;
  await tick();
  const iso = I.shadowRoot;
  const isoCardTxt = txt(iso.querySelector("ha-card"));
  assert.ok(!/\bcopy post\b/i.test(isoCardTxt), "Isopod card should not render Copy Post");
  assert.ok(!/\bfor sale\b/i.test(isoCardTxt), "Isopod card should not render For Sale");
  assert.strictEqual(iso.getElementById("copypost"), null, "Isopod card should not render #copypost");
  iso.querySelector("[data-open='Rubber Ducky']").click(); await tick();
  const isoBinTxt = txt(iso.querySelector(".modal"));
  assert.ok(!/\bcopy post\b/i.test(isoBinTxt), "Isopod bin modal should not render Copy Post");
  assert.ok(!/\bfor sale\b/i.test(isoBinTxt), "Isopod bin modal should not render For Sale");
  assert.strictEqual(iso.getElementById("copypost"), null);
  assert.strictEqual(iso.getElementById("s_price"), null);
  assert.strictEqual(iso.getElementById("salesave"), null);
  assert.ok(iso.getElementById("binsold"), "Isopod bin modal should have Sold quick button");
  assert.ok(![...iso.querySelectorAll("#ev option")].some((o) => ["Sold", "Bought", "Traded"].includes(o.textContent)), "Isopod bin event select should not include Bought/Sold/Traded");
  iso.getElementById("close").click(); await tick();
  iso.getElementById("moneyopen").click(); await tick();
  iso.querySelector('[data-mper="all"]').click(); await tick();
  const isoSalesTxt = txt(iso.querySelector(".modal"));
  assert.ok(!/\bcopy post\b/i.test(isoSalesTxt), "Isopod Money modal should not render Copy Post");
  assert.ok(!/\bfor sale\b/i.test(isoSalesTxt), "Isopod Money modal should not render For Sale");
  assert.strictEqual(iso.getElementById("copypost"), null);
  assert.strictEqual(iso.querySelector("textarea.post"), null);
  assert.ok(isoSalesTxt.includes("Money") && /In\$25/.test(isoSalesTxt.replace(/\s+/g, "")), "Isopod Money modal should keep totals and lists");

  console.log("CALLS:\n"+calls.join("\n")); console.log("TOASTS:", toasts.join(" | "));
 } catch (e) { console.error(e); process.exit(1); }
},50);

// Molt quick button: one molter -> "🦐 Molted", several -> the molter's name; tapping logs a molt for that molter.
(async () => {
  const assert = require("assert");
  const d2 = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
  const w2 = d2.window;
  w2.eval(fs.readFileSync(require("path").join(__dirname, "../cards/shared.js"), "utf8"));
  w2.eval(fs.readFileSync(require("path").join(__dirname, "../cards/animal-room-cards.js"), "utf8"));
  w2.eval(fs.readFileSync(require("path").join(__dirname, "../cards/reptile-room-card.js"), "utf8"));
  const JS = JSON.stringify, sent = [];
  const data2 = {
    "todo.fish_tanks": [
      { uid: "p1", summary: "Prawn 75g", description: JS({ id: "prawn", group: "Invert", wcDays: 30, livestock: [{ name: "Shrimpy", count: 1 }] }) },
      { uid: "p2", summary: "Crab 20g", description: JS({ id: "crab", group: "Invert", wcDays: 30, livestock: [] }) }],
    "todo.fish_log": [
      { uid: "m1", summary: "m", description: JS({ id: "m1", tankId: "prawn", type: "molt", what: "Shrimpy", date: "2026-11-01", sortKey: 1 }) },
      { uid: "m2", summary: "m", description: JS({ id: "m2", tankId: "crab", type: "molt", what: "Pluto", date: "2026-11-02", sortKey: 2 }) },
      { uid: "m3", summary: "m", description: JS({ id: "m3", tankId: "crab", type: "molt", what: "Bluey", date: "2026-11-03", sortKey: 3 }) }],
    "todo.fish_notes": [],
  };
  const hass2 = { states: {}, connection: { subscribeMessage: (cb, msg) => { setTimeout(() => cb({ items: data2[msg.entity_id] || [] }), 0); return Promise.resolve(() => {}); },
    sendMessagePromise: async (m) => { sent.push(m); return { response: { ok: true, summary: "x", id: "i" } }; } }, callService: async () => {} };
  const F2 = w2.document.createElement("fish-room-card"); F2.setConfig({}); w2.document.body.appendChild(F2); F2.hass = hass2;
  await new Promise((r) => setTimeout(r, 60));
  const fr = F2.shadowRoot;
  fr.querySelector("[data-open='p1']").click(); await new Promise((r) => setTimeout(r, 30));
  const one = [...fr.querySelectorAll("[data-molt]")];
  assert.deepStrictEqual(one.map((b) => b.textContent.trim()), ["🦐 Molted"]);
  assert.strictEqual(one[0].getAttribute("aria-label"), "Shrimpy Molted");
  one[0].click(); await new Promise((r) => setTimeout(r, 30));
  const last = sent.filter((m) => m.service === "fish_log").pop();
  assert.deepStrictEqual({ type: last.service_data.type, what: last.service_data.what, tank: last.service_data.tank }, { type: "molt", what: "Shrimpy", tank: "prawn" });
  fr.getElementById("close").click(); await new Promise((r) => setTimeout(r, 20));
  fr.querySelector("[data-open='p2']").click(); await new Promise((r) => setTimeout(r, 30));
  assert.deepStrictEqual([...fr.querySelectorAll("[data-molt]")].map((b) => b.textContent.trim()).sort(), ["🦐 Bluey", "🦐 Pluto"]);
  console.log("molt button ok");
})().catch((e) => { console.error("Uncaught", e); process.exit(1); });
