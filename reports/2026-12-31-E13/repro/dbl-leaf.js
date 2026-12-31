// E13: Leaflitter, rapid double taps (two trusted taps on the same spot): Select Colonies › 🗑️ Delete N Colonies (tap twice),
// a log entry's ✕ (the card's tap twice, guarded by shared.js _armFresh), Log, 💧 Tend All, Add A Colony's Add, and Buy Pro.
//   REPO=<checkout> node dbl-leaf.js
const fs = require("fs"), path = require("path");
const L = require("./leaf-lib");
const { tapT, doubleTap, sleep } = require("./trusted");
const OUT = path.join(__dirname, "..", "out");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
(async () => {
  const base = {}; const a0 = await L.boot(base);
  for (const [n, c] of [["Dairy Cow", 20], ["Rubber Ducky", 10], ["Powder Blue", 30]]) await L.addColony(a0, { name: n, count: c });
  await L.logEv(a0, "Dairy Cow", "Count Update", { qty: 25 }); await L.closeAll(a0); await a0.close();
  const fresh = async (extra = {}) => L.boot({ files: JSON.parse(JSON.stringify(base.files)), ls: { ...base.ls }, guards: true, ...extra });
  const count = (a) => ({ colonies: a.bins().filter((b) => !b.d.archived).length, log: a.lists().log.length });
  const row = (name, b0, b1, t) => say(`${name}: ${JSON.stringify(b0)} → ${JSON.stringify(b1)} · toast "${t}"`);
  // 1. Select Colonies › Delete 2 Colonies
  { const a = await fresh(); const b0 = count(a); a.w.IsoApp.action("selectbins"); await sleep(100);
    const boxes = [...a.w.document.querySelectorAll("#sheetbody [data-selbin]")].slice(0, 2);
    for (const bx of boxes) { bx.checked = true; bx.onchange(); await sleep(30); }
    await doubleTap(a.w.document.getElementById("seldel"), 120, () => a.w.document.getElementById("seldel"));
    row("Select › 🗑️ Delete 2 Colonies, double tap", b0, count(a), a.toast()); }
  // 1b. control: one tap only arms
  { const a = await fresh(); const b0 = count(a); a.w.IsoApp.action("selectbins"); await sleep(100);
    const bx = a.w.document.querySelector("#sheetbody [data-selbin]"); bx.checked = true; bx.onchange(); await sleep(30);
    tapT(a.w.document.getElementById("seldel")); await sleep(300); row("Select › 🗑️ Delete 1 Colony, one tap (control)", b0, count(a), a.toast()); }
  // 2. a log entry's ✕ on the colony page (the card's own tap twice)
  { const a = await fresh(); await L.open(a, "Dairy Cow"); const b0 = count(a); const el = a.$("[data-del]");
    if (!el) say("✕: no log entry button"); else { const id = el.dataset.del; await doubleTap(el, 120, () => a.$$("[data-del]").find((x) => x.dataset.del === id)); row("Colony page › ✕ on a log entry, double tap", b0, count(a), a.toast()); } }
  // 3. Log (Count Update 40), double tap
  { const a = await fresh(); await L.open(a, "Rubber Ducky"); const b0 = count(a); a.put("#ev", "Count Update"); await sleep(60); a.put("#qty", "40");
    await doubleTap(a.$("#logbtn"), 80, () => a.$("#logbtn")); row("Colony page › Log, double tap", b0, count(a), a.toast()); }
  // 4. 💧 Tend All
  { const a = await fresh(); await L.closeAll(a); await a.tab("colonies"); const b0 = count(a); const el = a.$("#tendall");
    if (!el) say("Tend All: no button"); else { await doubleTap(el, 80, () => a.$("#tendall")); await sleep(400); row("💧 Tend All, double tap", b0, count(a), a.toast()); } }
  // 5. Add A Colony › Add
  { const a = await fresh(); await L.closeAll(a); await a.tab("colonies"); const b0 = count(a); await a.click("#addbtn", 100); a.put("#newname", "Zebra"); await sleep(100);
    await doubleTap(a.$("#addgo"), 80, () => a.$("#addgo")); await sleep(300); row("Add A Colony › Add, double tap", b0, count(a), a.toast()); }
  // 6. Buy Pro (a store build that sells it), double tap on a plan
  { const a = await fresh({ pro: false, test: false, build: { store: "play" }, buyDelay: 300 }); a.w.IsoApp.action("pro"); await sleep(400);
    const b = a.w.document.querySelector("#sheetbody [data-buy]");
    if (!b) say(`Buy: no plan button (${a.sheet().slice(0, 120)})`); else { await doubleTap(b, 80, () => a.w.document.querySelector("#sheetbody [data-buy]")); await sleep(600); say(`Buy Pro › ${b.textContent.trim()}, double tap: purchaseProduct called ${a.phone.store.buys} time(s) · toast "${a.toast()}"`); } }
  fs.writeFileSync(path.join(OUT, "dbl-leaf.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
