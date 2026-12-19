// Builds the test room THROUGH THE UI over 16 days (clock moved a day at a time), the way a new user would:
// 4 tanks (Planted 29 with plants + a regular dose, Shrimp Rack 10, QT 10 quarantine, Betta Bowl later archived),
// Added/feeds/doses/water changes/tests/losses/a birth/a trim/a sale/a General purchase/a move/notes/plant add+remove.
// buildRoom(h) logs every step with its toasts. Run alone: REPO=... node room.js  (writes OUT/out/room-files.json)
const L = require("./lib.js");
const { act, set, click, clickSel, openTank, pickEv, tick } = L;

async function closeAll(h) { for (let i = 0; i < 4 && h.$("ov"); i++) { click(h, "close"); await tick(); } }
async function inTank(h, name) { await closeAll(h); openTank(h, name); await tick(); }
async function logEv(h, tank, ev, fill, label) {
  return act(h, label, async () => {
    await inTank(h, tank); pickEv(h, ev); await tick();
    await fill();
    click(h, "logbtn"); await tick(250);
  }, { wait: 250 });
}
async function added(h, tank, what, count, price, note) {
  return logEv(h, tank, "added", async () => {
    if (h.$("f_what_sel")) { set(h, "f_what_sel", "__other__", "change"); await tick(); }
    set(h, "f_what", what); set(h, "f_count", String(count)); if (price != null) set(h, "f_price", String(price)); if (note) set(h, "fnote", note);
  }, `${tank}: Added ${what} ×${count}${price != null ? " $" + price : ""}`);
}
async function pickWhat(h, name) { const sel = h.$("f_what_sel"); if (sel) { const o = [...sel.options].find((x) => x.value === name); set(h, "f_what_sel", o ? o.value : "__other__", "change"); await tick(); if (!o) set(h, "f_what", name); } else set(h, "f_what", name); }
async function quick(h, tank, sel, label) { return act(h, label, async () => { await inTank(h, tank); clickSel(h, sel); await tick(250); }, { wait: 250 }); }
async function testN(h, tank, vals, label) {
  return logEv(h, tank, "test", async () => { for (const [k, v] of Object.entries(vals)) set(h, "f_p_" + k, String(v)); }, label);
}
async function newTank(h, name, { group, quarantine, plants = [], dose, wc7 = true } = {}) {
  return act(h, `Add tank ${name}`, async () => {
    await closeAll(h);
    click(h, h.$("firsttank") ? "firsttank" : "addtankbtn"); await tick();
    set(h, "ed_name", name);
    if (group) set(h, "ed_group", group, "change");
    if (wc7 && h.$("wcq7")) { click(h, "wcq7"); await tick(); } else if (wc7) set(h, "ed_wcDays", "7");
    if (quarantine) { const q = h.$("ed_quarantine"); q.checked = true; q.dispatchEvent(new h.w.Event("change", { bubbles: true })); await tick(); }
    for (const p of plants) {
      click(h, "pl_add"); await tick();
      set(h, "pl_name", p.name);
      for (const c of p.cells || []) { clickSel(h, `[data-plcell="${c}"]`); await tick(20); }
      for (const tg of p.tags || []) { const b = h.R().querySelector(`[data-pltag="${tg}"]`); if (b) { b.click(); await tick(20); } else console.log("    (no tag button", tg, ")"); }
      click(h, "pl_done"); await tick();
    }
    if (dose) {
      clickSel(h, '[data-addrow="dose"]'); await tick();
      const row = [...h.R().querySelectorAll('#rows_dose .erow')].pop();
      const setIn = (sel, v, ev = "input") => { const el = row.querySelector(sel); el.value = v; el.dispatchEvent(new h.w.Event(ev, { bubbles: true })); el.dispatchEvent(new h.w.Event("change", { bubbles: true })); };
      setIn(".r-name", dose.what); setIn(".r-amt", String(dose.amount)); setIn(".r-unit", dose.unit, "change"); setIn(".r-every", String(dose.every));
    }
    click(h, "edsave"); await tick(300);
  }, { wait: 300 });
}

async function buildRoom(h) {
  console.log("\n=== Building the room through the UI (day 0 = " + h.today() + ") ===");
  await h.setDay(0);
  await newTank(h, "Planted 29", { group: "Fish", plants: [
    { name: "Java Fern", cells: ["bl"], tags: ["wood"] }, { name: "Rotala 'Blood Red'", cells: ["bl", "bc", "br"] }, { name: "Monte Carlo", cells: ["fl", "fc"] }],
    dose: { what: "Easy Green", amount: 2, unit: "pumps", every: 2 } });
  await newTank(h, "Shrimp Rack 10", { group: "Shrimp" });
  await newTank(h, "QT 10", { group: "Fish", quarantine: true });
  await newTank(h, "Betta Bowl", { group: "Fish" });
  await added(h, "Planted 29", "Neon Tetra", 12, 30);
  await added(h, "Planted 29", "Otocinclus", 6, 18, "From Petco, look thin");
  await added(h, "Shrimp Rack 10", "Cherry Shrimp", 20, 40);
  await added(h, "QT 10", "Kuhli Loach", 5, 25, "Club auction, Señor Díaz's tank");
  await added(h, "Betta Bowl", "Betta", 1, 15);

  await h.setDay(1); console.log("-- day 1 " + h.today());
  await quick(h, "Planted 29", '[data-feed="1"]', "Planted 29: 🍽️ Fed");
  await quick(h, "Planted 29", '[data-dose="0"]', "Planted 29: 🧪 Easy Green");
  await testN(h, "Planted 29", { no3: 10, nh3: 0, ph: 7.0 }, "Planted 29: Test NO3 10, NH3 0, pH 7");
  await quick(h, "Shrimp Rack 10", '[data-feed="1"]', "Shrimp Rack 10: 🍽️ Fed");

  await h.setDay(2); console.log("-- day 2 " + h.today());
  await logEv(h, "Planted 29", "note", async () => set(h, "fnote", "Water a bit cloudy after the rescape"), "Planted 29: Note 'Water a bit cloudy…'");
  await quick(h, "Planted 29", '[data-wc="30"]', "Planted 29: 💧 30% WC");

  await h.setDay(3); console.log("-- day 3 " + h.today());
  await logEv(h, "Shrimp Rack 10", "birth", async () => { await pickWhat(h, "Cherry Shrimp"); set(h, "f_count", "8"); }, "Shrimp Rack 10: Birth Cherry Shrimp ×8");
  await quick(h, "QT 10", '[data-feed="1"]', "QT 10: 🍽️ Fed");
  await quick(h, "Planted 29", '[data-dose="0"]', "Planted 29: 🧪 Easy Green");

  await h.setDay(4); console.log("-- day 4 " + h.today());
  await logEv(h, "Planted 29", "loss", async () => { await pickWhat(h, "Otocinclus"); set(h, "f_count", "1"); set(h, "fnote", "Found behind the filter"); }, "Planted 29: Loss Otocinclus ×1");

  await h.setDay(5); console.log("-- day 5 " + h.today());
  await act(h, "Planted 29: ✂️ Trim Rotala, note '20 stems, 10 sold'", async () => {
    await inTank(h, "Planted 29"); clickSel(h, '[data-trimform="1"]'); await tick();
    const b = [...h.R().querySelectorAll("[data-trimpl]")].find((x) => /Rotala/.test(x.textContent)); b.click(); await tick();
    set(h, "fnote", "20 stems, 10 sold"); click(h, "logbtn"); await tick(250);
  }, { wait: 250 });
  await testN(h, "Planted 29", { no3: 20 }, "Planted 29: Test NO3 20");
  await quick(h, "Planted 29", '[data-dose="0"]', "Planted 29: 🧪 Easy Green");

  await h.setDay(6); console.log("-- day 6 " + h.today());
  await act(h, "💵 Sale: 10 Cherry Shrimp from Shrimp Rack 10, $25, buyer Club", async () => {
    await closeAll(h); click(h, "saleopen"); await tick();
    const o = [...h.$("sfor").options].find((x) => /Shrimp Rack/.test(x.textContent)); set(h, "sfor", o.value, "change"); await tick();
    if (h.$("swhat_sel")) { set(h, "swhat_sel", "Cherry Shrimp", "change"); await tick(); } else set(h, "swhat", "Cherry Shrimp");
    set(h, "sqty", "10"); set(h, "sprice", "25"); set(h, "sbuyer", "Club"); click(h, "ssave"); await tick(300);
  }, { wait: 300 });
  await act(h, "🧾 Purchase: Fluval 207 Filter $89.99, General", async () => {
    await closeAll(h); click(h, "buyopen"); await tick();
    const cat = h.$("bcat"); const o = [...cat.options].find((x) => /Equip/.test(x.textContent)); if (o) { set(h, "bcat", o.value, "change"); await tick(); }
    set(h, "bwhat", "Fluval 207 Filter"); set(h, "bprice", "89.99"); set(h, "bnote", "Spare for the QT"); click(h, "bsave"); await tick(300);
  }, { wait: 300 });

  await h.setDay(7); console.log("-- day 7 " + h.today());
  await quick(h, "Planted 29", '[data-wc="50"]', "Planted 29: 💧 50% WC");
  await quick(h, "Planted 29", '[data-dose="0"]', "Planted 29: 🧪 Easy Green");
  await quick(h, "Shrimp Rack 10", '[data-wc="20"]', "Shrimp Rack 10: 💧 20% WC");

  await h.setDay(8); console.log("-- day 8 " + h.today());
  await logEv(h, "Betta Bowl", "loss", async () => { await pickWhat(h, "Betta"); set(h, "f_count", "1"); set(h, "fnote", "Old age, he was 3"); }, "Betta Bowl: Loss Betta ×1");
  await act(h, "Betta Bowl: 🗄️ Archive (two taps)", async () => { await inTank(h, "Betta Bowl"); click(h, "archbtn"); await tick(600); click(h, "archbtn"); await tick(300); }, { wait: 300 });

  await h.setDay(9); console.log("-- day 9 " + h.today());
  await logEv(h, "QT 10", "note", async () => set(h, "fnote", "White spots on one loach, watching it"), "QT 10: Note 'White spots…'");
  await quick(h, "QT 10", '[data-feed="1"]', "QT 10: 🍽️ Fed");
  await quick(h, "Planted 29", '[data-dose="0"]', "Planted 29: 🧪 Easy Green");

  await h.setDay(10); console.log("-- day 10 " + h.today());
  await act(h, "QT 10: ↪️ Move 5 Kuhli Loach to Planted 29", async () => {
    await inTank(h, "QT 10"); click(h, "movebtn"); await tick();
    const d = [...h.$("mv_dest").options].find((x) => /Planted/.test(x.textContent)); set(h, "mv_dest", d.value, "change"); await tick();
    const wsel = h.$("mv_what"); if (wsel) { const o = [...wsel.options].find((x) => /Kuhli/.test(x.textContent)); if (o) set(h, "mv_what", o.value, "change"); await tick(); }
    set(h, "mv_count", "5"); click(h, "mvsave"); await tick(600); if (h.$("mvsave")) { console.log("    asked:", h.toasts[h.toasts.length-1], "→ tap Move again"); click(h, "mvsave"); await tick(300); }
  }, { wait: 300 });

  await h.setDay(11); console.log("-- day 11 " + h.today());
  await quick(h, "Planted 29", '[data-feed="1"]', "Planted 29: 🍽️ Fed");
  await testN(h, "Planted 29", { no3: 30 }, "Planted 29: Test NO3 30");
  await act(h, "Planted 29: ✏️ Edit → + Add Plant 'Süßwassertang' (floating) → Save", async () => {
    await inTank(h, "Planted 29"); click(h, "editbtn"); await tick();
    click(h, "pl_add"); await tick(); set(h, "pl_name", "Süßwassertang"); clickSel(h, '[data-plcell="mc"]'); await tick(20); click(h, "pl_done"); await tick();
    click(h, "edsave"); await tick(300);
  }, { wait: 300 });

  await h.setDay(12); console.log("-- day 12 " + h.today());
  await logEv(h, "Planted 29", "count", async () => { await pickWhat(h, "Neon Tetra"); set(h, "f_count", "11"); set(h, "fnote", "One missing, maybe eaten"); }, "Planted 29: Count Neon Tetra 11");
  await quick(h, "Planted 29", '[data-dose="0"]', "Planted 29: 🧪 Easy Green");

  await h.setDay(13); console.log("-- day 13 " + h.today());
  await quick(h, "Planted 29", '[data-feed="1"]', "Planted 29: 🍽️ Fed");
  await quick(h, "Planted 29", '[data-ft="filter"]', "Planted 29: 🧽 Filter");
  if (h.$("logbtn") && h.$("ev") && h.$("ev").value === "filter") await act(h, "  … Log the filter clean", async () => { click(h, "logbtn"); await tick(250); });

  await h.setDay(14); console.log("-- day 14 " + h.today());
  await quick(h, "Planted 29", '[data-wc="30"]', "Planted 29: 💧 30% WC");
  await quick(h, "Shrimp Rack 10", '[data-feed="1"]', "Shrimp Rack 10: 🍽️ Fed");
  await quick(h, "Planted 29", '[data-dose="0"]', "Planted 29: 🧪 Easy Green");

  await h.setDay(15); console.log("-- day 15 " + h.today());
  await act(h, "Planted 29: ✏️ Edit → Monte Carlo → Remove → Save (it melted)", async () => {
    await inTank(h, "Planted 29"); click(h, "editbtn"); await tick();
    const b = [...h.R().querySelectorAll("[data-plopen]")].find((x) => /Monte/.test(x.textContent)); b.click(); await tick();
    click(h, "pl_rm"); await tick(); click(h, "edsave"); await tick(300);
  }, { wait: 300 });

  await h.setDay(16); console.log("-- day 16 (today) " + h.today());
  await quick(h, "Planted 29", '[data-feed="1"]', "Planted 29: 🍽️ Fed");
  await closeAll(h);
  console.log("\nSilent steps:", L.silent.length ? L.silent : "none");
  console.log("Logs:", h.logs().length, "| tanks:", h.tanks().map((t) => `${t.name}${t.archived ? " (archived)" : ""}: ${(t.livestock || []).map((x) => x.name + "=" + x.count).join(", ")} | plants ${(t.plants2 || []).map((p) => p.name + (p.gone ? "(gone)" : "")).join(", ")}`).join("\n   "));
}
module.exports = { buildRoom, closeAll, inTank };
if (require.main === module) (async () => {
  const h = await L.boot({}, { dayShift: -16 });
  await buildRoom(h);
  require("fs").writeFileSync(require("path").join(__dirname, "../out/room-files-" + require("crypto").createHash("md5").update(L.REPO).digest("hex").slice(0, 8) + ".json"), JSON.stringify(h.files));
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
