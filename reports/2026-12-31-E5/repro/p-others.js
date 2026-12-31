// Personas 4-7: a springtail culturist (Free), a free user at 5 colonies, someone away a month (Away Mode), and an
// importer with lineage who uses Undo Last Import. Run: node p-others.js <springtail|free5|away|importer> [days]
const { World, L, addD } = require("./world.js");
const { tick, vis } = L;
const fs = require("fs"), path = require("path");
const REPO = require("./simboot.js").REPO;
const todayChips = async (a) => { await L.today(a); return L.chips(a); };
async function daily(W, a, p = 0.65) { if (W.chance(p)) { const r = await W.time("logAllDue", () => L.logAllDue(a)); if (r.n) W.say(`Log All Due ${r.n}: ${r.t}`); } else { const n = await W.time("roundByBin", () => L.roundByBin(a)); if (n) W.say(`round: ${n}`); } const left = (await todayChips(a)).filter((c) => !c.done); if (left.length) W.finding("BROKEN", "Jobs still due on Today after the round", left.slice(0, 5).map((c) => `${c.bin}:${c.k}`).join(", ")); }
// ---------------- springtail culturist (Free) ----------------
async function springtail(days = 150) {
  const W = new World("springtail", { pro: false, seed: 44 });
  let a = await W.openDay(0, "12:00");
  const CULT = ["Temperate White Springtails", "Tropical Pink Springtails", "Orange Springtails", "Silver Springtails", "Giant White Springtails", "Tropical White Springtails", "Pink Springtails", "Yellow Springtails"];
  for (const n of CULT) { const cnt = W.pick(["lots", "~500", "1.5k", "thousands", ""]); let t = await L.addColony(a, { name: n, kind: "springtail", count: cnt }); W.say(`add ${n} (count "${cnt}"): ${t}`); if (/Rough Count Must Be/.test(t)) { W.confuse(`A springtail culture's Rough Count can't be words ("${cnt}"): Add refuses it`); t = await L.addColony(a, { name: n, kind: "springtail", count: "" }); W.say(`  again with no count: ${t}`); } if (!/Added/.test(t)) W.finding("BROKEN", "A springtail culture was refused on Free", `${n}: ${t}`); const b = a.bins().find((x) => x.name === n); W.addBin(n, "st-" + n, b ? a.w.IsopodLogic.binCount(b.d).n : null); }
  for (const n of ["Dairy Cow", "Zebra", "Powder Blue", "Magic Potion", "Rubber Ducky"]) { const t = await L.addColony(a, { name: n, count: 20 }); W.say(`add ${n}: ${t}`); if (/Added/.test(t)) W.addBin(n, n, 20); else W.finding("BROKEN", "An isopod colony under the free 5 was refused (springtails counted?)", `${n}: ${t}`); }
  let t = await L.addColony(a, { name: "Panda King", count: 10, keep: true }); W.say(`6th isopod: ${t} | ${a.sheet().slice(0, 200)}`); if (/Added/.test(t)) W.finding("BROKEN", "A 6th isopod colony was added on Free", t); await L.closeAll(a);
  W.screen("Colonies after setup"); await L.today(a); W.screen("Today day 0");
  W.checkDay();
  for (let day = 1; day <= days; day++) {
    if (!W.chance(0.75) && ![7, 14, 21, 30, 45, 60, 61, 90, 120].includes(day)) continue;
    a = await W.openDay(day, "19:00");
    await W.act("day", async () => {
      // springtails: what Today asks of them (no protein or calcium)
      const cs = await todayChips(a); const bad = cs.filter((c) => CULT.includes(c.bin) && /protein|calcium/i.test(c.k)); if (bad.length) W.finding("BROKEN", "Today asks protein or calcium of a springtail culture", bad.map((c) => `${c.bin}:${c.k}`).join(", "));
      await daily(W, a);
      if (day === 7) { // split a culture in half into a new culture; never into an isopod bin
        await L.open(a, "Temperate White Springtails"); a.put("#ev", "Split"); await tick(80); const into = [...a.$("#fsplit").options].map((o) => o.value).filter((v) => !/^\u0001/.test(v)); W.say("springtail Split Into: " + into.join(", ")); if (into.some((n) => !CULT.includes(n))) W.finding("DATA", "A springtail culture's Split offers an isopod bin", into.join(", "));
        const t = await L.logEv(a, "Temperate White Springtails", "Split", { qty: 200, newName: "Temperate White Springtails B" }); W.say("split culture: " + t); const nb = a.bins().find((b) => b.name === "Temperate White Springtails B"); if (nb) { W.addBin(nb.name, "st-" + CULT[0], W.appCount(nb.name)); W.say(`  new culture kind=${nb.d.kind} count=${nb.d.count}`); if (nb.d.kind !== "springtail") W.finding("DATA", "A split of a springtail culture made an isopod bin", JSON.stringify(nb.d).slice(0, 200)); W.setCount("Temperate White Springtails", W.appCount("Temperate White Springtails")); } }
      if (day === 14) { const r = await L.saleForm(a, { bin: "Tropical Pink Springtails", qty: 1, price: 12, buyer: "Lee", what: "Springtail Culture" }); W.say("sell a culture: " + JSON.stringify(r)); W.setCount("Tropical Pink Springtails", W.appCount("Tropical Pink Springtails")); const mo = a.card()._model().money; const s = mo.sales.filter((e) => e.entity === "Tropical Pink Springtails").pop(); W.say("Money category: " + (s && s.cat)); if (s && s.cat !== "Springtails") W.finding("CONFUSING", "A springtail culture's sale is filed under another category in Money", s.cat); }
      if (day === 21) { // seeding springtails into an isopod bin: a common practice
        for (const cat of ["Other", "Isopods"]) { const r = await L.buyForm(a, { bin: "Dairy Cow", what: "Temperate White Springtails", qty: 1, price: 10, cat }); W.say(`buy springtails into Dairy Cow (${cat}): ${r.t}`); if (cat === "Isopods" && /Count Now/.test(r.t)) W.finding("DATA", "A springtail purchase was counted into an isopod colony", r.t); if (/Count Now/.test(r.t)) W.setCount("Dairy Cow", W.appCount("Dairy Cow")); } }
      if (day === 30) { for (const c of CULT.slice(0, 4)) { const v = W.pick(["lots", "loads", "2k", "~800", "thousands", "boom"]); const t = await L.logEv(a, c, "Count Update", { qty: v }); W.say(`count ${c} "${v}": ${t}`); if (/Must Be A Number/.test(t)) W.confuse(`A springtail culture's Count Update can't be words ("${v}")`); W.setCount(c, W.appCount(c)); } await a.tab("colonies"); W.screen("Colonies with text counts"); }
      if (day === 45) { // Room Over Time and the Free sheet's wording about springtails
        await L.closeAll(a); await a.tab("more"); const pro = L.find(a, "button", /Pro/); W.say("More Pro row: " + (pro ? pro.textContent.trim().slice(0, 120) : "none")); }
      if (day === 60) { const t = await L.editBin(a, "Yellow Springtails", {}).catch((e) => e.message); const hasKind = await (async () => { await L.open(a, "Yellow Springtails"); a.$("#editbtn").click(); await tick(100); const k = a.$("#ed_kind") || [...a.$$("select")].find((s) => [...s.options].some((o) => /Springtail/.test(o.textContent))); const ids = [...a.$$("input,select")].map((x) => x.id).filter(Boolean); await L.closeAll(a); return { k: !!k, ids }; })(); W.say("Edit Bin on a culture: " + JSON.stringify(hasKind)); }
      if (day === 61) { // the Free count: springtails really don't count, and Archive frees a slot
        const P = a.w.IsoApp.PRO; W.say(`PRO active=${P.active} limit=${P.limit} activeCount=${P.activeCount ? P.activeCount() : "?"}`); }
      if (day === 90) { for (const c of CULT.slice(4)) { const t = await L.logEv(a, c, "Litter / Substrate Top-Up", { note: "fresh charcoal" }); W.say(`top up ${c}: ${t}`); } }
    });
    W.checkDay();
    if (day % 30 === 0) await W.renderMs(CULT[0]);
  }
  return W.save();
}
// ---------------- free user at the limit ----------------
async function free5(days = 120) {
  const W = new World("free5", { pro: false, seed: 55 });
  let a = await W.openDay(0, "18:00");
  for (const [n, c] of [["Dairy Cow", 30], ["Powder Orange", 30], ["Zebra", 15], ["Rubber Ducky", 12], ["Magic Potion", 20]]) { const t = await L.addColony(a, { name: n, count: c }); W.say(`add ${n}: ${t}`); W.addBin(n, n, c); }
  for (const n of ["Temperate White Springtails"]) { await L.addColony(a, { name: n, kind: "springtail" }); W.addBin(n, "st", null); }
  W.checkDay();
  const live = () => a.bins().filter((b) => !b.d.archived && b.d.kind !== "springtail").length;
  for (let day = 1; day <= days; day++) {
    a = await W.openDay(day, "19:30");
    await W.act("day", async () => {
      await daily(W, a, 0.8);
      if (day === 3) { // every other way to a 6th colony
        const n0 = live();
        let r = await L.buyForm(a, { bin: "\u0001new", what: "Panda King", qty: 10, price: 60 }); W.say("Purchase → New Bin at 5: " + r.t + " | " + a.sheet().slice(0, 120)); if (live() > n0) W.finding("BROKEN", "Purchase → New Bin made a 6th colony on Free", r.t);
        await L.closeAll(a); let t = await L.logEv(a, "Dairy Cow", "Split", { qty: 10, newName: "Dairy Cow B" }); W.say("Split → New Bin at 5: " + t + " | " + a.sheet().slice(0, 120)); if (live() > n0) { W.finding("CONFUSING", "Split → New Bin made a 6th colony on Free", t); W.addBin("Dairy Cow B", "Dairy Cow", 10); W.adj("Dairy Cow", -10); }
        await L.closeAll(a);
        await a.tab("colonies"); a.$('[data-isotool="tools"]').click(); await tick(100); a.$('[data-isotool="bulk"]').click(); await tick(100); a.put("#bk_sp", "Zebra"); a.put("#bk_n", "2"); a.put("#bk_c", "10"); W.say("bulk free note: " + (a.$("#bk_free") ? a.$("#bk_free").textContent : "none")); await a.click("#bk_go", 500); W.say("bulk at 5: " + a.toast()); await L.closeAll(a); if (live() > n0 + (W.model.has("Dairy Cow B") ? 1 : 0)) W.finding("BROKEN", "Add Several Bins went past 5 on Free", a.toast());
        // the importer: picks, the rest archived
        const csv = "Name,Count\nPanda King,10\nSpanish Orange,10\n"; await a.w.IsoApp.importBytes("more.csv", new TextEncoder().encode(csv)); await tick(150); W.say("import at 5: " + a.sheet().slice(0, 300)); const go = a.w.document.getElementById("imgo"); if (go) { go.click(); await tick(800); } W.say("import result: " + a.toast()); await L.closeAll(a); for (const b of a.bins()) if (!W.model.has(b.name)) { W.addBin(b.name, b.name, a.w.IsopodLogic.binCount(b.d).n); W.model.get(b.name).archived = !!b.d.archived; } if (live() > 5 + (W.model.has("Dairy Cow B") ? 1 : 0)) W.finding("BROKEN", "Import went past 5 active colonies on Free", a.toast());
      }
      if (day === 5) { // the shipping money boxes: the store listing says Free has everything but claims and holds
        await L.money(a); L.find(a, "button", /^\s*Sale Or Trade\s*$/).click(); await tick(100); a.put("#sfor", "Zebra"); await tick(60); const d = a.$("#sship"); d.open = true; await tick(30); const pro = a.$("#sh_pro"); W.say("Free Sale form shipping: " + (pro ? pro.textContent.trim() : a.$("#sh_in") ? "boxes" : "none")); if (pro) W.finding("CONFUSING", "Shipping Charged and Postage Paid are Pro, but the store listing says Free has every feature except claims and holds", pro.textContent.trim()); await L.closeAll(a); }
      if (day === 10) { // archive from the Pro sheet, then add the 6th
        let t = await L.addColony(a, { name: "Panda King", count: 10, keep: true }); const arch = a.D$$("button").filter((b) => /^\s*Archive\s*$/.test(b.textContent) && !b.closest(".hidden")); W.say(`at the limit: ${t}; ${arch.length} Archive buttons`);
        if (arch.length) { arch[arch.length - 1].click(); await tick(800); const again = a.D$$("button").filter((b) => /Tap Again|Archive/.test(b.textContent) && !b.closest(".hidden")); W.say("after 1st tap: " + again.map((b) => b.textContent.trim()).join(" | ")); const b2 = a.D$$("button").find((b) => /Tap Again/i.test(b.textContent)); if (b2) { b2.click(); await tick(300); } W.say("archive: " + a.toast() + " | sheet " + a.sheet().slice(0, 100)); }
        await L.closeAll(a); for (const b of a.bins()) { const m = W.model.get(b.name); if (m && b.d.archived) m.archived = true; }
        t = await L.addColony(a, { name: "Panda King", count: 10 }); W.say("6th after archiving: " + t); if (/Added/.test(t)) W.addBin("Panda King", "Panda King", 10); else W.finding("CONFUSING", "After archiving one from the Pro sheet, the 6th still can't be added", t);
      }
      if (day === 20) { // unarchive while at 5
        await L.closeAll(a); await a.tab("colonies"); W.say("archived on Colonies: " + (vis(a).match(/Archived[^·]{0,80}/) || [""])[0]); const arch = a.bins().find((b) => b.d.archived); if (arch) { await L.open(a, arch.name).catch(() => {}); const u = a.$("#archbtn") || L.find(a, "button", /Unarchive|Bring Back/); W.say(`open archived ${arch.name}: ${u ? u.textContent.trim() : "no button"}`); if (u) { u.click(); await tick(150); if (/Tap Again/.test((a.$("#archbtn") || {}).textContent || "")) { a.$("#archbtn").click(); await tick(300); } W.say("unarchive at 5: " + a.toast() + " | " + a.sheet().slice(0, 120)); } if (live() > 5 + (W.model.has("Dairy Cow B") ? 1 : 0)) W.finding("BROKEN", "Unarchive went past 5 on Free", a.toast()); await L.closeAll(a); }
      }
      if (day % 14 === 0) for (const [n, m] of W.model) { if (m.archived || m.count == null || /Spring/.test(n)) continue; const b = a.bins().find((x) => x.name === n); if (!b || b.d.archived) continue; const v = m.count + W.int(1, 6); const t = await L.logEv(a, n, "Count Update", { qty: v }); if (/Count Now/.test(t)) W.setCount(n, v); }
    });
    for (const b of a.bins()) { const m = W.model.get(b.name); if (m) m.archived = !!b.d.archived; }
    W.checkDay();
  }
  return W.save();
}
// ---------------- away a month (Away Mode), then a month away without it ----------------
async function away(days = 150) {
  const W = new World("away", { pro: true, seed: 66 });
  let a = await W.openDay(0, "19:00");
  for (const [n, c] of [["Dairy Cow", 40], ["Powder Orange", 40], ["Zebra", 20], ["Rubber Ducky", 15], ["Magic Potion", 25], ["Panda King", 12], ["Spanish Orange", 30], ["Temperate White Springtails", ""]]) { await L.addColony(a, { name: n, count: c, kind: /Spring/.test(n) ? "springtail" : "" }); W.addBin(n, n, c === "" ? null : c); }
  await L.today(a); const on = a.$('[remask="on"]') || a.$('[data-remask="on"]'); if (on) { on.click(); await tick(400); W.say("reminders: " + a.toast()); }
  const pend = () => [...a.pending.values()].map((x) => ({ id: x.id, at: x.schedule && x.schedule.at ? new Date(x.schedule.at).toISOString().slice(0, 16) : "", title: x.title, body: String(x.body || "").slice(0, 100) })).sort((p, q) => p.at.localeCompare(q.at));
  W.say("pending after turning on: " + JSON.stringify(pend().slice(0, 4)));
  W.checkDay();
  const trip1 = [20, 50], trip2 = [80, 110];
  for (let day = 1; day <= days; day++) {
    const inTrip = (day > trip1[0] && day < trip1[1]) || (day > trip2[0] && day < trip2[1]);
    if (inTrip && day !== 35) continue; // away, phone not opened (one look on day 35)
    a = await W.openDay(day, day === trip1[1] || day === trip2[1] ? "16:00" : "20:00");
    await W.act("day", async () => {
      if (day === trip1[0]) { await L.closeAll(a); await a.tab("more"); const row = a.$('[data-app="away"]'); W.say("More Away row: " + (row ? row.textContent.trim() : "none")); row.click(); await tick(150); a.put("#aw_from", addD(W.date, 1)); a.put("#aw_to", addD(W.start, trip1[1])); a.w.document.getElementById("aw_save").click(); await tick(300); W.say("away on: " + a.toast()); await tick(200);
        const p = pend(); W.say(`pending reminders now (${p.length}): ${JSON.stringify(p.slice(0, 6))}`); const during = p.filter((x) => x.at && x.at.slice(0, 10) > W.date && x.at.slice(0, 10) < addD(W.start, trip1[1])); if (during.length) W.finding("BROKEN", "Reminders are still set for days inside Away Mode", JSON.stringify(during.slice(0, 3)));
        await L.today(a); W.screen("Today with Away Mode on, the day before leaving"); await daily(W, a, 1); return; }
      if (day === 35) { await L.today(a); W.screen("Today mid-trip (Away Mode)"); const late = /Overdue/.test(vis(a)); if (late) W.finding("CONFUSING", "Today shows Overdue during Away Mode", vis(a).slice(0, 200)); return; }
      if (day === trip1[1]) { await L.today(a); const tx = vis(a); W.screen("Today, first day back (Away Mode)"); if (/Overdue/.test(tx)) W.finding("CONFUSING", "Today says Overdue on the first day back from Away Mode", (tx.match(/.{60}Overdue.{60}/) || [""])[0]); if (!/Welcome Back|Back/i.test(tx)) W.confuse("No welcome back on the first day home"); await a.tab("more"); W.say("More Away row after the trip: " + (a.$('[data-app="away"]') || { textContent: "none" }).textContent.trim()); const p = pend(); W.say(`pending after the trip (${p.length}): ${JSON.stringify(p.slice(0, 3))}`); }
      if (day === trip2[1]) { await L.today(a); const tx = vis(a); W.screen("Today after 29 days away without Away Mode"); const g = a.$('[data-app="gapaway"]'); if (!g) W.finding("CONFUSING", "No Mark The Gap As Away after a month away", tx.slice(0, 200)); else { g.click(); await tick(300); W.say("gap marked: " + a.toast()); await L.today(a); W.screen("Today after Mark The Gap As Away"); } }
      await daily(W, a);
      if (day === trip2[1]) { const b = a.bins().find((x) => x.name === "Dairy Cow"); W.say("Dairy Cow after the round: " + JSON.stringify({ last_care: b.d.last_care, protein: b.d.protein })); }
      // the Weekly Tending strip and history around the trips
      if (day === trip2[1] + 7) { await L.open(a, "Dairy Cow"); const tx = vis(a); W.say("Dairy Cow weekly strip: " + ((tx.match(/Weekly Tending.{0,300}/) || [""])[0])); }
      if (day % 15 === 0) { const t = await L.logEv(a, "Dairy Cow", "Count Update", { qty: (W.model.get("Dairy Cow").count || 40) + 5 }); if (/Count Now/.test(t)) W.setCount("Dairy Cow", W.appCount("Dairy Cow")); }
    });
    W.checkDay();
  }
  return W.save();
}
// ---------------- importer: a collector's sheet with lineage, then Undo Last Import ----------------
async function importer(days = 90) {
  const W = new World("importer", { pro: true, seed: 77 });
  let a = await W.openDay(0, "20:00");
  // a few colonies of their own first (not imported)
  await L.addColony(a, { name: "Dairy Cow", count: 40 }); W.addBin("Dairy Cow", "own-dc", 40);
  await L.addColony(a, { name: "Zebra", count: 20 }); W.addBin("Zebra", "own-zebra", 20);
  const csv = fs.readFileSync(path.join(REPO, "test/fixtures/import/l-collector-collection.csv"), "utf8");
  const t0 = Date.now(); await a.w.IsoApp.importBytes("collection.csv", new TextEncoder().encode(csv)); await tick(150);
  W.say("import preview: " + a.sheet().slice(0, 700));
  const cols = [...a.w.document.querySelectorAll("[data-imcol]")].map((s) => `${s.dataset.imcol}:${s.value}`); W.say("columns: " + cols.join(", "));
  const cu = a.w.document.getElementById("imcaught"); W.say("I'm Caught Up: " + (cu ? cu.checked : "none"));
  a.w.document.getElementById("imgo").click(); await tick(1500); (W.times.import = []).push([0, Date.now() - t0]);
  W.say("import: " + a.toast());
  const imported = a.bins().filter((b) => !W.model.has(b.name)); for (const b of imported) W.addBin(b.name, `imp-${b.d.line || b.name}`, a.w.IsopodLogic.binCount(b.d).n, { imp: true });
  W.say(`imported ${imported.length}; sample: ${imported.slice(0, 3).map((b) => `${b.name} [line ${b.d.line || ""}, from ${b.d.lineFrom || b.d.from || ""}, gen ${b.d.gen || ""}, parent ${b.d.parent || ""}, rack ${b.d.rack || ""}, guide ${b.d.guide || ""}]`).join("; ")}`);
  const noLine = imported.filter((b) => !b.d.line).length, noGuide = imported.filter((b) => !b.d.guide).length; W.say(`no Line: ${noLine}, no guide: ${noGuide}`);
  await L.today(a); W.say("Today after import: " + (a.$("#tendall") ? a.$("#tendall").textContent : "") + " · " + vis(a).slice(0, 300));
  W.checkDay();
  const splitKids = [];
  for (let day = 1; day <= days; day++) {
    a = await W.openDay(day, "20:00");
    await W.act("day", async () => {
      await daily(W, a, 0.9);
      if (day === 3) { const src = [...W.model.entries()].find(([n, m]) => m.imp && (m.count || 0) >= 30); if (src) { const [n, m] = src; const t = await L.logEv(a, n, "Split", { qty: 10 }); W.say(`split imported ${n}: ${t}`); const nb = a.bins().find((b) => !W.model.has(b.name)); if (nb) { W.addBin(nb.name, m.line, 10); W.adj(n, -10); splitKids.push(nb.name); W.say(`  ${nb.name} line=${nb.d.line || ""} gen=${nb.d.gen || ""} from=${nb.d.lineFrom || ""} parent=${nb.d.parent || ""}`); } } }
      if (day === 4) { const t = await L.logEv(a, "Dairy Cow", "Split", { qty: 5 }); W.say("own split: " + t); if (/Split 5/.test(t)) { W.adj("Dairy Cow", -5); const nb = a.bins().find((b) => !W.model.has(b.name)); if (nb) W.addBin(nb.name, "own-dc", 5); } }
      if (day === 6) { const src = [...W.model.entries()].find(([n, m]) => m.imp && (m.count || 0) >= 20); if (src) { const r = await L.saleForm(a, { bin: src[0], qty: 10, price: 45, buyer: "Rae" }); W.say(`sale from imported ${src[0]}: ${r.t}`); if (/Sold/.test(r.t)) { W.adj(src[0], -10); W.soldFromImport = (W.soldFromImport || 0) + 45; } } }
      if (day === 10) { // the wrong file: Undo Last Import
        await L.closeAll(a); await a.tab("more"); const row = a.$('[data-app="undoimport"]'); W.say("Undo row: " + (row ? row.textContent.trim() : "none"));
        if (row) { row.click(); await tick(120); W.say("undo sheet: " + a.sheet()); const before = a.card()._model().money.sales.length, bins0 = a.bins().length;
          a.w.document.getElementById("unimgo").click(); await tick(500); W.say("undo: " + a.toast());
          const after = a.card()._model().money.sales.length; W.say(`bins ${bins0} → ${a.bins().length}; sales in Money ${before} → ${after}`);
          if (after < before) W.finding("CONFUSING", "Undo Last Import deletes the sales logged on the imported colonies, and its sheet doesn't say so", `Money sales ${before} → ${after} ($${W.soldFromImport || 0} gone); sheet: ${a.sheet() || "(closed)"}`);
          for (const [n, m] of W.model) if (m.imp && !a.bins().some((b) => b.name === n)) m.gone = true;
          for (const k of splitKids) { const b = a.bins().find((x) => x.name === k); W.say(`split-born ${k} after undo: ${b ? `still here, count ${b.d.count}` : "gone"}`); }
          const orphan = a.logs().filter((x) => x.d.type === "event" && x.d.species && !a.bins().some((b) => b.name === x.d.species)); W.say(`log entries left on no bin: ${orphan.length} ${orphan.slice(0, 3).map((x) => x.summary).join(" | ")}`); } }
      if (day === 11) { const csv2 = fs.readFileSync(path.join(REPO, "test/fixtures/import/l-collector-collection-v2.csv"), "utf8"); await a.w.IsoApp.importBytes("v2.csv", new TextEncoder().encode(csv2)); await tick(150); a.w.document.getElementById("imgo").click(); await tick(1500); W.say("re-import v2: " + a.toast()); for (const b of a.bins()) if (!W.model.has(b.name) || W.model.get(b.name).gone) W.addBin(b.name, `imp2-${b.d.line || b.name}`, a.w.IsopodLogic.binCount(b.d).n, { imp: true }); }
      if (day === 12) { // Export Bins CSV → a fresh phone → the same
        const csvOut = a.card()._exportData ? null : null; await L.closeAll(a); await a.tab("more"); const ex = L.find(a, "button", /Export/); if (ex) { ex.click(); await tick(150); W.say("export sheet: " + (vis(a, a.$("#ov") || a.sr()).slice(0, 300))); } await L.closeAll(a); }
      if (day % 7 === 0) for (const [n, m] of [...W.model.entries()].filter(([, m]) => !m.gone && m.count != null).slice(0, 10)) { const v = m.count + W.int(0, 8); const t = await L.logEv(a, n, "Count Update", { qty: v }); if (/Count Now/.test(t)) W.setCount(n, v); }
      if (day % 15 === 0) await W.renderMs(a.bins()[5] && a.bins()[5].name);
    });
    W.checkDay();
  }
  return W.save();
}
const P = { springtail, free5, away, importer };
if (require.main === module) { const w = process.argv[2]; P[w](+process.argv[3] || undefined).then((o) => { console.log(JSON.stringify({ findings: o.findings, stepFails: o.stepFails, confused: o.confused, summary: o.summary }, null, 1)); process.exit(0); }).catch((e) => { console.error(e); process.exit(1); }); }
module.exports = P;
