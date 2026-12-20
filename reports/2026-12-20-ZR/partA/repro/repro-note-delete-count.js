// DATA (same cause as repro-note-delete-row.js): a Count changed into a Note in Edit Entry, then that Note deleted:
// the row's number changes, though the Note counted for nothing. REPO=<checkout> node repro-note-delete-count.js
const F = require("./fuzz.js");
(async () => {
  const S = new F.Session(1); S.log = []; await S.start(); S.silent = [];
  const tank = () => S.snap().tanks.map((x) => JSON.parse(x.description))[0];
  const rows = () => JSON.stringify((tank().livestock || []).map((x) => [x.name, x.count]));
  await S.tap(S.R.getElementById("firsttank"), "add"); S.fill(S.R.getElementById("ed_name"), "A", "n");
  await S.tap(S.q('[data-addrow="ls"]'), "row"); const r = S.qa("#rows_ls .erow").pop(); S.fill(r.querySelector(".r-name"), "Neon", "n"); S.fill(r.querySelector(".r-count"), "10", "c");
  console.log("1. Add tank A with Neon 10:", (await S.tap(S.R.getElementById("edsave"), "save")).join(" | "), rows());
  const open = async () => { await S.home(); await S.tap(S.tiles()[0], "open"); };
  const log = async (ev, n) => { await open(); S.pickOpt(S.R.getElementById("ev"), ev); await S.settle(); S.pickOpt(S.R.getElementById("f_what_sel"), "Neon"); S.fill(S.R.getElementById("f_count"), String(n), "c"); S.env.now += 60000; return (await S.tap(S.R.getElementById("logbtn"), "log")).join(" | "); };
  console.log("2. Log Count Neon 6:", await log("count", 6), rows());
  await open(); const it = S.snap().log.find((x) => /Count/.test(x.summary));
  await S.tap(S.qa(".modal [data-editlog]").find((b) => b.dataset.editlog === it.uid), "edit");
  S.pickOpt(S.R.getElementById("le_type"), "note"); await S.settle();
  console.log("3. Edit Entry: that Count → Note:", (await S.tap(S.R.getElementById("lesave"), "save")).join(" | "), rows());
  console.log("4. Log Added Neon 2:", await log("added", 2), rows());
  await open(); await S.tap(S.qa(".modal [data-del]").find((x) => x.dataset.del === it.uid), "arm"); S.env.now += 800;
  console.log("5. Delete the Note:", (await S.tap(S.qa(".modal [data-del]").find((x) => x.dataset.del === it.uid), "delete")).join(" | "), rows());
  const n = ((tank().livestock || []).find((x) => x.name === "Neon") || {}).count;
  console.log(n === 12 ? "RESULT: ok (Neon 12)" : `RESULT: BUG — Neon shows ${JSON.stringify(n)}; its log (Added 10, Added 2) says 12`);
  process.exit(n === 12 ? 0 : 1);
})();
