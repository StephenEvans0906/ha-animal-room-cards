// ZR part A (screen fuzzer seed 12011, step 179; reproduced here through the screens): a tank holding two rows whose names
// differ only by a plural ("Guppies" and "Guppy", the second made by a Move) — renaming one of them in Edit Tank gives the
// other one its row id, so two rows share an id and the other row's own entries count on no row.
//   1. Tank A with Guppies 5; tank B with Guppy 8.
//   2. Move 1 Guppy B → A (A gets a row "Guppy" 1 next to Guppies 5).
//   3. Edit Tank A: rename Guppies → Otocinclus. Save.
// Expected: Otocinclus 5, Guppy 1, each with its own row id. Exit 1 while they share one.
// REPO=<checkout> node repro-guppy-rid.js [add | count | renameguppy | tankname]
//   add: also add a row Neon Tetra 5 in the same save, as the fuzzer did; count: only change Guppies' count to 6 instead;
//   renameguppy: rename the Guppy row (to Endler) instead; tankname: only rename the tank instead
const path = require("path"); const F = require("./fuzz.js");
(async () => {
  const S = new F.Session(2); S.log = []; await S.start(); S.silent = [];
  const tank = (n) => S.snap().tanks.map((x) => JSON.parse(x.description)).find((t) => t.name === n || (n === "A" && t.name === "A2"));
  const rows = (n) => JSON.stringify((tank(n).livestock || []).map((x) => [x.name, x.count, x.base && x.base.rid]));
  const addTank = async (name, rws) => { await S.home(); await S.tap(S.R.getElementById("firsttank") || S.R.getElementById("addtankbtn"), "add"); S.fill(S.R.getElementById("ed_name"), name, "n"); for (const [n, c] of rws) { await S.tap(S.q('[data-addrow="ls"]'), "row"); const r = S.qa("#rows_ls .erow").pop(); S.fill(r.querySelector(".r-name"), n, "n"); S.fill(r.querySelector(".r-count"), c, "c"); } const t = (await S.tap(S.R.getElementById("edsave"), "save")).join(" | "); S.env.now += 60000; return t; };
  const open = async (name) => { await S.home(); await S.tap(S.tiles().find((b) => b.querySelector(".tname").textContent.trim() === name), "open"); };
  console.log("1.", await addTank("A", [["Guppies", "5"]]), "|", await addTank("B", [["Guppy", "8"]]));
  await open("B"); await S.tap(S.R.getElementById("movebtn"), "move");
  const dest = S.R.getElementById("mv_dest"); S.pickOpt(dest, [...dest.options].find((o) => /\bA\b/.test(o.textContent) || o.value === "a").value);
  S.fill(S.R.getElementById("mv_count"), "1", "c");
  console.log("2. Move 1 Guppy B → A:", (await S.tap(S.R.getElementById("mvsave"), "save")).join(" | "), "→ A", rows("A")); S.env.now += 60000;
  await open("A"); await S.tap(S.R.getElementById("editbtn"), "edit tank");
  const er = S.qa("#rows_ls .erow"); const g = er.find((r) => r.querySelector(".r-name").value === "Guppies");
  console.log("   Edit Tank rows:", JSON.stringify(er.map((r) => [r.querySelector(".r-name").value, r.querySelector(".r-count").value, r.dataset.orig || (r.querySelector("[data-orig]") || {}).dataset && (r.querySelector("[data-orig]") || {}).dataset.orig])));
  const mode = process.argv[2] || "";
  if (mode === "count") S.fill(g.querySelector(".r-count"), "6", "count");
  else if (mode === "renameguppy") S.fill(er.find((r) => r.querySelector(".r-name").value === "Guppy").querySelector(".r-name"), "Endler", "rename");
  else if (mode === "tankname") S.fill(S.R.getElementById("ed_name"), "A2", "tank name");
  else S.fill(g.querySelector(".r-name"), "Otocinclus", "rename");
  if (process.argv[2] === "add") { await S.tap(S.q('[data-addrow="ls"]'), "row"); const r = S.qa("#rows_ls .erow").pop(); S.fill(r.querySelector(".r-name"), "Neon Tetra", "n"); S.fill(r.querySelector(".r-count"), "5", "c"); }
  console.log(`3. Edit Tank A (${process.argv[2] || "rename Guppies → Otocinclus"}):`, (await S.tap(S.R.getElementById("edsave"), "save")).join(" | "), "→ A", rows("A"));
  const ls = tank("A").livestock || [], rids = ls.map((x) => x.base && x.base.rid);
  // a later recount (the app runs it after a sync), and a Loss of the moved Guppy
  const FL = require(path.join(process.env.REPO || "/root/w/zr2wA", "app/www/fishlogic.js"));
  const rc = FL.fishRecount({ tanks: JSON.parse(S.env.files["fishroom/tanks.json"]), log: JSON.parse(S.env.files["fishroom/log.json"]), supplies: [], deleted: [] }, {}, {});
  console.log("   fish_recount:", JSON.stringify(rc.result.notes || []));
  await open(tank("A").name); S.pickOpt(S.R.getElementById("ev"), "loss"); await S.settle(); const sel = S.R.getElementById("f_what_sel"); if (sel) S.pickOpt(sel, "Guppy"); S.fill(S.R.getElementById("f_count"), "1", "c");
  console.log("4. Log Loss Guppy 1:", (await S.tap(S.R.getElementById("logbtn"), "log")).join(" | "), "→ A", rows("A"));
  const ok = new Set(rids).size === rids.length;
  console.log(ok ? "RESULT: ok, row ids distinct" : `RESULT: FAIL: two rows share row id ${rids.find((r, i) => rids.indexOf(r) !== i)}`);
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
