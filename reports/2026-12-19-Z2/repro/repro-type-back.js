// DATA: the Added that made a row is changed to a Note in Edit Entry (the row goes; the toast does not say so), then
// changed back to Added (or Count): the row does not come back, though the log again says Added 5. Found by logicfuzz.js
// (seed 113, shrunk to 3 steps), reproduced here through the screens. REPO=<checkout> node repro-type-back.js [count]
const F = require("./fuzz.js");
(async () => {
  const back = process.argv[2] || "added";
  const S = new F.Session(1); S.log = []; await S.start(); S.silent = [];
  const tank = () => S.snap().tanks.map((x) => JSON.parse(x.description))[0];
  const rows = () => JSON.stringify((tank().livestock || []).map((x) => [x.name, x.count]));
  await S.tap(S.R.getElementById("firsttank"), "add"); S.fill(S.R.getElementById("ed_name"), "A", "n");
  await S.tap(S.q('[data-addrow="ls"]'), "row"); const r = S.qa("#rows_ls .erow").pop(); S.fill(r.querySelector(".r-name"), "Otocinclus", "n"); S.fill(r.querySelector(".r-count"), "5", "c");
  console.log("1. Add tank A with Otocinclus 5:", (await S.tap(S.R.getElementById("edsave"), "save")).join(" | "), rows());
  const edit = async (type) => {
    await S.home(); await S.tap(S.tiles()[0], "open");
    const it = S.snap().log[0];
    await S.tap(S.qa(".modal [data-editlog]").find((b) => b.dataset.editlog === it.uid), "edit");
    S.pickOpt(S.R.getElementById("le_type"), type); await S.settle();
    const c = S.R.getElementById("le_count"); if (c && !c.value) S.fill(c, "5", "c");
    const w = S.R.getElementById("le_what"); if (w && !w.value) S.fill(w, "Otocinclus", "w");
    S.env.now += 60000;
    return (await S.tap(S.R.getElementById("lesave"), "save")).join(" | ");
  };
  console.log("2. Edit Entry: Added → Note:", await edit("note"), rows());
  console.log(`3. Edit Entry: Note → ${back} again:`, await edit(back), rows(), JSON.stringify(S.snap().log.map((x) => x.summary)));
  const row = (tank().livestock || []).find((x) => x.name === "Otocinclus");
  console.log(row && row.count === 5 ? "RESULT: ok, the row is back" : `RESULT: BUG — the log says ${back} Otocinclus 5, the tank shows ${row ? row.count : "no Otocinclus row"}`);
  process.exit(row && row.count === 5 ? 0 : 1);
})();
