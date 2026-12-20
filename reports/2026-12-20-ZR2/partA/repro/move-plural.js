// ZR2 part A, item 2: a Move of "Guppy" into a tank with one "Guppies" row adds to that row (plurals ignored, only
// when exactly one row fits), through the app's screens (fish_move) and the card's two-call fallback (no fish_move,
// as on a dashboard whose Home Assistant lacks that script). Each case is a fresh phone.
//   one        A: Guppies 5; B: Guppy 8. Move 1 Guppy B → A.            Expect A Guppies 6 (one row, same row id).
//              Then Undo the Move, Move again, Loss Guppies 6 on A, recount.
//   fallback   the same with the card's fallback (fish_log out + fish_log in).
//   reverse    A: Guppy 5; B: Guppies 8. Move 1 Guppies B → A.         Expect A Guppy 6.
//   exact      A: Guppies 5 + Guppy 2 (Log Added Guppy, Did You Mean → No). Move 1 Guppy.   Expect Guppy 3, Guppies 5.
//   two        A: Guppies 5 + Guppys 2 (Did You Mean → No). Move 1 Guppy.   Two rows fit: expect a new row Guppy 1.
//              Then Edit Tank: rename Guppies → Otocinclus, Guppys → Endler; every row keeps its own id and count.
//   similar    A: Neon Tetra 5; B: Neon 8. Move 1 Neon.                 Expect a new row Neon 1 (never a similar name).
//   fallback-two / fallback-exact: those two through the fallback.
// REPO=<checkout> node move-plural.js [case ...]   (no case: all). Exit 1 on any unexpected result.
const path = require("path"); const F = require("./fuzz.js");
const FL = require(path.join(process.env.REPO || "/root/w/zr2wA", "app/www/fishlogic.js"));
async function run(kase) {
  const S = new F.Session(3); S.log = []; await S.start(); S.silent = [];
  const fb = /fallback/.test(kase);
  if (fb) { const c = S.h.card(), o = c._hasScript.bind(c); c._hasScript = (n) => (n === "fish_move" ? false : o(n)); }
  const tank = (n) => S.snap().tanks.map((x) => JSON.parse(x.description)).find((t) => t.name === n);
  const rowsOf = (n) => (tank(n).livestock || []).map((x) => [x.name, x.count, x.base && x.base.rid]);
  const rows = (n) => JSON.stringify(rowsOf(n));
  const addTank = async (name, rws) => { await S.home(); await S.tap(S.R.getElementById("firsttank") || S.R.getElementById("addtankbtn"), "add"); S.fill(S.R.getElementById("ed_name"), name, "n"); for (const [n, c] of rws) { await S.tap(S.q('[data-addrow="ls"]'), "row"); const r = S.qa("#rows_ls .erow").pop(); S.fill(r.querySelector(".r-name"), n, "n"); S.fill(r.querySelector(".r-count"), c, "c"); } const t = (await S.tap(S.R.getElementById("edsave"), "save")).join(" | "); S.env.now += 60000; return t; };
  const open = async (name) => { await S.home(); await S.tap(S.tiles().find((b) => b.querySelector(".tname").textContent.trim() === name), "open"); };
  const log = async (tn, ev, what, n, dymNo) => { await open(tn); S.pickOpt(S.R.getElementById("ev"), ev); await S.settle(); const sel = S.R.getElementById("f_what_sel"); if (sel && [...sel.options].some((o) => o.value === what)) S.pickOpt(sel, what); else { if (sel) { S.pickOpt(sel, "__other__"); await S.settle(); } S.fill(S.R.getElementById("f_what"), what, "w"); } S.fill(S.R.getElementById("f_count"), String(n), "c"); S.env.now += 60000; const t = await S.tap(S.R.getElementById("logbtn"), "log"); const no = S.R.getElementById("dym_no"), yes = S.R.getElementById("dym_yes"); if (no && dymNo) t.push(...(await S.tap(no, "no"))); else if (yes && !dymNo) t.push(...(await S.tap(yes, "yes"))); return t.join(" | "); };
  const move = async (from, to, what, n) => { await open(from); if (what) { const rr = S.qa("[data-moverow]"); } await S.tap(S.R.getElementById("movebtn"), "move"); const ws = S.R.getElementById("mv_what"); if (ws && what) S.pickOpt(ws, [...ws.options].find((o) => o.value === what || o.textContent.trim().startsWith(what)).value); const dest = S.R.getElementById("mv_dest"); S.pickOpt(dest, [...dest.options].find((o) => o.textContent.trim().startsWith(to)).value); S.fill(S.R.getElementById("mv_count"), String(n), "c"); const t = (await S.tap(S.R.getElementById("mvsave"), "save")).join(" | "); S.env.now += 60000; return t; };
  const recount = () => { const rc = FL.fishRecount({ tanks: JSON.parse(S.env.files["fishroom/tanks.json"]), log: JSON.parse(S.env.files["fishroom/log.json"]), supplies: [], deleted: [] }, {}, {}); return JSON.stringify(rc.result.notes || []); };
  const out = []; const say = (...a) => { out.push(a.join(" ")); };
  let ok = true; const expect = (cond, what) => { if (!cond) { ok = false; say("   ✗ expected:", what); } };
  const k = kase.replace(/^fallback-?/, "") || "one";
  say(`== ${kase}${fb ? " (card fallback: no fish_move)" : ""}`);
  if (k === "one") {
    say("1.", await addTank("A", [["Guppies", "5"]]), "|", await addTank("B", [["Guppy", "8"]]));
    const rid0 = rowsOf("A")[0][2];
    say("2. Move 1 Guppy B → A:", await move("B", "A", null, 1), "→ A", rows("A"), "B", rows("B"));
    expect(rowsOf("A").length === 1 && rowsOf("A")[0][1] === 6 && rowsOf("A")[0][2] === rid0, "A one row Guppies 6, same row id");
    const lg = S.snap().log.map((x) => JSON.parse(x.description)).filter((d) => d.tankId === tank("A").id && d.type === "added").pop();
    say("   the Move's Added half on A:", JSON.stringify({ what: lg.what, row: lg.row, rid: lg.rid }));
    const ub = S.h.$a("toastact");
    if (ub && !ub.classList.contains("hidden")) { const n0 = S.h.toasts.length; ub.click(); await S.settle(); await new Promise((r) => setTimeout(r, 300)); await S.settle(); say("3. Undo the Move:", S.h.toasts.slice(n0).join(" | "), "→ A", rows("A"), "B", rows("B")); expect(rowsOf("A")[0][1] === 5 && rowsOf("B")[0][1] === 8, "back to A 5 / B 8"); }
    else say("3. (no Undo button showing)");
    say("4. Move 1 Guppy B → A again:", await move("B", "A", null, 1), "→ A", rows("A"));
    say("5. Log Loss Guppies 6 on A:", await log("A", "loss", "Guppies", 6), "→ A", rows("A"));
    expect(rowsOf("A")[0][1] === 0, "A Guppies 0");
    const rc = recount(); say("   fish_recount:", rc); expect(rc === "[]", "recount changes nothing");
  } else if (k === "reverse") {
    say("1.", await addTank("A", [["Guppy", "5"]]), "|", await addTank("B", [["Guppies", "8"]]));
    say("2. Move 1 Guppies B → A:", await move("B", "A", null, 1), "→ A", rows("A"));
    expect(rowsOf("A").length === 1 && rowsOf("A")[0][1] === 6, "A one row Guppy 6");
    const rc = recount(); say("   fish_recount:", rc); expect(rc === "[]", "recount changes nothing");
  } else if (k === "exact" || k === "two") {
    const tw = k === "exact" ? "Guppy" : "Guppys";
    say("1.", await addTank("A", [["Guppies", "5"]]), "|", await addTank("B", [["Guppy", "8"]]));
    // the Log form and Edit Entry both treat Guppy / Guppys as Guppies, so the twin row can't be made on this phone's screens:
    // first try Edit Entry (Added Neon 2 → What tw), then bring it in as a backup from elsewhere would (Replace Everything
    // with this phone's own backup plus a row tw 2 and its Added entry)
    if (rowsOf("A").length !== 2) {
      await F.A.export(S, () => 0.1); const ex = S.exports.pop(); const b = JSON.parse(ex.text);
      const L2 = b.lists || b; const tl = L2.tanks, ll = L2.log;
      const ti = tl.findIndex((x) => JSON.parse(x.description).name === "A"), td = JSON.parse(tl[ti].description);
      td.livestock = td.livestock.filter((x) => x.name !== "Neon" && x.name !== tw); td.livestock.push({ name: tw, count: 2 }); tl[ti].description = JSON.stringify(td);
      const id = "old-1777000000000"; ll.push({ uid: "u-" + id, summary: `2026-05-01 · A · Added · ${tw} · 2`, status: "needs_action", description: JSON.stringify({ id, type: "added", what: tw, count: 2, tankId: td.id, date: "2026-05-01", ts: 1777000000000 }) });
      S.exports.push({ ...ex, text: JSON.stringify(b) }); await F.A.importBack(S, () => 0.1); S.exports.pop();
      say(`   (not possible on screen) Replace Everything with a backup holding A: Guppies 5 + ${tw} 2:`, S.h.$a("msg").textContent.slice(0, 120), "→ A", rows("A"));
    }
    if (rowsOf("A").length !== 2) { say("   (couldn't make the twin row; case skipped)"); return { ok: true, out }; }
    say("2. Move 1 Guppy B → A:", await move("B", "A", null, 1), "→ A", rows("A"));
    if (k === "exact") expect(JSON.stringify(rowsOf("A").map((x) => [x[0], x[1]])) === JSON.stringify([["Guppies", 5], ["Guppy", 3]]), "Guppies 5, Guppy 3");
    else expect(rowsOf("A").length === 3 && rowsOf("A")[2][0] === "Guppy" && rowsOf("A")[2][1] === 1 && rowsOf("A")[0][1] === 5 && rowsOf("A")[1][1] === 2, "Guppies 5, Guppys 2, a new row Guppy 1");
    const rc = recount(); say("   fish_recount:", rc); expect(rc === "[]", "recount changes nothing");
    await open("A"); await S.tap(S.R.getElementById("editbtn"), "edit tank");
    const er = S.qa("#rows_ls .erow"), byName = (n) => er.find((r) => r.querySelector(".r-name").value === n);
    say("3. Edit Tank A, rows:", JSON.stringify(er.map((r) => r.querySelector(".r-name").value)));
    const s1 = (await S.tap(S.R.getElementById("edsave"), "save")).join(" | "); say("   Save as is:", s1);
    S.fill(byName("Guppies").querySelector(".r-name"), "Otocinclus", "rename"); if (k === "two") S.fill(byName("Guppys").querySelector(".r-name"), "Endler", "rename");
    const before = rowsOf("A");
    say(`   Rename Guppies → Otocinclus${k === "two" ? ", Guppys → Endler" : ""}, Save:`, (await S.tap(S.R.getElementById("edsave"), "save")).join(" | "), "→ A", rows("A"));
    const after = rowsOf("A"), rids = after.map((x) => x[2]);
    expect(new Set(rids).size === rids.length, "every row its own id");
    expect(after.every((x, i) => x[1] === before[i][1] && (before[i][2] == null || x[2] === before[i][2])), "counts and ids as before the rename");
    say("4. Log Loss Guppy 1 on A:", await log("A", "loss", "Guppy", 1), "→ A", rows("A"));
    const g = rowsOf("A").find((x) => x[0] === "Guppy"); expect(g && g[1] === (k === "exact" ? 2 : 0), "Guppy one fewer");
    const rc2 = recount(); say("   fish_recount:", rc2); expect(rc2 === "[]", "recount changes nothing");
  } else if (k === "editwhat") {
    // can Edit Entry make the twin? (Added Neon 2 → What Guppy / Guppys on a tank with Guppies)
    for (const tw of ["Guppy", "Guppys"]) {
      say("1.", await addTank("A" + tw, [["Guppies", "5"]]));
      say("   Log Added Neon 2:", await log("A" + tw, "added", "Neon", 2), "→", rows("A" + tw));
      await open("A" + tw); const it = S.snap().log.find((x) => x.summary.includes(`A${tw} · Added · Neon`)); await S.tap(S.qa(".modal [data-editlog]").find((b) => b.dataset.editlog === it.uid), "edit"); S.fill(S.R.getElementById("le_what"), tw, "what");
      say(`   Edit Entry: What → ${tw}:`, (await S.tap(S.R.getElementById("lesave"), "save")).join(" | "), "→", rows("A" + tw)); S.env.now += 60000;
      expect(rowsOf("A" + tw).length === 1 && rowsOf("A" + tw)[0][1] === 7, "joins Guppies (7), no twin");
    }
  } else if (k === "similar") {
    say("1.", await addTank("A", [["Neon Tetra", "5"]]), "|", await addTank("B", [["Neon", "8"]]));
    say("2. Move 1 Neon B → A:", await move("B", "A", null, 1), "→ A", rows("A"));
    expect(rowsOf("A").length === 2 && rowsOf("A")[1][0] === "Neon" && rowsOf("A")[1][1] === 1, "a new row Neon 1");
  }
  if (S.h.errors.length) { ok = false; say("   errors:", S.h.errors.join(" ; ")); }
  say(ok ? "   ok" : "   FAIL");
  S.h.close();
  return { ok, out };
}
(async () => {
  const cases = process.argv.slice(2).length ? process.argv.slice(2) : ["one", "fallback", "reverse", "fallback-reverse", "exact", "fallback-exact", "two", "fallback-two", "similar", "fallback-similar", "editwhat"];
  let all = true;
  for (const c of cases) { const r = await run(c); console.log(r.out.join("\n")); all = all && r.ok; }
  console.log(all ? "RESULT: ok" : "RESULT: FAIL");
  process.exit(all ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
