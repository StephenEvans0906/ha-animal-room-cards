// Persona 1: a beginner (Free) with 3 starter cultures: Dairy Cow, Powder Orange and a springtail culture. 180 days.
const { World, L } = require("./world.js");
const { tick } = L;
const NEWBIN = "\u0001new";
const KEY = new Set([22, 33, 40, 47, 55, 63, 75, 76, 90, 114, 125, 140, 160]);
async function run(days = 180) {
  const W = new World("beginner", { pro: false, seed: 11 });
  let a = await W.openDay(0, "18:00");
  for (const [name, line, kind, count, price] of [["Dairy Cow", "laevis-dairy", "", 10, 18], ["Powder Orange", "pruinosus-orange", "", 10, 15], ["Temperate White Springtails", "spring-white", "springtail", "", 8]]) {
    const t = await W.time("add", () => L.addColony(a, { name, kind, count, price }));
    W.say(`add ${name}: ${t}`); if (!/Added/.test(t)) W.finding("BROKEN", "Add A Colony failed", `${name}: ${t}`);
    W.addBin(name, line, count);
  }
  W.checkDay();
  for (let day = 1; day <= days; day++) {
    if (day >= 100 && day < 114) continue; // two weeks away, no Away Mode, phone not opened
    if (!W.chance(0.8) && !KEY.has(day) && day % 30 !== 15) continue;
    a = await W.openDay(day);
    await W.act("day", async () => {
    if (day === 114) { await L.today(a); const t = L.vis(a) + " " + a.sheet() + " " + a.toast(); W.say(`back after 14 days: ${t.slice(0, 300)}`); if (!/Mark The Gap As Away|Away/i.test(t)) W.finding("CONFUSING", "No Mark The Gap As Away after 14 days away", t.slice(0, 300)); else { const b = a.$('[data-app="gapaway"]'); if (b) { b.click(); await tick(200); W.say("gap marked: " + a.toast()); } } }
    // the round
    const useAll = W.chance(0.6);
    if (useAll) { const r = await W.time("logAllDue", () => L.logAllDue(a)); if (r.n) W.say(`Log All Due ${r.n}: ${r.t}`); }
    else { const n = await W.time("roundByBin", () => L.roundByBin(a)); if (n) W.say(`round by bin: ${n} taps`); }
    // after the round nothing on Today is still due
    await L.today(a); const left = L.chips(a).filter((c) => !c.done); const btn = a.$("#tendall");
    if (left.length) W.finding("BROKEN", "Jobs still due on Today after the round", left.map((c) => `${c.bin}:${c.k}`).join(", "));
    if (btn && !btn.disabled && /\(\d+\)/.test(btn.textContent)) W.finding("CONFUSING", "Log All Due still offers jobs after doing them", btn.textContent);
    // a mistake: a chip tapped for the wrong bin, then Undo
    if (day === 22) { await L.today(a); W.say("mistake: Misted + Fed done again on Dairy Cow from its page, then Undo"); await L.open(a, "Dairy Cow"); const q = a.$('[qmenu="mist"]') || a.$('[data-qmenu="mist"]'); if (q) { q.click(); await tick(80); const both = a.$('[data-qmf="both"]'); if (both) { both.click(); await tick(300); } W.say("toast: " + a.toast()); await L.undoToast(a); W.say("after undo: " + a.toast()); } }
    // counts: monthly, numbers going up, written loosely sometimes
    if (day % 30 === 15) {
      for (const name of ["Dairy Cow", "Powder Orange"]) {
        if (!W.model.has(name) || W.model.get(name).gone) continue;
        const m = W.model.get(name), n = Math.round((m.count || 10) * (1.2 + W.rand() * 0.4));
        const typed = W.chance(0.4) ? `about ${n}` : String(n);
        const t = await W.time("count", () => L.logEv(a, name, "Count Update", { qty: typed }));
        W.say(`count ${name} ${typed}: ${t}`); if (/⚠️/.test(t) || !/Count|Logged|✅/.test(t)) W.finding("BROKEN", "Count Update refused", `${typed}: ${t}`); else W.setCount(name, n);
      }
    }
    if (day === 33) { const t = await L.logEv(a, "Dairy Cow", "Mancae Spotted", { note: "lots of tiny white ones" }); W.say("mancae: " + t); }
    if (day === 40) { const t = await L.logEv(a, "Powder Orange", "Mold / Mites", { note: "white fuzz on the carrot" }); W.say("mold: " + t); await L.today(a); const tx = L.vis(a); if (!/Mold|Mites|Problem/i.test(tx)) W.finding("CONFUSING", "A logged problem doesn't show on Today", tx.slice(0, 200)); }
    if (day === 47) { await L.open(a, "Powder Orange"); const b = a.$("#probclr"); if (b) { b.click(); await tick(300); W.say("problem cleared: " + a.toast()); } else W.finding("BROKEN", "No Problem Cleared on the colony page", ""); }
    if (day === 55) { const t = await L.logEv(a, "Dairy Cow", "Loss", { qty: 2, note: "found 2 dead" }); W.say("loss: " + t); if (!/⚠️/.test(t)) W.adj("Dairy Cow", -2); }
    // a split: a new bin of the same line; Powder Orange's split must never offer Dairy Cow as Into
    if (day === 63) {
      await L.open(a, "Powder Orange"); L.vis(a); a.put("#ev", "Split"); await tick(80);
      const into = [...a.$("#fsplit").options].map((o) => o.value);
      W.say(`Powder Orange split offers Into: ${into.join(", ")}`);
      if (into.includes("Dairy Cow") || into.includes("Temperate White Springtails")) W.finding("DATA", "Split offers another species' bin under Into", into.join(", "));
      const n = Math.floor((W.model.get("Dairy Cow").count || 20) / 2);
      const t = await W.time("split", () => L.logEv(a, "Dairy Cow", "Split", { qty: n, newName: "Dairy Cow #2" }));
      W.say(`split Dairy Cow ${n} → new bin: ${t}`);
      const nb = a.bins().find((b) => b.name !== "Dairy Cow" && /Dairy Cow/.test(b.name));
      if (nb) { W.addBin(nb.name, "laevis-dairy", n); W.adj("Dairy Cow", -n); W.say(`new bin ${nb.name} line=${nb.d.line || ""} gen=${nb.d.gen || ""} guide=${nb.d.guide}`); } else W.finding("BROKEN", "Split into a new bin made no bin", t);
    }
    if (day === 75) { const r = await W.time("buy", () => L.buyForm(a, { bin: NEWBIN, what: "Rubber Ducky", qty: 10, price: 45 })); W.say("buy new bin: " + JSON.stringify(r)); }
    if (day === 76) { const b = a.bins().find((x) => /Rubber Ducky/i.test(x.name)); W.say("purchase → new bin is: " + (b ? `${b.name} count ${b.d.count}` : "none")); if (b) W.addBin(b.name, "cubaris-ducky", 10); else { const r = await L.buyForm(a, { bin: NEWBIN, what: "Rubber Ducky", qty: 10, price: 45 }); W.say("retry " + JSON.stringify(r)); } }
    if (day === 90) {
      // 4 isopod colonies + 1 springtail; the 5th isopod colony is still free, the 6th is not
      let t = await L.addColony(a, { name: "Orange Dairy Cow", count: 10, price: 25 }); W.say("add 5th: " + t); if (/Added/.test(t)) W.addBin("Orange Dairy Cow", "laevis-orange", 10); else W.finding("BROKEN", "The 5th isopod colony was refused on Free (springtails don't count)", t);
      t = await L.addColony(a, { name: "Zebra", count: 10, keep: true }); const sh = a.sheet() + " " + L.vis(a, a.w.document.body); W.say(`add 6th: ${t} | sheet: ${sh.slice(0, 300)}`);
      if (/Added/.test(t)) { W.finding("BROKEN", "A 6th isopod colony was added on Free", t); W.addBin("Zebra", "zebra", 10); }
      if (!/Archive/.test(sh)) W.finding("CONFUSING", "The free-limit sheet has no Archive", sh.slice(0, 200));
      // a second springtail culture still goes in
      t = await L.addColony(a, { name: "Orange Springtails", kind: "springtail" }); W.say("springtail at the limit: " + t); if (!/Added/.test(t)) W.finding("BROKEN", "A springtail culture was refused at the free limit", t + " " + a.sheet().slice(0, 200)); else W.addBin("Orange Springtails", "spring-orange", null);
      await L.closeAll(a);
    }
    if (day === 125) { const r = await W.time("sale", () => L.saleForm(a, { bin: "Dairy Cow", qty: 10, price: 20, buyer: "Sam" })); W.say("sale: " + JSON.stringify(r)); if (/✅|Logged|Sold/.test(r.t) && !/⚠️/.test(r.t)) W.adj("Dairy Cow", -10); }
    if (day === 140) {
      // the owner's rule: Orange Dairy Cow bought into the Dairy Cow bin is refused
      const r = await L.buyForm(a, { bin: "Dairy Cow", what: "Orange Dairy Cow", qty: 5, price: 20, cat: "Isopods" }); W.say("buy Orange Dairy Cow into Dairy Cow: " + JSON.stringify(r));
      if (!/Lines Stay Separate/.test(r.t)) { W.finding("DATA", "Orange Dairy Cow bought into the Dairy Cow bin was not refused", r.t); W.adj("Dairy Cow", 5); }
      const r2 = await L.buyForm(a, { bin: "Dairy Cow", what: "Dairy Cows", qty: 5, price: 15, cat: "Isopods" }); W.say("buy Dairy Cows into Dairy Cow: " + JSON.stringify(r2)); if (/Lines Stay Separate|⚠️/.test(r2.t)) W.finding("BROKEN", "A purchase of the bin's own species was refused", r2.t); else W.adj("Dairy Cow", 5);
    }
    if (day === 160) { const t = await L.logEv(a, "Rubber Ducky", "Loss", { qty: 3 }); W.say("ducky loss: " + t); if (!/⚠️/.test(t) && W.model.has("Rubber Ducky")) W.adj("Rubber Ducky", -3); }
    });
    if (day % 10 === 0) await W.renderMs("Dairy Cow");
    W.checkDay();
  }
  return W.save();
}
if (require.main === module) run(+process.argv[2] || 180).then((o) => { console.log(JSON.stringify({ findings: o.findings, confused: o.confused, gaveUp: o.gaveUp, timings: o.timings, summary: o.summary }, null, 1)); process.exit(0); }).catch((e) => { console.error(e); process.exit(1); });
module.exports = { run };
