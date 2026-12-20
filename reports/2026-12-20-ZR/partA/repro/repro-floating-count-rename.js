// ZR part A, DATA (found by the logic fuzzer, seed 7122; reproduced here through the screens): K4 is fixed for a NEW row,
// but a row RENAMED to the name of a Count that counted on no row still claims that Count the next time it is recounted.
//   1. Tank D with Betta 5.
//   2. Log Birth "Guppies" 13 (D has none: Did You Mean → No: "No Livestock Count Changed").
//   3. Edit Entry: that Birth → Count (still on no row).
//   4. Edit Tank: rename the row Betta → Guppies (it was mislabelled).
//   5. Log Loss Guppies 1.
// Expected: Guppies 4 (5 - 1). Exit 1 while the floating Count 13 is claimed (Guppies 12).
// REPO=<checkout> node repro-floating-count-rename.js
const F = require("./fuzz.js");
(async () => {
  const S = new F.Session(1); S.log = []; await S.start(); S.silent = [];
  const tank = () => S.snap().tanks.map((x) => JSON.parse(x.description)).find((t) => t.name === "D");
  const rows = () => JSON.stringify((tank().livestock || []).map((x) => [x.name, x.count]));
  await S.tap(S.R.getElementById("firsttank"), "add"); S.fill(S.R.getElementById("ed_name"), "D", "n");
  await S.tap(S.q('[data-addrow="ls"]'), "row"); { const r = S.qa("#rows_ls .erow").pop(); S.fill(r.querySelector(".r-name"), "Betta", "n"); S.fill(r.querySelector(".r-count"), "5", "c"); }
  console.log("1. Add tank D with Betta 5:", (await S.tap(S.R.getElementById("edsave"), "save")).join(" | "), rows()); S.env.now += 60000;
  const open = async () => { await S.home(); await S.tap(S.tiles().find((b) => b.querySelector(".tname").textContent.trim() === "D"), "open"); };
  const log = async (ev, what, n) => { await open(); S.pickOpt(S.R.getElementById("ev"), ev); await S.settle(); const sel = S.R.getElementById("f_what_sel"); if (sel && [...sel.options].some((o) => o.value === what)) S.pickOpt(sel, what); else { if (sel) { S.pickOpt(sel, "__other__"); await S.settle(); } S.fill(S.R.getElementById("f_what"), what, "w"); } S.fill(S.R.getElementById("f_count"), String(n), "c"); S.env.now += 60000; const t = await S.tap(S.R.getElementById("logbtn"), "log"); const no = S.R.getElementById("dym_no"); if (no) t.push(...(await S.tap(no, "no"))); return t.join(" | "); };
  console.log("2. Log Birth Guppies 13:", await log("birth", "Guppies", 13), rows());
  await open(); const it = S.snap().log.find((x) => /Birth/.test(x.summary));
  await S.tap(S.qa(".modal [data-editlog]").find((b) => b.dataset.editlog === it.uid), "edit");
  S.pickOpt(S.R.getElementById("le_type"), "count"); await S.settle();
  console.log("3. Edit Entry: that Birth → Count:", (await S.tap(S.R.getElementById("lesave"), "save")).join(" | "), rows()); S.env.now += 60000;
  await open(); await S.tap(S.R.getElementById("editbtn"), "edit tank");
  S.fill(S.qa("#rows_ls .erow")[0].querySelector(".r-name"), "Guppies", "rename");
  console.log("4. Edit Tank: rename Betta → Guppies:", (await S.tap(S.R.getElementById("edsave"), "save")).join(" | "), rows()); S.env.now += 60000;
  console.log("5. Log Loss Guppies 1:", await log("loss", "Guppies", 1), rows());
  const g = (tank().livestock || []).find((x) => x.name === "Guppies");
  console.log("   log:", JSON.stringify(S.snap().log.map((x) => x.summary)));
  const ok = g && g.count === 4;
  console.log(ok ? "RESULT: ok (Guppies 4)" : `RESULT: FAIL: Guppies ${g && g.count} (expected 4): the Count 13 that changed no row was claimed by the renamed row`);
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
