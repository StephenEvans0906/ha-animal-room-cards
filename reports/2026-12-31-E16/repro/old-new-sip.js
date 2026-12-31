// E16 Siphon: an older app reading a newer backup, and back. Phone M (main) makes five tanks through its own screens
// (sip-make.js), then main's newer things through its own scripts: a job with On These Days and a Just Once job
// (fish_tank_update jobs), a timed water test, a Loss with a cause, Maintenance Days, Phone Reminders on. Export → Full
// Backup (the card's own _exportData). For each store build: a new phone on it restores the file (Restore A Backup →
// Import File → Import), Edit Tank with no change on every tank and Water Change Every on one, a water change; its Full
// Backup is restored on a new main phone. What survives? And the old build's own backup on main.
//   REPO=<main> OLDS=<dir>,<dir> node old-new-sip.js   (default OUT/old-25463a7 (Play 1.0.12), OUT/old-0fb5573e (iPhone 1.0.4))
const path = require("path"), fs = require("fs");
const L = require("./sip-lib.js"), M = require("./sip-make.js");
const { J, P, tick } = L;
const OUT = path.resolve(__dirname, "..");
const OLDS = (process.env.OLDS || ["old-25463a7", "old-0fb5573e"].map((x) => path.join(OUT, x)).join(",")).split(",");
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say(String(extra).split("\n").slice(0, 16).map((x) => "      " + x).join("\n")); } return ok; };
const commit = (root) => { try { return require("child_process").execFileSync("git", ["-C", root, "rev-parse", "--short=8", "HEAD"]).toString().trim(); } catch (e) { return "?"; } };
const LISTS = ["tanks", "log", "supplies"];
const recs = (f, n) => P(f[`fishroom/${n}.json`] || "[]").map((x) => { let d = {}; try { d = P(x.description); } catch (e) {} return { s: x.summary, st: x.status, d }; });
const diff = (a, b) => { const r = []; for (const n of LISTS) { const A = recs(a, n), B = new Map(recs(b, n).map((x) => [String(x.d.id || x.s), x])); for (const x of A) { const k = String(x.d.id || x.s), y = B.get(k); if (!y) r.push(`${n} ${x.s} gone`); else if (J(x.d) !== J(y.d) || x.s !== y.s) r.push(`${n} ${x.s}: ${J(x.d).slice(0, 300)}\n   -> ${J(y.d).slice(0, 300)}`); B.delete(k); } for (const y of B.values()) r.push(`${n} new: ${y.s}`); } return r; };
const closeAll = async (h) => { const c = h.card(); Object.assign(c._state, { open: null, modal: null, editing: null, editLog: null }); await c._render(); await tick(40); };
async function call(h, service, data) { const r = await h.card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }); await tick(40); return r && r.response; }
async function restoreText(h, text) { h.$a("dataopen") && h.$a("dataopen").click(); await tick(100); L.pickBackupFile(h, "siphon-backup.json", text); await tick(500); const pre = `${(h.$a("pgo") || {}).textContent}: ${(h.$a("p_detail") || {}).textContent}`; h.$a("pgo") && h.$a("pgo").click(); await tick(1500); return { pre, msg: ((h.$a("msg") || {}).textContent || "").slice(0, 200) }; }
const exportText = (h) => { const r = h.card()._exportData("backup"); return r && r.text; };
(async () => {
  say(`Main ${commit(L.REPO)}  TZ=${process.env.TZ}`);
  const A = await L.boot({ read: L.newReader(), label: "main" });
  const miss = await M.makeOld(A, { say: () => {} });
  say(`main made its data (${recs(A.files, "tanks").length} tanks, ${recs(A.files, "log").length} log${miss.length ? `; skipped: ${miss.join("; ")}` : ""})`);
  L.setClock("2026-12-20T10:00:00");
  const tid = (n) => recs(A.files, "tanks").find((x) => x.s === n).d.id;
  say(`   jobs: ${J(await call(A, "fish_tank_update", { tank: tid("Community 75"), changes: { jobs: [{ id: "j-glass", name: "Scrape Glass", every: 2, unit: "d", start: "2026-12-14", weekdays: [1, 4] }, { id: "j-once", name: "Rescape", once: true, start: "2026-12-30" }] } })).slice(0, 80)}`);
  say(`   timed test: ${J(await call(A, "fish_log", { tank: tid("Community 75"), type: "test", date: "2026-12-20", extra: { p_no3: 15, p_ph: 6.9, time: "07:45" } })).slice(0, 80)}`);
  say(`   loss: ${J(await call(A, "fish_log", { tank: tid("Nano 12"), type: "loss", what: "Betta", count: 1, date: "2026-12-19", extra: { cause: "jumped" } })).slice(0, 80)}`);
  if (A.$a("remtoggle")) { A.$a("remtoggle").click(); await tick(300); }
  await closeAll(A);
  const F0 = { ...A.files }, text = exportText(A);
  const doc = P(text);
  say(`main's Full Backup: keys ${Object.keys(doc).join(", ")}; ${doc.lists.tanks.length} tanks, ${doc.lists.log.length} log; remind ${J(doc.remind)}`);
  for (const root of OLDS) {
    const tag = `${path.basename(root)} (${commit(root)})`;
    say(`\n#### ${tag}: restores main's Full Backup`);
    L.setClock("2026-12-21T09:00:00");
    const O = await L.boot({ read: L.dirReader(root), label: tag });
    const r = await restoreText(O, text);
    say(`   preview: "${r.pre}"\n   says: "${r.msg}"`);
    const d1 = diff(F0, O.files);
    check(!d1.length, `${tag}: every tank and entry comes in byte for byte`, d1.join("\n"));
    check(!O.errors.length, `${tag}: no page error`, O.errors.join("\n"));
    for (const n of recs(O.files, "tanks").map((x) => x.s)) {
      await closeAll(O); L.openTank(O, n); await tick(100);
      await L.act(O, `old: Edit Tank ${n}${n === "Nano 12" ? " (Water Change Every → 5)" : " (no change)"}`, async () => { L.click(O, "editbtn"); await tick(150); if (n === "Nano 12") L.set(O, "ed_wcDays", "5"); L.click(O, "edsave"); }, { wait: 450 });
    }
    await closeAll(O); L.openTank(O, "Community 75"); await tick(100); await L.act(O, "old: Community 75 💧 30%", () => L.clickSel(O, '[data-wc="30"]'), { wait: 350 }); await closeAll(O);
    const rewrote = diff(O.files, d1.length ? O.files : F0).length;
    const back = exportText(O);
    L.setClock("2026-12-21T12:00:00");
    const N = await L.boot({ read: L.newReader(), label: "main again" });
    const r2 = await restoreText(N, back);
    say(`   main restores the old build's backup: "${r2.msg.slice(0, 120)}"`);
    const lost = [];
    for (const x of recs(F0, "tanks")) { const y = recs(N.files, "tanks").find((z) => z.d.id === x.d.id); if (!y) { lost.push(`${x.s} gone`); continue; } for (const k of Object.keys(x.d)) if (!["updated", "v", "wcDays", "lastWc", "fat"].includes(k) && J(x.d[k]) !== J(y.d[k])) lost.push(`${x.s}.${k}: ${J(x.d[k]).slice(0, 90)} -> ${J(y.d[k]).slice(0, 90)}`); }
    for (const l of ["log", "supplies"]) { const ids = new Map(recs(N.files, l).map((x) => [x.d.id, x])); for (const x of recs(F0, l)) { const y = ids.get(x.d.id); if (!y) lost.push(`${l} ${x.s} gone`); else if (J(x.d) !== J(y.d)) lost.push(`${l} ${x.s}: ${J(x.d).slice(0, 120)} -> ${J(y.d).slice(0, 120)}`); } }
    check(!lost.length, `${tag} → main: nothing main wrote is lost (jobs, On These Days, the timed test, the loss's cause, every entry)`, lost.join("\n"));
    check(+((recs(N.files, "tanks").find((x) => x.s === "Nano 12") || { d: {} }).d.wcDays) === 5, `${tag} → main: the old build's own edit is there (Nano 12 every 5)`);
    const remN = P(N.w.localStorage.getItem("fishroom/pref.reminders") || "{}");
    say(`   Phone Reminders after the round trip: ${J(remN)}`);
    // the old build's own data → main
    L.setClock("2026-12-20T09:00:00");
    const O2 = await L.boot({ read: L.dirReader(root), label: tag + " own" });
    await M.makeOld(O2, { say: () => {} });
    const F2 = { ...O2.files }, b2 = exportText(O2);
    const N2 = await L.boot({ read: L.newReader(), label: "main 2" });
    const r3 = await restoreText(N2, b2);
    const d3 = diff(F2, N2.files);
    check(!d3.length, `${tag}'s own Full Backup restores into main byte for byte ("${r3.msg.slice(0, 80)}")`, d3.join("\n"));
    for (const x of [O, N, O2, N2]) x.w.close();
  }
  out.push(`\n${fails.length} FAIL`);
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true });
  fs.writeFileSync(path.join(OUT, "out/old-new-sip.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); out.push("CRASH " + (e && e.stack)); fs.writeFileSync(path.join(OUT, "out/old-new-sip.txt"), out.join("\n") + "\n"); process.exit(1); });
