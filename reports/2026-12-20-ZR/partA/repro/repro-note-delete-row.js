// Probe: the Added that made a row is changed into a Note (Edit Entry), then that Note is deleted: does the row (which still
// has other entries) survive? REPO=<checkout> node repro-note-delete-row.js
const F = require("./fuzz.js");
(async () => {
  const S = new F.Session(1); S.log = []; await S.start(); S.silent = [];
  const tank = () => S.snap().tanks.map((x) => JSON.parse(x.description))[0];
  const show = (l) => console.log(`${l}: rows ${JSON.stringify((tank().livestock || []).map((x) => [x.name, x.count]))}; log ${JSON.stringify(S.snap().log.map((x) => x.summary))}`);
  await S.tap(S.R.getElementById("firsttank"), "add"); S.fill(S.R.getElementById("ed_name"), "A", "n"); await S.tap(S.R.getElementById("edsave"), "save");
  const open = async () => { await S.home(); await S.tap(S.tiles()[0], "open"); };
  const log = async (ev, what, n, isNew) => {
    await open(); S.pickOpt(S.R.getElementById("ev"), ev); await S.settle();
    const sel = S.R.getElementById("f_what_sel");
    if (sel && !isNew) S.pickOpt(sel, what); else { if (sel) { S.pickOpt(sel, "__other__"); await S.settle(); } S.fill(S.R.getElementById("f_what"), what, "w"); }
    S.fill(S.R.getElementById("f_count"), String(n), "c");
    return (await S.tap(S.R.getElementById("logbtn"), "log")).join(" | ");
  };
  console.log("1.", await log("added", "Amano", 14, true)); S.env.now += 60000;
  console.log("2.", await log("added", "Amano", 2)); S.env.now += 60000;
  show("after two Added");
  // Edit Entry on the first Added: What Happened → Note
  await open();
  const first = S.snap().log.find((x) => /· 14$/.test(x.summary));
  await S.tap(S.qa(".modal [data-editlog]").find((b) => b.dataset.editlog === first.uid), "edit");
  S.pickOpt(S.R.getElementById("le_type"), "note"); await S.settle();
  console.log("3. Edit Entry → Note:", (await S.tap(S.R.getElementById("lesave"), "save")).join(" | "));
  show("after the edit");
  await open();
  const b = S.qa(".modal [data-del]").find((x) => x.dataset.del === first.uid);
  await S.tap(b, "arm"); S.env.now += 800;
  console.log("4. Delete the Note:", (await S.tap(S.qa(".modal [data-del]").find((x) => x.dataset.del === first.uid), "delete")).join(" | "));
  show("after deleting the Note");
  const row = (tank().livestock || []).find((x) => x.name === "Amano");
  console.log(!row ? "RESULT: BUG — the Amano row is gone though its Added of 2 is still in the log" : row.count === 2 ? "RESULT: ok (Amano 2)" : `RESULT: Amano shows ${row.count}`);
  process.exit(row && row.count === 2 ? 0 : 1);
})();
