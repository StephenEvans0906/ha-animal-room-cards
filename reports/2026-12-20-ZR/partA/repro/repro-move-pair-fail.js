// ZR part A, item 4: Delete and Undo of a Move go in one save (fish_log_remove pair: true). Here that one save fails
// (Capacitor Filesystem.writeFile throws, as with full storage) or the app is stopped inside it (the write never
// returns, then the app starts again from the files). Tried at every file write of that save, for Delete and for Undo.
// Checks: both halves of the Move are still there or both gone, the counts agree with them, and the toast says
// what happened. REPO=<checkout> node repro-move-pair-fail.js   (exit 1 on any half Move or wrong count)
const F = require("./fuzz.js"); const L = require("./lib.js");
async function one(how, mode, at) {
  const S = new F.Session(1); S.log = []; await S.start(); S.silent = [];
  const counts = () => { const o = {}; for (const t of S.snap().tanks.map((x) => JSON.parse(x.description))) o[t.name] = ((t.livestock || []).find((x) => x.name === "Neon") || {}).count; return o; };
  for (const [name, rws] of [["A", [["Neon", "10"]]], ["B", []]]) {
    await S.home(); await S.tap(S.R.getElementById("firsttank") || S.R.getElementById("addtankbtn"), "add"); S.fill(S.R.getElementById("ed_name"), name, "n");
    for (const [n, c] of rws) { await S.tap(S.q('[data-addrow="ls"]'), "row"); const r = S.qa("#rows_ls .erow").pop(); S.fill(r.querySelector(".r-name"), n, "n"); S.fill(r.querySelector(".r-count"), c, "c"); }
    await S.tap(S.R.getElementById("edsave"), "save");
  }
  await S.home(); await S.tap(S.tiles().find((b) => /A/.test(b.textContent) && !/B/.test(b.querySelector(".tname").textContent)), "open A");
  await S.tap(S.R.getElementById("movebtn"), "move");
  S.pickOpt(S.R.getElementById("mv_dest"), [...S.R.getElementById("mv_dest").options].map((o) => o.value).filter(Boolean)[0]);
  S.fill(S.R.getElementById("mv_count"), "4", "c");
  const mvToast = (await S.tap(S.R.getElementById("mvsave"), "save")).join(" | ");
  if (how === "delete") { await S.home(); await S.tap(S.tiles()[0], "open A"); }
  // arm: count the file writes from here; the at-th one fails (mode fail) or never returns (mode kill)
  const fsp = S.h.w.Capacitor.Plugins.Filesystem, orig = fsp.writeFile.bind(fsp); let n = 0; const writes = [];
  const calls = []; const c = S.h.card(), os = c._script.bind(c); c._script = (sv, d) => { calls.push(`${sv} ${JSON.stringify(d)}`); return os(sv, d); };
  fsp.writeFile = (o) => { n++; writes.push(o.path); if (n === at) return mode === "fail" ? Promise.reject(new Error("No space left on device")) : new Promise(() => {}); return orig(o); };
  if (how === "undo") S.h.$a("toastact").click();
  else {
    const out = S.snap().log.find((x) => /Moved Out/.test(x.summary));
    await S.tap(S.qa(".modal [data-del]").find((b) => b.dataset.del === out.uid), "arm"); S.env.now += 800;
    S.qa(".modal [data-del]").find((b) => b.dataset.del === out.uid).click();
  }
  await L.tick(120); await S.settle();
  const toast = S.lastToast(), live = counts(), liveLog = S.snap().log.map((x) => x.summary).filter((x) => /Moved/.test(x)).length;
  fsp.writeFile = orig;
  S.h.close(); S.h = await L.boot(S.env); await S.settle();
  const log = S.snap().log.map((x) => x.summary), moved = log.filter((x) => /Moved (In|Out)/.test(x)).length, after = counts();
  const ok = (moved === 2 && after.A === 6 && after.B === 4) || (moved === 0 && after.A === 10 && after.B == null);
  return { ok, line: `${how} ${mode} at write ${at} of ${n} (${writes.join(",")}): calls ${calls.map((x) => x.replace(/"id":"[^"]+",?/, "")).join(" ; ")} · toast "${toast}" · shown A ${live.A} B ${live.B} halves ${liveLog} · after restart A ${after.A} B ${after.B} halves ${moved} · ${ok ? "ok" : "HALF A MOVE / WRONG COUNT"}`, n, mvToast };
}
(async () => {
  let bad = 0;
  for (const how of ["delete", "undo"]) for (const mode of ["fail", "kill"]) {
    // find how many writes the save makes, then try each one
    const probe = await one(how, mode, 999); console.log(probe.line.replace(/at write 999/, "no fault,")); if (!probe.ok) bad++;
    for (let at = 1; at <= probe.n; at++) { const r = await one(how, mode, at); console.log(r.line); if (!r.ok) bad++; }
  }
  console.log(bad ? `RESULT: ${bad} runs left half a Move or a wrong count` : "RESULT: ok, every run kept both halves or neither");
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
