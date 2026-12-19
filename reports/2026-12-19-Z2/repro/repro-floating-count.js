// Probe (logic-fuzz lead, seed 20): a Birth of an animal the tank doesn't have (counts on no row) is changed into a Count
// in Edit Entry; later a row with a near name ("Guppy") is made and its entry deleted. REPO=<checkout> node probe-floating-count.js [move]
const F = require("./fuzz.js");
(async () => {
  const viaMove = process.argv[2] === "move";
  const S = new F.Session(1); S.log = []; await S.start(); S.silent = [];
  const tanks = () => S.snap().tanks.map((x) => JSON.parse(x.description));
  const rows = () => tanks().map((t) => `${t.name}: ${JSON.stringify((t.livestock || []).map((x) => [x.name, x.count]))}`).join(" | ");
  const addTank = async (name, rws) => { await S.home(); await S.tap(S.R.getElementById("firsttank") || S.R.getElementById("addtankbtn"), "add"); S.fill(S.R.getElementById("ed_name"), name, "n"); for (const [n, c] of rws) { await S.tap(S.q('[data-addrow="ls"]'), "row"); const r = S.qa("#rows_ls .erow").pop(); S.fill(r.querySelector(".r-name"), n, "n"); S.fill(r.querySelector(".r-count"), c, "c"); } await S.tap(S.R.getElementById("edsave"), "save"); };
  await addTank("D", [["Amano", "5"]]);
  if (viaMove) await addTank("Q", [["Guppy", "6"]]);
  const open = async (name) => { await S.home(); await S.tap(S.tiles().find((b) => b.querySelector(".tname").textContent.trim() === name), "open"); };
  const log = async (tank, ev, what, n) => { await open(tank); S.pickOpt(S.R.getElementById("ev"), ev); await S.settle(); const sel = S.R.getElementById("f_what_sel"); if (sel && [...sel.options].some((o) => o.value === what)) S.pickOpt(sel, what); else { if (sel) { S.pickOpt(sel, "__other__"); await S.settle(); } S.fill(S.R.getElementById("f_what"), what, "w"); } S.fill(S.R.getElementById("f_count"), String(n), "c"); S.env.now += 60000; const t = await S.tap(S.R.getElementById("logbtn"), "log"); const no = S.R.getElementById("dym_no"); if (no) t.push(...(await S.tap(no, "no"))); return t.join(" | "); };
  console.log("1. D: Birth Guppies 13 (D has no Guppies):", await log("D", "birth", "Guppies", 13), "→", rows());
  await open("D"); const it = S.snap().log.find((x) => /Birth/.test(x.summary));
  await S.tap(S.qa(".modal [data-editlog]").find((b) => b.dataset.editlog === it.uid), "edit");
  S.pickOpt(S.R.getElementById("le_type"), "count"); await S.settle();
  console.log("2. Edit Entry: that Birth → Count:", (await S.tap(S.R.getElementById("lesave"), "save")).join(" | "), "→", rows());
  let made;
  if (viaMove) {
    await open("Q"); await S.tap(S.R.getElementById("movebtn"), "move"); S.pickOpt(S.R.getElementById("mv_dest"), [...S.R.getElementById("mv_dest").options].map((o) => o.value).filter(Boolean)[0]); S.fill(S.R.getElementById("mv_count"), "5", "c"); S.env.now += 60000;
    console.log("3. Move 5 Guppy Q → D:", (await S.tap(S.R.getElementById("mvsave"), "save")).join(" | "), "→", rows());
    made = S.snap().log.find((x) => /Moved Out/.test(x.summary)); await open("Q");
  } else { console.log("3. D: Added Guppy 5 (new kind):", await log("D", "added", "Guppy", 5), "→", rows()); made = S.snap().log.find((x) => /Added · Guppy · 5/.test(x.summary)); await open("D"); }
  await S.tap(S.qa(".modal [data-del]").find((b) => b.dataset.del === made.uid), "arm"); S.env.now += 800;
  console.log(`4. Delete ${viaMove ? "the Move" : "that Added"}:`, (await S.tap(S.qa(".modal [data-del]").find((b) => b.dataset.del === made.uid), "delete")).join(" | "), "→", rows());
  const g = (tanks().find((t) => t.name === "D").livestock || []).find((x) => x.name === "Guppy");
  console.log(g && g.count === 13 ? "RESULT: BUG — D shows Guppy 13 after its only Guppy entry was deleted (expected the row gone, or 0)" : `RESULT: Guppy on D: ${JSON.stringify(g)}`);
  process.exit(g && g.count === 13 ? 1 : 0);
})();
