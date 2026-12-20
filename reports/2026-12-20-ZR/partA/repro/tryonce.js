// ZR part A, item 4, through the real screens (app shell in jsdom, local mode):
//  (a) a Loss / Sale with no count later edited to give it a count, then that entry deleted;
//  (b) an Added edited into a Note and then deleted (the Added that started the tank's row, and an Added on a row that
//      has other entries), with the delete's Undo.
// Prints each toast and the rows after each step; exit 1 if a row differs from what its log says.
// REPO=<checkout> node tryonce.js
const F = require("./fuzz.js");
let bad = 0;
(async () => {
  const S = new F.Session(7); S.log = []; await S.start(); S.silent = [];
  const tank = (nm) => S.snap().tanks.map((x) => JSON.parse(x.description)).find((t) => t.name === nm);
  const rows = (nm) => JSON.stringify(((tank(nm) || {}).livestock || []).map((x) => [x.name, x.count]));
  const logs = (nm) => S.snap().log.map((x) => x.summary).filter((x) => x.includes(` ${nm} `));
  const check = (label, nm, want) => { const got = rows(nm), ok = got === JSON.stringify(want); if (!ok) bad++; console.log(`   ${label}: ${nm} rows ${got} · log ${JSON.stringify(logs(nm))}${ok ? "" : `  ← EXPECTED ${JSON.stringify(want)}`}`); };
  const addTank = async (name, rws) => {
    await S.home(); await S.tap(S.R.getElementById("firsttank") || S.R.getElementById("addtankbtn"), "add"); S.fill(S.R.getElementById("ed_name"), name, "n");
    for (const [n, c] of rws) { await S.tap(S.q('[data-addrow="ls"]'), "row"); const r = S.qa("#rows_ls .erow").pop(); S.fill(r.querySelector(".r-name"), n, "n"); S.fill(r.querySelector(".r-count"), c, "c"); }
    return (await S.tap(S.R.getElementById("edsave"), "save")).join(" | ");
  };
  const open = async (nm) => { await S.home(); await S.tap(S.tiles().find((b) => b.querySelector(".tname") && b.querySelector(".tname").textContent.trim() === nm), "open " + nm); };
  const log = async (nm, ev, what, n) => {
    await open(nm); S.pickOpt(S.R.getElementById("ev"), ev); await S.settle();
    const sel = S.R.getElementById("f_what_sel");
    if (sel && [...sel.options].some((o) => o.value === what)) S.pickOpt(sel, what); else { if (sel) { S.pickOpt(sel, "__other__"); await S.settle(); } S.fill(S.R.getElementById("f_what"), what, "w"); }
    if (n != null) S.fill(S.R.getElementById("f_count"), String(n), "c");
    if (ev === "sale") S.fill(S.R.getElementById("f_price"), "6", "p");
    const t = (await S.tap(S.R.getElementById("logbtn"), "log")).join(" | "); S.env.now += 60000; return t;
  };
  const entry = (nm, re) => S.snap().log.filter((x) => x.summary.includes(` ${nm} `) && re.test(x.summary)).pop();
  const edit = async (nm, re, fn) => {
    await open(nm); const e = entry(nm, re); if (!e) return "(no such entry: " + re + ")";
    await S.tap(S.qa(".modal [data-editlog]").find((b) => b.dataset.editlog === e.uid), "edit"); await fn();
    const t = (await S.tap(S.R.getElementById("lesave"), "save")).join(" | "); S.env.now += 60000; return t;
  };
  const del = async (nm, re) => {
    await open(nm); const e = entry(nm, re);
    await S.tap(S.qa(".modal [data-del]").find((x) => x.dataset.del === e.uid), "arm"); S.env.now += 800;
    const t = (await S.tap(S.qa(".modal [data-del]").find((x) => x.dataset.del === e.uid), "delete")).join(" | "); S.env.now += 60000; return t;
  };
  const undo = async () => { const b = S.h.$a("toastact"); if (!b || b.classList.contains("hidden")) return "(the delete toast has no Undo button: deletes aren't undoable)"; b.click(); await S.settle(); S.env.now += 60000; return S.lastToast(); };

  console.log("(a) Loss / Sale with no count, edited to give it a count");
  console.log("1. Add tank L with Neon 12:", await addTank("L", [["Neon", "12"]])); check("now", "L", [["Neon", 12]]);
  console.log("2. Log Loss Neon, How Many blank:", await log("L", "loss", "Neon", null)); check("now", "L", [["Neon", 12]]);
  console.log("3. Edit Entry on that Loss, How Many 2:", await edit("L", /Loss/, () => S.fill(S.R.getElementById("le_count"), "2", "c"))); check("now", "L", [["Neon", 10]]);
  console.log("4. Log Sale Neon, How Many blank:", await log("L", "sale", "Neon", null)); check("now", "L", [["Neon", 10]]);
  console.log("5. Edit Entry on that Sale, How Many 3:", await edit("L", /Sale/, () => S.fill(S.R.getElementById("le_count"), "3", "c"))); check("now", "L", [["Neon", 7]]);
  console.log("6. Edit Entry on the Loss, How Many 20 (more than there were):", await edit("L", /Loss/, () => S.fill(S.R.getElementById("le_count"), "20", "c"))); check("now", "L", [["Neon", 7]]);
  console.log("7. Delete the Loss:", await del("L", /Loss/)); check("now", "L", [["Neon", 9]]);
  console.log("8. Undo?", await undo());

  console.log("(b) Added edited into a Note, then deleted");
  console.log("1. Add tank N with Otocinclus 5:", await addTank("N", [["Otocinclus", "5"]])); check("now", "N", [["Otocinclus", 5]]);
  console.log("2. Edit Entry: that Added → Note:", await edit("N", /Added/, async () => { S.pickOpt(S.R.getElementById("le_type"), "note"); await S.settle(); })); check("now", "N", []);
  console.log("3. Delete the Note:", await del("N", /Note/)); check("now", "N", []);
  console.log("4. Undo?", await undo());
  console.log("5. Log Added Neon 10, then Added Neon 4:", await log("N", "added", "Neon", 10), "|", await log("N", "added", "Neon", 4)); check("now", "N", [["Neon", 14]]);
  console.log("6. Edit Entry: the Added 4 → Note:", await edit("N", /Added · Neon · 4/, async () => { S.pickOpt(S.R.getElementById("le_type"), "note"); await S.settle(); })); check("now", "N", [["Neon", 10]]);
  console.log("7. Log Loss Neon 3:", await log("N", "loss", "Neon", 3)); check("now", "N", [["Neon", 7]]);
  console.log("8. Delete the Note:", await del("N", /Note/)); check("now", "N", [["Neon", 7]]);
  console.log("9. Edit Entry: the Added 10 → Note (a later Loss of 3 needs it):", await edit("N", /Added · Neon · 10/, async () => { S.pickOpt(S.R.getElementById("le_type"), "note"); await S.settle(); })); check("now", "N", [["Neon", 7]]);
  // restart: what was saved is what was shown
  S.h.close(); S.h = await require("./lib.js").boot(S.env); await S.settle();
  check("after restart", "L", [["Neon", 9]]); check("after restart", "N", [["Neon", 7]]);
  if (S.h.errors.length) { bad++; console.log("errors:", S.h.errors); }
  console.log(bad ? `RESULT: ${bad} differences` : "RESULT: ok");
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
