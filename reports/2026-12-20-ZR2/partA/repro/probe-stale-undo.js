// ZR part A (screen fuzzer seed 14000, step 172): the Undo on a toast from before Replace Everything. Is it still offered
// after the import, and what does tapping it do (it waits up to ~4 s for the entries, so it can land after Undo Last Import)?
// REPO=<checkout> node probe-stale-undo.js [undoimport]
const F = require("./fuzz.js"); const L = require("./lib.js");
const rng = (s) => { let a = s; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
(async () => {
  const S = new F.Session(5); S.log = []; await S.start(); S.silent = [];
  const rows = () => S.snap().tanks.map((x) => JSON.parse(x.description)).map((t) => `${t.name}: ${(t.livestock || []).map((x) => `${x.name} ${x.count}`).join(", ") || "-"}`).join(" | ");
  for (const [name, rws] of [["A", [["Neon", "10"]]], ["B", []]]) {
    await S.home(); await S.tap(S.R.getElementById("firsttank") || S.R.getElementById("addtankbtn"), "add"); S.fill(S.R.getElementById("ed_name"), name, "n");
    for (const [n, c] of rws) { await S.tap(S.q('[data-addrow="ls"]'), "row"); const r = S.qa("#rows_ls .erow").pop(); S.fill(r.querySelector(".r-name"), n, "n"); S.fill(r.querySelector(".r-count"), c, "c"); }
    await S.tap(S.R.getElementById("edsave"), "save");
  }
  await F.A.export(S, rng(1)); console.log("1. Backup exported:", S.lastToast(), "→", rows());
  await S.home(); await S.tap(S.tiles().find((b) => b.querySelector(".tname").textContent.trim() === "A"), "open A");
  await S.tap(S.R.getElementById("movebtn"), "move");
  S.pickOpt(S.R.getElementById("mv_dest"), [...S.R.getElementById("mv_dest").options].map((o) => o.value).filter(Boolean)[0]);
  S.fill(S.R.getElementById("mv_count"), "4", "c");
  console.log("2. Move 4 Neon A → B:", (await S.tap(S.R.getElementById("mvsave"), "save")).join(" | "), "→", rows());
  await F.A.importBack(S, rng(2)); await S.settle();
  const b = S.h.$a("toastact"), tt = S.h.$a("toast");
  console.log("3. Phone Data → Replace Everything with that backup → ", rows(), `· toast: "${S.h.$a("toasttext").textContent}" (${tt.classList.contains("hidden") ? "hidden" : "showing"}), Undo button ${b.classList.contains("hidden") ? "hidden" : "SHOWN"}`);
  if (b.classList.contains("hidden") || tt.classList.contains("hidden")) { console.log("RESULT: ok, no stale Undo"); process.exit(0); }
  const n0 = S.h.toasts.length; b.click(); await L.tick(300);
  console.log("4. Tap that Undo:", S.h.toasts.slice(n0).join(" | ") || "(nothing yet)");
  if (process.argv[2] === "undoimport") { await F.A.undoImport(S, rng(3)); console.log("5. Undo Last Import:", S.lastToast(), "→", rows()); }
  await L.tick(5000); await S.settle();
  console.log("   5 s later:", S.h.toasts.slice(n0).join(" | "), "→", rows(), "· log:", JSON.stringify(S.snap().log.map((x) => x.summary)));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
