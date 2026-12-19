// DATA: a new tank whose name is the id of an existing (renamed) tank: its livestock is logged on the OTHER tank.
// REPO=<checkout> node repro-addtank-wrongtank.js
const F = require("./fuzz.js");
(async () => {
  const S = new F.Session(1); S.log = []; await S.start(); S.silent = [];
  const tanks = () => S.snap().tanks.map((x) => JSON.parse(x.description));
  const addTank = async (name, rows) => {
    await S.home(); await S.tap(S.R.getElementById("firsttank") || S.R.getElementById("addtankbtn"), "add");
    S.fill(S.R.getElementById("ed_name"), name, "n");
    for (const [n, c] of rows) { await S.tap(S.q('[data-addrow="ls"]'), "row"); const r = S.qa("#rows_ls .erow").pop(); S.fill(r.querySelector(".r-name"), n, "n"); S.fill(r.querySelector(".r-count"), c, "c"); }
    return (await S.tap(S.R.getElementById("edsave"), "save")).join(" | ");
  };
  console.log("1. Add tank QT with Guppy 3:", await addTank("QT", [["Guppy", "3"]]));
  // rename it in Edit Tank
  await S.home(); await S.tap(S.tiles()[0], "open"); await S.tap(S.R.getElementById("editbtn"), "edit");
  S.fill(S.R.getElementById("ed_name"), "Old QT", "n");
  console.log("2. Rename it to Old QT:", (await S.tap(S.R.getElementById("edsave"), "save")).join(" | "));
  console.log("3. Add a new tank QT with Neon 5 and Amano 10:", await addTank("QT", [["Neon", "5"], ["Amano", "10"]]));
  for (const t of tanks()) console.log(`   tank "${t.name}" (id ${t.id}): ${(t.livestock || []).map((x) => `${x.name} ${x.count}`).join(", ") || "(no livestock)"}`);
  for (const it of S.snap().log) { const d = JSON.parse(it.description); console.log(`   log: ${it.summary} (tankId ${d.tankId})`); }
  const nw = tanks().find((t) => t.name === "QT"), old = tanks().find((t) => t.name === "Old QT");
  const bad = !(nw.livestock || []).some((x) => x.name === "Neon") && (old.livestock || []).some((x) => x.name === "Neon");
  console.log(bad ? "RESULT: BUG — the new tank QT has no livestock; Neon and Amano were added to Old QT" : "RESULT: ok");
  process.exit(bad ? 1 : 0);
})();
