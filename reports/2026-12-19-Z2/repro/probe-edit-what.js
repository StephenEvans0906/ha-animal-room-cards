// Probe: Edit Entry changes a Count's What to an animal the tank doesn't have. REPO=<checkout> node probe-edit-what.js
const F = require("./fuzz.js");
(async () => {
  const S = new F.Session(1); S.log = []; await S.start(); S.silent = [];
  const tank = () => S.snap().tanks.map((x) => JSON.parse(x.description))[0];
  const show = (l) => console.log(`${l}: rows ${JSON.stringify((tank().livestock || []).map((x) => [x.name, x.count]))}; log ${JSON.stringify(S.snap().log.map((x) => { const d = JSON.parse(x.description); return `${x.summary} rid=${d.rid}`; }))}`);
  await S.tap(S.R.getElementById("firsttank"), "add"); S.fill(S.R.getElementById("ed_name"), "A", "n");
  await S.tap(S.q('[data-addrow="ls"]'), "row"); const r = S.qa("#rows_ls .erow").pop(); S.fill(r.querySelector(".r-name"), "Neon", "n"); S.fill(r.querySelector(".r-count"), "10", "c");
  await S.tap(S.R.getElementById("edsave"), "save");
  const open = async () => { await S.home(); await S.tap(S.tiles()[0], "open"); };
  await open(); S.pickOpt(S.R.getElementById("ev"), "count"); await S.settle(); S.pickOpt(S.R.getElementById("f_what_sel"), "Neon"); S.fill(S.R.getElementById("f_count"), "6", "c");
  console.log("1.", (await S.tap(S.R.getElementById("logbtn"), "log")).join(" | "));
  show("after Count 6");
  await open(); const it = S.snap().log.find((x) => /Count/.test(x.summary));
  await S.tap(S.qa(".modal [data-editlog]").find((b) => b.dataset.editlog === it.uid), "edit");
  S.fill(S.R.getElementById("le_what"), process.argv[2] || "Neon Tetra", "w");
  console.log("2. Edit What →", process.argv[2] || "Neon Tetra", ":", (await S.tap(S.R.getElementById("lesave"), "save")).join(" | "));
  show("after the edit");
  process.exit(0);
})();
