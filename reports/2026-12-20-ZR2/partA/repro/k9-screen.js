// K9 through the screens: a new tank saved with three starting rows logs three Added entries; their ts must differ
// (so same-date order is fixed). REPO=<checkout> node k9-screen.js
const F = require("./fuzz.js");
(async () => {
  const S = new F.Session(4); S.log = []; await S.start(); S.silent = [];
  await S.tap(S.R.getElementById("firsttank"), "add"); S.fill(S.R.getElementById("ed_name"), "QT", "n");
  for (const [n, c] of [["Neon", "5"], ["Amano", "10"], ["Guppy", "3"]]) { await S.tap(S.q('[data-addrow="ls"]'), "row"); const r = S.qa("#rows_ls .erow").pop(); S.fill(r.querySelector(".r-name"), n, "n"); S.fill(r.querySelector(".r-count"), c, "c"); }
  console.log("Add tank QT with 3 rows:", (await S.tap(S.R.getElementById("edsave"), "save")).join(" | "));
  const es = S.snap().log.map((x) => JSON.parse(x.description));
  for (const e of es) console.log(`  ${e.type} ${e.what} ${e.count} ts=${e.ts} tankId=${e.tankId}`);
  const ok = new Set(es.map((e) => e.ts)).size === es.length && es.length === 3;
  console.log(ok ? "RESULT: ok, distinct ts" : "RESULT: FAIL"); process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
