// DATA (unlikely timing): deleting one half of a Move (or Undo of a Move) is two saves, one per half. If the app is
// stopped between them (killed, phone off), the next start has half a Move: one tank's count changed back, the other's
// not. Here the app is "stopped" at the second save (that call never runs) and then started again from what was saved.
// REPO=<checkout> node repro-move-delete-kill.js [undo | fail | undo-fail]
const F = require("./fuzz.js"); const L = require("./lib.js");
(async () => {
  const viaUndo = /undo/.test(process.argv[2] || ""), failMode = /fail/.test(process.argv[2] || "");
  const S = new F.Session(1); S.log = []; await S.start(); S.silent = [];
  const rows = () => S.snap().tanks.map((x) => JSON.parse(x.description)).map((t) => `${t.name}: ${(t.livestock || []).map((x) => `${x.name} ${x.count}`).join(", ") || "-"}`).join(" | ");
  for (const [name, rws] of [["A", [["Neon", "10"]]], ["B", []]]) {
    await S.home(); await S.tap(S.R.getElementById("firsttank") || S.R.getElementById("addtankbtn"), "add"); S.fill(S.R.getElementById("ed_name"), name, "n");
    for (const [n, c] of rws) { await S.tap(S.q('[data-addrow="ls"]'), "row"); const r = S.qa("#rows_ls .erow").pop(); S.fill(r.querySelector(".r-name"), n, "n"); S.fill(r.querySelector(".r-count"), c, "c"); }
    await S.tap(S.R.getElementById("edsave"), "save");
  }
  await S.home(); await S.tap(S.tiles().find((b) => /A/.test(b.textContent) && !/B/.test(b.querySelector(".tname").textContent)), "open A");
  await S.tap(S.R.getElementById("movebtn"), "move");
  S.pickOpt(S.R.getElementById("mv_dest"), [...S.R.getElementById("mv_dest").options].map((o) => o.value).filter(Boolean)[0]);
  S.fill(S.R.getElementById("mv_count"), "4", "c");
  console.log("1. Move 4 Neon A → B:", (await S.tap(S.R.getElementById("mvsave"), "save")).join(" | "), "→", rows());
  // stop the app at the second save of the delete / undo
  const c = S.h.card(), orig = c._script.bind(c); let n = 0;
  // "fail": the second save fails (e.g. storage full) instead of the app stopping
  c._script = (sv, d) => { if (sv === "fish_log_remove" && ++n === 2) return failMode ? Promise.resolve({ ok: false, error: "Couldn't save on this phone: storage full" }) : new Promise(() => {}); return orig(sv, d); };
  if (viaUndo) { console.log("2. Tap Undo on the Move toast (the app stops before the second half is removed)"); S.h.$a("toastact").click(); }
  else {
    await S.home(); await S.tap(S.tiles()[0], "open A");
    const out = S.snap().log.find((x) => /Moved Out/.test(x.summary));
    await S.tap(S.qa(".modal [data-del]").find((b) => b.dataset.del === out.uid), "arm"); S.env.now += 800;
    console.log("2. Delete the Moved Out entry (the app stops before the other half is removed)");
    S.qa(".modal [data-del]").find((b) => b.dataset.del === out.uid).click();
  }
  await L.tick(80); await S.settle();
  if (failMode) console.log("   toast:", S.lastToast());
  S.h.close(); S.h = await L.boot(S.env); await S.settle();
  const log = S.snap().log.map((x) => x.summary);
  console.log("3. After starting the app again:", rows(), "· log:", JSON.stringify(log));
  const half = log.filter((x) => /Moved (In|Out)/.test(x)).length === 1;
  console.log(half ? "RESULT: half a Move is saved: " + log.filter((x) => /Moved/.test(x)).join("") : "RESULT: ok");
  process.exit(half ? 1 : 0);
})();
