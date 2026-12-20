// CONFUSING: a counted row's count box cleared in Edit Tank shows blank, but the next Loss says "Count Not Changed (Not
// Counted Yet)" and the row then shows the log's number again (2 - 1 = 1). REPO=<checkout> node repro-blank-count.js
const F = require("./fuzz.js"); const L = require("./lib.js");
(async () => {
  const S = new F.Session(1); S.log = []; await S.start(); S.silent = [];
  const row = (name) => { const t = S.snap().tanks.map((x) => JSON.parse(x.description))[0]; return t && (t.livestock || []).find((x) => x.name === name); };
  await S.tap(S.R.getElementById("firsttank"), "add");
  S.fill(S.R.getElementById("ed_name"), "A", "n");
  await S.tap(S.q('[data-addrow="ls"]'), "row"); let r = S.qa("#rows_ls .erow").pop();
  S.fill(r.querySelector(".r-name"), "Pleco", "n"); S.fill(r.querySelector(".r-count"), "2", "c");
  await S.tap(S.R.getElementById("edsave"), "save");
  console.log("1. made with 2:", JSON.stringify(row("Pleco")));
  const openA = async () => { await S.home(); await S.tap(S.tiles()[0], "open"); };
  await openA(); await S.tap(S.R.getElementById("editbtn"), "edit");
  r = S.qa("#rows_ls .erow")[0]; S.fill(r.querySelector(".r-count"), "", "c");
  console.log("   toasts:", (await S.tap(S.R.getElementById("edsave"), "save")).join(" | "));
  console.log("2. count box cleared:", JSON.stringify(row("Pleco")), "tile:", S.tiles()[0].textContent.replace(/\s+/g, " "));
  await openA(); console.log("   popup:", S.h.modalText().slice(0, 160));
  // log a Loss of 1
  S.pickOpt(S.R.getElementById("ev"), "loss"); await S.settle(); S.pickOpt(S.R.getElementById("f_what_sel"), "Pleco"); S.fill(S.R.getElementById("f_count"), "1", "c");
  console.log("   toasts:", (await S.tap(S.R.getElementById("logbtn"), "log")).join(" | "));
  console.log("3. after Loss 1:", JSON.stringify(row("Pleco")));
  S.pickOpt(S.R.getElementById("ev"), "added"); await S.settle(); S.pickOpt(S.R.getElementById("f_what_sel"), "Pleco"); S.fill(S.R.getElementById("f_count"), "3", "c");
  console.log("   toasts:", (await S.tap(S.R.getElementById("logbtn"), "log")).join(" | "));
  console.log("4. after Added 3:", JSON.stringify(row("Pleco")));
  console.log(row("Pleco").count === 4 ? "RESULT: as found — the Loss toast said the count was not changed, but the row went from blank to 1 (the log's 2 - 1)" : "RESULT: changed");
  process.exit(0);
})();
