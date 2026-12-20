// DATA: an entry of a row removed in Edit Tank is edited to another animal ("Neon Tetra") after a new row of the old name
// ("neon") was made: the edit is saved onto the neon row (the entry gets its row id) but the neon row doesn't count it
// (it stays 8, not 18). Found by logicfuzz.js, reproduced here through the screens. REPO=<checkout> node repro-gone-edit-count.js
const F = require("./fuzz.js");
(async () => {
  const S = new F.Session(1); S.log = []; await S.start(); S.silent = [];
  const tank = () => S.snap().tanks.map((x) => JSON.parse(x.description))[0];
  const show = (l) => console.log(`${l}: rows ${JSON.stringify((tank().livestock || []).map((x) => [x.name, x.count]))} · log ${JSON.stringify(S.snap().log.map((x) => { const d = JSON.parse(x.description); return `${d.type} ${d.what} ${d.count} rid=${d.rid || "-"}`; }))}`);
  await S.tap(S.R.getElementById("firsttank"), "add"); S.fill(S.R.getElementById("ed_name"), "P", "n");
  await S.tap(S.q('[data-addrow="ls"]'), "row"); let r = S.qa("#rows_ls .erow").pop(); S.fill(r.querySelector(".r-name"), "Neon", "n"); S.fill(r.querySelector(".r-count"), "9", "c");
  await S.tap(S.R.getElementById("edsave"), "save");
  const open = async () => { await S.home(); await S.tap(S.tiles()[0], "open"); };
  const log = async (ev, what, n) => { await open(); S.pickOpt(S.R.getElementById("ev"), ev); await S.settle(); const sel = S.R.getElementById("f_what_sel"); if (sel && [...sel.options].some((o) => o.value === what)) S.pickOpt(sel, what); else { if (sel) { S.pickOpt(sel, "__other__"); await S.settle(); } S.fill(S.R.getElementById("f_what"), what, "w"); } S.fill(S.R.getElementById("f_count"), String(n), "c"); S.env.now += 60000; const t = await S.tap(S.R.getElementById("logbtn"), "log"); const y = S.R.getElementById("dym_yes"); if (y) t.push(...(await S.tap(y, "yes"))); return t.join(" | "); };
  console.log("1.", await log("birth", "Neon", 10)); show("  ");
  await open(); await S.tap(S.R.getElementById("editbtn"), "edit"); await S.tap(S.qa("#rows_ls .erow")[0].querySelector("[data-rx]"), "rx");
  console.log("2. Edit Tank: remove the Neon row:", (await S.tap(S.R.getElementById("edsave"), "save")).join(" | ")); show("  ");
  console.log("3.", await log("added", "neon", 8)); show("  ");
  await open(); const it = S.snap().log.find((x) => /Birth/.test(x.summary));
  await S.tap(S.qa(".modal [data-editlog]").find((b) => b.dataset.editlog === it.uid), "edit");
  S.fill(S.R.getElementById("le_what"), process.argv[2] || "Neon Tetra", "w");
  console.log(`4. Edit Entry: the old Birth's What → ${process.argv[2] || "Neon Tetra"}:`, (await S.tap(S.R.getElementById("lesave"), "save")).join(" | ")); show("  ");
  const t = tank(), row = (t.livestock || []).find((x) => x.name === "neon"), e = S.snap().log.map((x) => JSON.parse(x.description)).find((d) => d.type === "birth");
  const claimed = e.rid === row.base.rid, counted = row.count === 18;
  console.log(claimed && !counted ? `RESULT: BUG — the Birth of 10 is on the neon row (row id ${e.rid}) but neon shows ${row.count}; the row's base.not still lists the entry: ${JSON.stringify(row.base.not)}` : `RESULT: claimed=${claimed} counted=${counted}`);
  process.exit(claimed && !counted ? 1 : 0);
})();
