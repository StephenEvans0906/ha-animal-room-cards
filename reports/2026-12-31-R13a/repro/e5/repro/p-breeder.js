// Persona 2: a 60-bin breeder selling online (Pro): Sale Stock bins, claims, holds, paid, shipping costs, heat packs, trades,
// DOA refunds, splits, a weekly count, Log All Due daily, a rack-by-rack round weekly, a bin-by-bin round monthly.
const { World, L, addD } = require("./world.js");
const { tick } = L;
const LINES = [["Dairy Cow", "", 8, 60, "laevis-dairy"], ["Dairy Cow", "Line B", 6, 60, "laevis-dairy-B"], ["Rubber Ducky", "", 6, 25, "ducky"], ["Powder Orange", "", 8, 80, "pruinosus-orange"],
  ["Zebra", "", 6, 40, "zebra"], ["Magic Potion", "", 6, 30, "potion"], ["Panda King", "", 6, 20, "panda"], ["Spanish Orange", "", 6, 40, "spanish"], ["Orange Dairy Cow", "", 8, 50, "laevis-orange"]];
async function bulk(a, sp, line, n, c) {
  await L.closeAll(a); await a.tab("colonies"); const t = a.$('[data-isotool="bulk"]') || a.$('[data-isotool="tools"]'); t.click(); await tick(100);
  if (!a.$("#bk_sp")) { const b = a.$('[data-isotool="bulk"]'); b.click(); await tick(100); }
  a.put("#bk_sp", sp); if (line) a.put("#bk_line", line); a.put("#bk_n", String(n)); a.put("#bk_c", String(c)); await a.click("#bk_go", 800); const msg = a.toast(); await L.closeAll(a); return msg;
}
const lineOfBin = (W, name) => (W.model.get(name) || {}).line;
async function run(days = 365) {
  const W = new World("breeder", { pro: true, seed: 22 });
  let a = await W.openDay(0, "09:00");
  const money = { in: 0, spent: 0 }; W.money = money;
  for (const [sp, line, n, c, id] of LINES) {
    const t = await W.time("bulk", () => bulk(a, sp, line, n, c)); W.say(`bulk ${sp} ${line} ×${n}: ${t}`);
    const base = sp + (line ? ` (${line})` : "");
    for (const b of a.bins()) if (!W.model.has(b.name) && b.name.startsWith(base) && (line || !/\(/.test(b.name))) W.addBin(b.name, id, c);
  }
  W.say(`bins: ${a.bins().length}; model ${W.model.size}`);
  if (a.bins().length !== 60) W.finding("BROKEN", "Add Several Bins made the wrong number", `${a.bins().length}`);
  // Sale Stock on the last two bins of each line (Edit Bin)
  for (const name of [...W.model.keys()].filter((n) => /#(5|6)$/.test(n))) { const t = await W.time("edit", () => L.editBin(a, name, { salestock: true })); if (!/Sale Stock On/.test(t)) W.finding("BROKEN", "Sale Stock didn't save", `${name}: ${t}`); W.model.get(name).stock = true; }
  // heat packs as a supply
  await L.closeAll(a); await a.tab("more"); const sb = L.find(a, "button", /Add Supply/); if (sb) { sb.click(); await tick(120); const ids = [...a.$$("input"), ...a.D$$("input")].map((x) => x.id).filter(Boolean); W.say("supply form ids: " + ids.join(",")); if (a.$("#su_name")) { a.put("#su_name", "Heat Packs"); a.put("#su_qty", "40"); } const sv = L.find(a, "button", /^\s*(Save|Add)\s*$/); if (sv) { sv.click(); await tick(300); } W.say("supply: " + a.toast()); await L.closeAll(a); }
  W.checkDay();
  const buyers = ["Priya S", "Jordan", "Mia R", "Alex T", "Sam", "Chris B", "Taylor", "Morgan"], plats = ["Facebook", "Instagram", "eBay", "Expo", "Website"];
  const sales = []; // uids of sales logged
  for (let day = 1; day <= days; day++) {
    a = await W.openDay(day, W.chance(0.5) ? "07:00" : "20:30");
    await W.act("day", async () => {
      const wd = new Date(W.date + "T12:00:00Z").getUTCDay();
      // the round: Log All Due most days; Sundays rack by rack; the 1st of the month bin by bin
      if (W.date.endsWith("-01")) { const n = await W.time("roundByBin", () => L.roundByBin(a)); W.say(`bin-by-bin round: ${n} taps`); }
      else if (wd === 0) { await L.today(a); let n = 0; for (let g = 0; g < 40; g++) { const b = a.$$("[data-talldone]").find((x) => !x.disabled && !x.closest(".hidden")); if (!b) break; const t0 = Date.now(); b.click(); await tick(300); n++; (W.times.rackDone = W.times.rackDone || []).push([day, Date.now() - t0]); } W.say(`rack round: ${n} Mark All Done`); }
      else { const r = await W.time("logAllDue", () => L.logAllDue(a)); if (r.n) W.say(`Log All Due ${r.n}: ${r.t}`); }
      await L.today(a); const left = L.chips(a).filter((c) => !c.done); if (left.length) W.finding("BROKEN", "Jobs still due on Today after the round", left.slice(0, 6).map((c) => `${c.bin}:${c.k}`).join(", ") + ` (${left.length})`);
      // weekly counts on 12 bins (Saturday)
      if (wd === 6) for (const name of [...W.model.keys()].filter((n) => !W.model.get(n).gone).sort(() => W.rand() - 0.5).slice(0, 8)) {
        const m = W.model.get(name), n = Math.max(5, Math.round((m.count || 20) * (1.05 + W.rand() * 0.25)));
        const t = await W.time("count", () => L.logEv(a, name, "Count Update", { qty: String(n) })); if (/Count Now/.test(t)) W.setCount(name, n); else W.finding("BROKEN", "Count Update failed", `${name}: ${t}`);
      }
      // sales from Sale Stock bins: 3-5 a week
      if (W.chance(0.6)) {
        const stock = [...W.model.entries()].filter(([n, m]) => m.stock && !m.gone && (m.count || 0) >= 15);
        if (stock.length) {
          const [bin, m] = W.pick(stock), qty = 10, price = W.int(25, 70), fee = W.chance(0.5) ? Math.round(price * 0.06 * 100) / 100 : "", winter = /-(01|02|03|11|12)-/.test(W.date);
          const ship = W.chance(0.8) ? { pack: winter ? "heat" : "", carrier: "USPS", track: `9400${W.int(1e6, 9e6)}`, charged: 12, postage: 9.85 } : null;
          const r = await W.time("sale", () => L.saleWithShip(a, { bin, qty, price: price + (ship ? 12 : 0), buyer: W.pick(buyers), platform: W.pick(plats), fee, ship }));
          if (/Sold/.test(r.t) && !/⚠️/.test(r.t.split("||").pop())) { W.adj(bin, -qty); money.in += price + (ship ? 12 : 0); money.spent += (+fee || 0) + (ship ? 9.85 : 0); const e = a.logs().filter((x) => x.d.event === "Sold").pop(); if (e) sales.push(e.uid); if (ship && e && !(e.d.ship && e.d.ship.charged === 12)) W.finding("DATA", "Shipping Charged / Postage not saved on a sale", JSON.stringify(e.d.ship)); }
          else W.say("sale refused: " + r.t);
        }
      }
      // claims: Mondays a buyer claims 1-2 starters of a line; some are held a week; paid ones are logged as sales and shipped
      if (wd === 1) {
        const ls = L.S(a).lines(a.card(), a.card()._model()).filter((x) => x.ready > 0 && !x.springtail);
        if (ls.length) { const x = W.pick(ls), who = W.pick(buyers), held = W.chance(0.4); const t = await W.time("claim", () => L.addClaim(a, { line: x.line, who, n: Math.min(2, x.ready), price: 30, state: held ? "held" : "", hold: held ? addD(W.date, 5) : "" })); W.say(`claim ${who} ${x.line} (ready ${x.ready}): ${t}`); if (!/Claimed|Held/.test(t)) W.finding("BROKEN", "A claim on a line with Ready starters was refused", `${x.line} ready ${x.ready}: ${t}`); }
      }
      if (wd === 3 || wd === 5) {
        for (const c of L.claims(a).slice(0, 3)) {
          const r = W.rand();
          if (c.state !== "paid" && r < 0.5) { const t = await L.claimAct(a, c.id, "data-clstate"); W.say(`mark paid ${c.name}: ${t}`); }
          else if (c.state === "paid") {
            const before = new Map([...W.model.entries()].map(([k, m]) => [k, m.count]));
            const r2 = await W.time("claimSale", () => L.claimSale(a, c.id, { ship: { pack: "", carrier: "UPS", charged: 10, postage: 8.5 } }));
            W.say(`claim sale ${c.name} ${c.what}: form ${JSON.stringify(r2.form)} → ${r2.t}`);
            if (/Sold/.test(r2.t)) { const bin = r2.form.bin, q = +r2.form.qty || 0; if (lineOfBin(W, bin) === undefined) W.finding("BROKEN", "Claim sale picked an unknown bin", bin); W.adj(bin, -q); money.in += (+r2.form.price || 0); money.spent += 8.5; W.claimShipNote = (W.claimShipNote || 0) + 1; const e = a.logs().filter((x) => x.d.event === "Sold").pop(); if (e) sales.push(e.uid);
              // the claim's line must be the bin's line
              const want = c.what.replace(/\s*#\d+$/, ""); if (!bin.startsWith(want.replace(/\s*\(.*\)$/, ""))) W.finding("DATA", "A claim was sold from another line's bin", `${c.what} → ${bin}`); }
            else W.finding("BROKEN", "A paid claim couldn't be logged as a sale", r2.t);
          }
        }
      }
      // a trade a month (no money), a DOA refund a month, a split a month
      if (W.date.endsWith("-12")) {
        const stock = [...W.model.entries()].filter(([n, m]) => !m.gone && (m.count || 0) >= 30); if (stock.length) { const [bin] = W.pick(stock); const r = await W.time("trade", () => L.saleWithShip(a, { type: "Traded", bin, qty: 10, buyer: W.pick(buyers), platform: "Expo" })); W.say(`trade ${bin}: ${r.t} (prefill ${JSON.stringify(r.pre)})`); if (/Traded/.test(r.t) && !/⚠️/.test(r.t.split("||").pop())) W.adj(bin, -10); if (r.pre.price) W.finding("DATA", "A trade's Total Received was filled in", JSON.stringify(r.pre)); }
      }
      if (W.date.endsWith("-18") && sales.length) { const uid = sales[sales.length - 1]; const e = a.logs().find((x) => x.uid === uid); if (e) { const ref = Math.min(10, +e.d.price || 0); const t = await W.time("doa", () => L.doa(a, uid, { dead: 2, refund: ref, note: "box was cold" })); W.say(`DOA on ${e.d.species}: ${t}`); if (/Saved/.test(t)) money.spent += ref; else W.finding("BROKEN", "DOA report didn't save", t); } }
      if (W.date.endsWith("-25")) {
        const big = [...W.model.entries()].filter(([n, m]) => !m.gone && !m.stock && (m.count || 0) >= 80).sort((p, q) => q[1].count - p[1].count)[0];
        if (big) { const [bin, m] = big, n = Math.floor(m.count / 3); const t = await W.time("split", () => L.logEv(a, bin, "Split", { qty: n })); W.say(`split ${bin} ${n}: ${t}`); const nb = a.bins().find((b) => !W.model.has(b.name)); if (nb) { W.addBin(nb.name, m.line, n); W.adj(bin, -n); W.say(`  new bin ${nb.name} line=${nb.d.line || ""} gen=${nb.d.gen || ""}`); } else if (/Split/.test(t) && !/⚠️/.test(t)) W.finding("BROKEN", "Split made no new bin", t); }
        // split into an existing bin: the Into list must hold only the same line
        const src = [...W.model.keys()].find((n) => /^Dairy Cow #1$/.test(n)); if (src) { await L.open(a, src); a.put("#ev", "Split"); await tick(80); const into = [...a.$("#fsplit").options].map((o) => o.value).filter((v) => !/^\u0001/.test(v)); const bad = into.filter((n) => W.model.has(n) && lineOfBin(W, n) !== lineOfBin(W, src)); W.say(`Dairy Cow #1 split Into offers ${into.length}: ${into.slice(0, 12).join(", ")}`); if (bad.length) W.finding("DATA", "Split offers another line's bin under Into", `${src} → ${bad.join(", ")}`); }
      }
      // purchases: supplies weekly; mistakes on lines
      if (wd === 2 && W.chance(0.5)) { const p = W.int(8, 30); const r = await W.time("buy", () => L.buyForm(a, { what: W.pick(["Leaf Litter", "Cork Bark", "Fish Flakes", "Coco Fiber"]), price: p, cat: "Supplies" })); if (/✅|Logged/.test(r.t)) money.spent += p; else W.say("buy refused: " + r.t); }
      if (day === 40) { for (const [what, bin] of [["Orange Dairy Cow", "Dairy Cow #1"], ["Cubaris", "Dairy Cow #1"], ["Dairy Cow Line B", "Dairy Cow #2"], ["Dairy Cow", "Dairy Cow (Line B) #1"]]) { const r = await L.buyForm(a, { bin, what, qty: 10, price: 20, cat: "Isopods" }); W.say(`buy ${what} into ${bin}: ${r.t}`); if (!/Lines Stay Separate/.test(r.t)) { W.finding("DATA", "A purchase of another species or line into a bin was not refused", `${what} → ${bin}: ${r.t}`); if (/Count Now/.test(r.t)) { W.adj(bin, 10); money.spent += 20; } } } }
      if (day === 41) { const r = await L.buyForm(a, { bin: "Dairy Cow (Line B) #1", what: "Dairy Cow Line B", qty: 10, price: 20, cat: "Isopods" }); W.say(`buy Dairy Cow Line B into its own bin: ${r.t}`); if (/Count Now/.test(r.t)) { W.adj("Dairy Cow (Line B) #1", 10); money.spent += 20; } else W.finding("BROKEN", "A purchase of the bin's own line was refused", r.t); }
      // a sale from the wrong bin, undone at once
      if (day === 50) { const r = await L.saleWithShip(a, { bin: "Zebra #1", qty: 5, price: 30, buyer: "Jordan" }); W.say(`wrong-bin sale: ${r.t}`); const u = await L.undoToast(a); W.say(`undo: ${u} ${a.toast()}`); if (!u) { W.finding("CONFUSING", "No Undo on the toast after a sale", r.t); W.adj("Zebra #1", -5); money.in += 30; } }
      // selling more than a bin holds
      if (day === 60) { const m = W.model.get("Panda King #1"); const r = await L.saleWithShip(a, { bin: "Panda King #1", qty: (m.count || 0) + 50, price: 99, buyer: "Mia R" }); W.say(`oversell: ${r.t}`); if (!/⚠️|More Than|Only/.test(r.t)) { W.finding("DATA", "A sale of more than the bin holds was saved", r.t); W.setCount("Panda King #1", W.appCount("Panda King #1")); money.in += 99; } }
      // Money's totals must equal the keeper's own sums (all time), every 2 weeks
      if (day % 14 === 0) {
        const C = a.card(), M = a.w.ARC.MONEY, mo = C._model().money, T = M.totals(mo.sales, mo.spends, { k: "all", a: "" });
        const starter = mo.spends.filter((e) => e.starter).reduce((p, e) => p + e.price, 0);
        const exIn = Math.round(money.in * 100) / 100, exSp = Math.round((money.spent + starter) * 100) / 100;
        W.say(`money: app in ${T.in} spent ${T.spent} net ${T.net} (fees ${T.fees}, postage ${T.postage}, refunds ${T.nRefunds}); keeper in ${exIn} spent ${exSp}`);
        if (Math.abs(T.in - exIn) > 0.01 || Math.abs(T.spent - exSp) > 0.01) W.finding("DATA", "Money's all-time totals differ from the keeper's own sums", `app in ${T.in} spent ${T.spent}; keeper in ${exIn} spent ${exSp}`);
        await W.renderMs("Dairy Cow #1");
      }
    });
    W.checkDay();
    if (day % 30 === 0) W.save();
  }
  return W.save();
}
if (require.main === module) run(+process.argv[2] || 365).then((o) => { console.log(JSON.stringify({ findings: o.findings, stepFails: o.stepFails, timings: o.timings, summary: o.summary }, null, 1)); process.exit(0); }).catch((e) => { console.error(e); process.exit(1); });
module.exports = { run };
