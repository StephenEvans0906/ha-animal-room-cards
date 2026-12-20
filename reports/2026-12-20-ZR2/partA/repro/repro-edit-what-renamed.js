// ZR part A, new DATA finding (found by the logic fuzzer, seed 7012, shrunk; reproduced here through the screens):
// an old entry of a renamed row, moved by Edit Entry (What) onto the new row that now has the old name, is counted on BOTH
// rows until something recounts the old row (a later entry on it, or the recount after a sync): animals appear from nowhere,
// then the old row's number jumps later.
//   1. Tank P with Guppies 14. Log Birth Guppies 4 (18).
//   2. Edit Tank: rename the row Guppies → Endler.
//   3. Log Added "Guppies" 2 (a new kind: a new row Guppies 2).
//   4. Edit Entry on the old Birth (it still reads "Guppies"): What → "Guppy". Save.
// Expected: Endler 14, Guppies 6 (the 4 births move to the Guppies row). Exit 1 while the 4 are counted twice.
// REPO=<checkout> node repro-edit-what-renamed.js
const path = require("path"); const F = require("./fuzz.js");
(async () => {
  const S = new F.Session(3); S.log = []; await S.start(); S.silent = [];
  const tank = () => S.snap().tanks.map((x) => JSON.parse(x.description)).find((t) => t.name === "P");
  const rows = () => JSON.stringify((tank().livestock || []).map((x) => [x.name, x.count]));
  const logs = () => JSON.stringify(S.snap().log.map((x) => x.summary));
  const open = async () => { await S.home(); await S.tap(S.tiles().find((b) => b.querySelector(".tname") && b.querySelector(".tname").textContent.trim() === "P"), "open P"); };
  const log = async (ev, what, n) => {
    await open(); S.pickOpt(S.R.getElementById("ev"), ev); await S.settle();
    const sel = S.R.getElementById("f_what_sel");
    if (sel && [...sel.options].some((o) => o.value === what)) S.pickOpt(sel, what); else { if (sel) { S.pickOpt(sel, "__other__"); await S.settle(); } S.fill(S.R.getElementById("f_what"), what, "w"); }
    S.fill(S.R.getElementById("f_count"), String(n), "c");
    const t = await S.tap(S.R.getElementById("logbtn"), "log"); const no = S.R.getElementById("dym_no"); if (no) t.push("Did You Mean → No: " + (await S.tap(no, "no")).join(" | "));
    S.env.now += 60000; return t.join(" | ");
  };
  await S.tap(S.R.getElementById("firsttank"), "add"); S.fill(S.R.getElementById("ed_name"), "P", "n");
  await S.tap(S.q('[data-addrow="ls"]'), "row"); { const r = S.qa("#rows_ls .erow").pop(); S.fill(r.querySelector(".r-name"), "Guppies", "n"); S.fill(r.querySelector(".r-count"), "14", "c"); }
  console.log("1. Add tank P with Guppies 14:", (await S.tap(S.R.getElementById("edsave"), "save")).join(" | "), rows()); S.env.now += 60000;
  console.log("   Log Birth Guppies 4:", await log("birth", "Guppies", 4), rows());
  await open(); await S.tap(S.R.getElementById("editbtn"), "edit tank");
  S.fill(S.qa("#rows_ls .erow")[0].querySelector(".r-name"), "Endler", "rename");
  console.log("2. Edit Tank: rename Guppies → Endler:", (await S.tap(S.R.getElementById("edsave"), "save")).join(" | "), rows()); S.env.now += 60000;
  console.log("3. Log Added Guppies 2:", await log("added", "Guppies", 2), rows());
  await open(); const b = S.snap().log.find((x) => /Birth/.test(x.summary));
  await S.tap(S.qa(".modal [data-editlog]").find((x) => x.dataset.editlog === b.uid), "edit");
  S.fill(S.R.getElementById("le_what"), "Guppy", "what");
  console.log("4. Edit Entry on the Birth: What → Guppy:", (await S.tap(S.R.getElementById("lesave"), "save")).join(" | "));
  console.log("   now:", rows(), "· log", logs());
  const shown = Object.fromEntries((tank().livestock || []).map((x) => [x.name, x.count]));
  // what a full recount from the log says (the app runs it after every sync)
  const FL = require(path.join(process.env.REPO || "/root/w/zr2wA", "app/www/fishlogic.js"));
  const lists = { tanks: JSON.parse(S.env.files["fishroom/tanks.json"]), log: JSON.parse(S.env.files["fishroom/log.json"]), supplies: [], deleted: [] };
  const rc = FL.fishRecount(lists, {}, {});
  console.log("   fish_recount (runs after a sync):", JSON.stringify(rc.result.notes || []));
  // and a later entry on Endler recounts it too
  console.log("5. Log Loss Endler 1:", await log("loss", "Endler", 1), rows());
  const ok = shown.Endler === 14 && shown.Guppies === 6;
  console.log(ok ? "RESULT: ok" : `RESULT: FAIL: after step 4 Endler ${shown.Endler}, Guppies ${shown.Guppies} (expected 14 and 6): the 4 births are counted on both rows`);
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
