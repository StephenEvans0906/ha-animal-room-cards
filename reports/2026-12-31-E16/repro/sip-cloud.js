// E16 Siphon: two phones, one Google Drive (pretend), through Phone Data's Cloud Backup card (app.js fbShow / fbChoose /
// fbList / fbPickCopy) and the import preview (Replace Everything, #pgo), as cork-cloud.js and leaf-cloud.js do:
//   1. A (Pro): five tanks made through the app's own screens (sip-make.js), a photo, Phone Reminders on → Back Up To
//      Google Drive (one file)
//   2. B, new and empty, notifications never asked → Restore From A Backup → 📄 Backup File → the copy → Import
//   3. both phones keep going on the one file: B logs and backs up, then A logs and backs up
//   4. folder mode, B's clock 3 hours behind: which copy is Newest
//   5. a restore onto a phone with data: what the preview says against what is lost
//   REPO=<checkout> node sip-cloud.js   (output OUT/out/sip-cloud.txt)
const path = require("path"), fs = require("fs");
const L = require("./sip-lib.js"), M = require("./sip-make.js");
const { J, P, tick } = L;
const { mkCloud, phonePlugin, DRIVE_FILE, DRIVE_TREE } = require("./cloud-lib.js");
const FB = require(path.join(L.REPO, "app/www/drivebackup.js"));
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say("      " + String(extra)); } return ok; };
const FILE = DRIVE_FILE("Siphon Backup.json");
const recs = (files, n) => P(files[`fishroom/${n}.json`] || "[]").map((x) => { let d = {}; try { d = P(x.description); } catch (e) {} return { s: x.summary, d }; });
const names = (h) => recs(h.files, "tanks").map((x) => x.s).sort();
const logN = (h) => recs(h.files, "log").length;
const fileTanks = (cloud) => { try { return JSON.parse(cloud.files.get(FILE.uri)).lists.tanks.map((x) => x.summary).sort(); } catch (e) { return []; } };
const closeAll = async (h) => { const c = h.card(); Object.assign(c._state, { open: null, modal: null, editing: null, editLog: null }); await c._render(); await tick(40); };
const wc = async (h, tank, pct = "30") => { await closeAll(h); L.openTank(h, tank); await tick(100); L.clickSel(h, `[data-wc="${pct}"]`); await tick(300); await closeAll(h); };
const data = (h) => { h.$a("dataopen") && h.$a("dataopen").click(); };
async function restoreFromCloud(h, mode) {
  data(h); await tick(150);
  h.$a("fbk_restore").click(); await tick(300);
  const b = h.$a(mode === "file" ? "fbk_rfile" : "fbk_rfolder"); if (!b) return { copies: [], detail: "(no Where button) " + (h.$a("fbk_list") || {}).textContent };
  b.click(); await tick(900);
  const copies = [...h.w.document.querySelectorAll("#fbk_list button.copy")].map((x) => x.textContent.replace(/\s+/g, " ").trim());
  const c = h.w.document.querySelector("#fbk_list button.copy"); if (!c) return { copies, detail: "(no copy) " + (h.$a("fbk_list") || {}).textContent };
  c.click(); await tick(700);
  const detail = `${h.$a("pgo").textContent}: ${h.$a("p_detail").textContent}`;
  h.$a("pgo").click(); await tick(1500);
  return { copies, detail, msg: (h.$a("msg") || {}).textContent || "" };
}
(async () => {
  say(`Commit: ${require("child_process").execFileSync("git", ["-C", L.REPO, "rev-parse", "--short=8", "HEAD"]).toString().trim()}  TZ=${process.env.TZ}`);
  const cloud = mkCloud();
  let tA = Date.parse("2026-12-20T09:00:00"), tB = tA;
  const pA = phonePlugin(cloud, { kit: FB, now: () => tA, tag: "A", filePick: FILE });
  const A = await L.boot({ read: L.newReader(), label: "A", plugins: { SiphonBackup: pA } });
  const miss = await M.makeOld(A, { say: () => {} });
  check(!miss.length, `A made its data through its screens (${names(A).length} tanks, ${logN(A)} log)`, miss.join("; "));
  L.setClock("2026-12-20T09:00:00");
  if (A.$a("remtoggle")) { A.$a("remtoggle").click(); await tick(400); }
  say(`   A's reminders: ${A.w.localStorage.getItem("fishroom/pref.reminders")}`);
  data(A); await tick(150); A.$a("fbk_drive").click(); await tick(1500);
  check(fileTanks(cloud).length === 5, `#### 1. A backed up to the Drive file (${A.toasts.slice(-1)}; ${fileTanks(cloud).length} tanks)`);
  const photosA = (await L.photosOf(A)).length;

  tB = Date.parse("2026-12-21T19:00:00"); L.setClock("2026-12-21T19:00:00");
  const pB = phonePlugin(cloud, { kit: FB, now: () => tB, tag: "B", filePick: FILE });
  const B = await L.boot({ read: L.newReader(), label: "B", plugins: { SiphonBackup: pB }, perm: "prompt" });
  say(`\n#### 2. B (new, empty, notifications never asked)`);
  const r2 = await restoreFromCloud(B, "file");
  say(`   copies: ${r2.copies.join(" | ")}\n   preview: "${r2.detail}"\n   says: "${r2.msg.slice(0, 200)}"`);
  check(J(names(B)) === J(names(A)) && logN(B) === logN(A), `B has A's tanks and log (${names(B).length} tanks, ${logN(B)} log)`);
  const photosB = (await L.photosOf(B)).length;
  check(photosB === photosA, `B has A's photos (${photosB} of ${photosA})`);
  check(!pB.st.hold, `the hold ended (hold=${pB.st.hold})`);
  const remB = P(B.w.localStorage.getItem("fishroom/pref.reminders") || "{}");
  const remTxt = ((B.$a("remcard") || B.$a("remstate") || {}).textContent || "").replace(/\s+/g, " ").trim();
  const warn = B.toasts.filter((x) => /notif|block|remind/i.test(x));
  say(`   B's reminders after the restore: ${J(remB)}; asked ${B.notif.asked}; permission "${B.notif.perm}"; ${B.notif.pending.size} pending; toasts: ${warn.join(" | ") || "(none)"}`);
  check(!remB.on || B.notif.asked > 0 || warn.length > 0, "Rule 0 for E12 #1: Siphon's restore asks for notifications or says reminders can't arrive", `reminders On, never asked, nothing said`);

  say(`\n#### 3. Both phones keep using the one Drive file`);
  L.setClock("2026-12-21T19:30:00"); tB += 1800000;
  await closeAll(B); L.click(B, B.$("firsttank") ? "firsttank" : "addtankbtn"); await tick(120); if (B.$("wcq7")) L.click(B, "wcq7"); L.set(B, "ed_name", "Bowl Added On B"); L.set(B, "ed_volume", "5"); L.click(B, "edsave"); await tick(450); await closeAll(B);
  data(B); await tick(100); B.$a("fbk_now").click(); await tick(1500);
  say(`   B: Back Up Now → "${B.toasts.slice(-1)}"; file: ${fileTanks(cloud).length} tanks (${fileTanks(cloud).filter((n) => /Bowl/.test(n)).join("") || "no Bowl"})`);
  L.setClock("2026-12-22T08:00:00"); tA = Date.parse("2026-12-22T08:00:00");
  await wc(A, "Nano 12");
  data(A); await tick(100);
  say(`   A's card before its backup: "${(A.$a("fbk_title") || A.$a("fbk") || {}).textContent ? (A.$a("fbk_title") || A.$a("fbk")).textContent.replace(/\s+/g, " ").trim().slice(0, 200) : "?"}"`);
  A.$a("fbk_now").click(); await tick(1500);
  say(`   A: Back Up Now → "${A.toasts.slice(-1)}"; file: ${fileTanks(cloud).length} tanks; writes: ${cloud.writes.map((w) => w.by).join(" → ")}`);
  check(fileTanks(cloud).some((n) => /Bowl/.test(n)), "the Drive file still holds B's new tank after A's backup", `file: ${fileTanks(cloud).join(", ")}`);
  check(A.toasts.concat(B.toasts).some((x) => /another phone|other phone/i.test(x)), "either keeper is told two phones write the one file", "nothing says so");

  say(`\n#### 4. Folder mode, B's clock 3 hours behind`);
  const cloud2 = mkCloud(); let a2 = Date.parse("2026-12-23T20:00:00"), b2 = a2 - 3 * 3600000;
  const qA = phonePlugin(cloud2, { kit: FB, now: () => a2, tag: "A", pick: DRIVE_TREE });
  L.setClock("2026-12-23T20:00:00");
  const A2 = await L.boot({ read: L.newReader(), label: "A2", plugins: { SiphonBackup: qA }, files: { ...Object.fromEntries(Object.entries(A.files).filter(([k]) => /fishroom\/(tanks|log|supplies|deleted)\.json/.test(k))) } });
  data(A2); await tick(100); A2.$a("fbk_folder").click(); await tick(1500);
  const qB = phonePlugin(cloud2, { kit: FB, now: () => b2, tag: "B", pick: DRIVE_TREE });
  const B2 = await L.boot({ read: L.newReader(), label: "B2", plugins: { SiphonBackup: qB } });
  await restoreFromCloud(B2, "folder");
  a2 += 1800000; b2 += 1800000; L.setClock("2026-12-23T20:30:00");
  await wc(B2, "Nano 12"); data(B2); await tick(100); B2.$a("fbk_now").click(); await tick(1500);
  const qD = phonePlugin(cloud2, { kit: FB, now: () => a2, tag: "D", pick: DRIVE_TREE });
  const D = await L.boot({ read: L.newReader(), label: "D", plugins: { SiphonBackup: qD } });
  data(D); await tick(100); D.$a("fbk_restore").click(); await tick(200); D.$a("fbk_rfolder").click(); await tick(1200);
  const list = [...D.w.document.querySelectorAll("#fbk_list button.copy")].map((x) => x.textContent.replace(/\s+/g, " ").trim());
  say(`   folder: ${[...[...cloud2.trees.values()][0].keys()].join(", ")}\n   a new phone lists: ${list.join(" | ")}`);
  const nB = logN(B2);
  check(/Newest/.test(list[0] || "") && new RegExp(`${nB} Log Entr`).test(list[0] || ""), `the copy marked Newest is the one made last (B's, ${nB} log entries)`, `first: "${list[0]}"`);

  say(`\n#### 5. Restore onto a phone that already has data`);
  const pE = phonePlugin(cloud, { kit: FB, now: () => tA, tag: "E", filePick: FILE });
  const E = await L.boot({ read: L.newReader(), label: "E", plugins: { SiphonBackup: pE } });
  await closeAll(E); L.click(E, E.$("firsttank") ? "firsttank" : "addtankbtn"); await tick(120); if (E.$("wcq7")) L.click(E, "wcq7"); L.set(E, "ed_name", "Only On E"); L.set(E, "ed_volume", "10"); L.click(E, "edsave"); await tick(450);
  await wc(E, "Only On E");
  const sup0 = recs(E.files, "supplies").length;
  const r5 = await restoreFromCloud(E, "file");
  say(`   preview: "${r5.detail}"\n   after: ${names(E).length} tanks, ${logN(E)} log; "${r5.msg.slice(0, 160)}"`);
  check(/1 tank and 1 log entry|1 tank and \d+ log/.test(r5.detail), "the preview names the tank and log entry only on this phone");
  out.push(`\n${fails.length} FAIL`);
  fs.mkdirSync(path.join(__dirname, "../out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "../out/sip-cloud.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); out.push("CRASH " + (e && e.stack)); fs.writeFileSync(path.join(__dirname, "../out/sip-cloud.txt"), out.join("\n") + "\n"); process.exit(1); });
