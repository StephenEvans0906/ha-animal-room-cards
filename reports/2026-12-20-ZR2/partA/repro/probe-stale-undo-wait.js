// ZR2 part A, ZR finding 7 follow-up: (a) a Move's Undo captured before Replace Everything, run after it (as a tap on a
// toast that stayed would) must do nothing; (b) an Undo already WAITING for its entries (they were gone) when
// Replace Everything brings them back must stop without removing them.
//   1. Tank A Neon 10, tank B. Export backup E0.
//   2. Move 4 Neon A → B (toast with Undo; its action is kept). Export backup E1 (has the Move).
//   3. Replace Everything with E0 (Move gone). (a) Run the kept Undo action.
//   4. (b) Start Undo of the Move's ids now (they are missing, so it waits 6 × 700 ms); 1 s in, Replace Everything with E1.
// Expected: (a) "That Undo Is Out Of Date…", nothing changes; (b) the Move stays (A 6, B 4). Exit 1 otherwise.
// REPO=<checkout> node probe-stale-undo-wait.js
const F = require("./fuzz.js"); const L = require("./lib.js");
const rng = (s) => { let a = s; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
(async () => {
  const S = new F.Session(5); S.log = []; await S.start(); S.silent = [];
  const acts = []; S.h.w.document.addEventListener("hass-notification", (e) => { if (e.detail && e.detail.action) acts.push(e.detail); });
  const rows = () => S.snap().tanks.map((x) => JSON.parse(x.description)).map((t) => `${t.name}: ${(t.livestock || []).map((x) => `${x.name} ${x.count}`).join(", ") || "-"}`).join(" | ");
  for (const [name, rws] of [["A", [["Neon", "10"]]], ["B", []]]) {
    await S.home(); await S.tap(S.R.getElementById("firsttank") || S.R.getElementById("addtankbtn"), "add"); S.fill(S.R.getElementById("ed_name"), name, "n");
    for (const [n, c] of rws) { await S.tap(S.q('[data-addrow="ls"]'), "row"); const r = S.qa("#rows_ls .erow").pop(); S.fill(r.querySelector(".r-name"), n, "n"); S.fill(r.querySelector(".r-count"), c, "c"); }
    await S.tap(S.R.getElementById("edsave"), "save"); S.env.now += 60000;
  }
  await F.A.export(S, rng(1)); const E0 = S.exports[S.exports.length - 1];
  console.log("1. Backup E0:", S.lastToast(), "→", rows());
  await S.home(); await S.tap(S.tiles().find((b) => b.querySelector(".tname").textContent.trim() === "A"), "open A");
  await S.tap(S.R.getElementById("movebtn"), "move");
  S.pickOpt(S.R.getElementById("mv_dest"), [...S.R.getElementById("mv_dest").options].map((o) => o.value).filter(Boolean)[0]);
  S.fill(S.R.getElementById("mv_count"), "4", "c");
  console.log("2. Move 4 Neon A → B:", (await S.tap(S.R.getElementById("mvsave"), "save")).join(" | "), "→", rows());
  const moveAct = acts[acts.length - 1];
  const ids = S.snap().log.map((x) => JSON.parse(x.description)).filter((d) => /Moved/.test(String(d.note || "")) || (d.extra && d.extra.move) || d.move).map((d) => d.id); console.log("   Move entry ids:", JSON.stringify(ids));
  S.env.now += 60000; await F.A.export(S, rng(2)); const E1 = S.exports[S.exports.length - 1];
  console.log("   Backup E1 (with the Move):", S.lastToast());
  S.exports = [E0]; await F.A.importBack(S, rng(3)); await S.settle();
  console.log("3. Replace Everything with E0 →", rows());
  let n0 = S.h.toasts.length; moveAct.action.action(); await L.tick(5000); await S.settle();
  const a = S.h.toasts.slice(n0).join(" | ");
  console.log("   (a) the kept Undo, run now:", a || "(no toast)", "→", rows());
  const okA = /Out Of Date/.test(a) && /A: Neon 10/.test(rows());
  const card = S.h.card(); n0 = S.h.toasts.length;
  const p = card._undo("todo.fish_log", ids).catch((e) => `threw ${e}`);
  await L.tick(1000);
  S.exports = [E1]; await F.A.importBack(S, rng(4)); await S.settle();
  console.log("4. (b) Undo of the Move waiting (ids gone); 1 s in, Replace Everything with E1 →", rows());
  const res = await p; await L.tick(500); await S.settle(); console.log("   same card element after import:", card === S.h.card(), "· connected:", card.isConnected);
  console.log("   the waiting Undo ended:", JSON.stringify(res), "·", S.h.toasts.slice(n0).join(" | "), "→", rows());
  const okB = /A: Neon 6 \| B: Neon 4/.test(rows());
  console.log(okA && okB ? "RESULT: ok" : `RESULT: FAIL${okA ? "" : " (a)"}${okB ? "" : " (b): the Move was removed"}`);
  process.exit(okA && okB ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
