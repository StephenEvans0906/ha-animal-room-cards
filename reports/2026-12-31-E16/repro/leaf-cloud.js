// E16 Leaflitter: two phones, one Google Drive (pretend), as cork-cloud.js does for Corkbark, through the app's own
// More → Cloud Backup sheet (apps/shared/cloudui.js) and its Restore sheet (Replace Everything, #rgo):
//   1. A (Pro test build, nightly reminder on, 3 colonies, a few log lines) → Back Up To Google Drive (one file)
//   2. B, new and empty, notifications never asked → Restore From A Backup → 📄 Backup File → the copy → Replace Everything
//   3. both phones keep going on the one file: B adds a colony and backs up, then A logs and backs up
//   4. folder mode, B's clock 3 hours behind: which copy is Newest
//   5. a restore onto a phone with data: what the sheet says against what is lost
//   REPO=<checkout> node leaf-cloud.js   (output OUT/out/leaf-cloud.txt)
const path = require("path"), fs = require("fs");
const REPO = path.resolve(process.env.REPO || "/root/w/e16w");
process.env.TZ = process.env.TZ || "America/Phoenix";
const IB = require(path.join(REPO, "test/iso-boot.js"));
const { mkLN } = require("./cork-lib.js");
const { mkCloud, phonePlugin, DRIVE_FILE, DRIVE_TREE } = require("./cloud-lib.js");
const FB = require(path.join(REPO, "app/www/drivebackup.js"));
const K = FB.forApp({ prefix: "leaflitter", app: "Leaflitter" });
const J = JSON.stringify, tick = IB.tick;
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say("      " + String(extra)); } return ok; };
const FILE = DRIVE_FILE("Leaflitter Backup.json");
async function phone(now, plugin, o = {}) {
  const ln = mkLN(o.perm || "granted");
  const h = await IB.boot({ now, freeColonies: 50, files: o.files || {}, ls: o.ls || null, setup: (w) => { w.Capacitor.Plugins.RoomBackup = plugin; w.Capacitor.Plugins.LocalNotifications = ln; } });
  h.ln = ln; h.toastAll = [];
  const tm = h.w.document.getElementById("toastmsg");
  if (tm) new h.w.MutationObserver(() => { const m = tm.textContent; if (m && h.toastAll[h.toastAll.length - 1] !== m) h.toastAll.push(m); }).observe(tm, { childList: true, characterData: true, subtree: true });
  const CB = h.w.IsoApp.cloud(); if (CB) { await CB.start(); await tick(80); }
  h.names = () => h.bins().map((b) => b.name).sort();
  h.logN = () => h.lists().log.length;
  h.addBin = async (name, count) => { for (let i = 0; i < 3 && h.$("#close"); i++) await h.click("#close"); await h.tab("colonies"); const b = h.$("#addbtn") || h.$('[data-act="add"]'); await h.click(b, 80); h.type("#newname", name); h.type("#newcount", String(count)); await h.click("#addgo", 150); };
  h.log = async (sp, ev, extra = {}) => h.card._script("isopod_log", { species: sp, event: ev, ...extra });
  h.cloudOpen = async () => { h.w.IsoApp.closeSheet && h.w.IsoApp.closeSheet(); await tick(40); await h.tab("more"); await tick(60); const row = h.$('[data-app="cloud"]') || h.w.document.querySelector('[data-app="cloud"]'); if (row) await h.click(row, 120); else throw new Error("no Cloud Backup row on More"); };
  h.cb = async (k, ms = 400) => { const el = h.w.document.querySelector(`#sheetbody [data-cb="${k}"]`) || h.w.document.querySelector(`[data-cb="${k}"]`); if (!el) throw new Error(`no [data-cb=${k}]: ${[...h.w.document.querySelectorAll("[data-cb]")].map((b) => b.dataset.cb).join(",")}`); el.click(); await tick(ms); };
  h.cardText = () => { const c = h.w.document.querySelector("#cbk"); return c ? c.textContent.replace(/\s+/g, " ").trim() : "(no card)"; };
  h.sheetText = () => { const c = h.w.document.querySelector("#sheetbody"); return c ? c.textContent.replace(/\s+/g, " ").trim() : "(no sheet)"; };
  return h;
}
async function restoreFromCloud(h, mode) {
  await h.cloudOpen(); await h.cb("restore"); await h.cb(mode === "file" ? "rfile" : "rfolder", 700);
  const copies = [...h.w.document.querySelectorAll('[data-cb="copy"]')].map((b) => b.textContent.replace(/\s+/g, " ").trim());
  const first = h.w.document.querySelector('[data-cb="copy"]');
  if (!first) return { copies, sheet: "(no copy) " + h.cardText(), toast: h.toast() };
  first.click(); await tick(600);
  const sheet = h.sheetText();
  const go = h.w.document.getElementById("rgo"); if (go) { go.click(); await tick(1500); }
  return { copies, sheet, toast: h.toast() };
}
const fileNames = (cloud) => { try { return JSON.parse(cloud.files.get(FILE.uri)).lists.bins.map((x) => x.summary).sort(); } catch (e) { return []; } };
(async () => {
  say(`Commit: ${require("child_process").execFileSync("git", ["-C", REPO, "rev-parse", "--short=8", "HEAD"]).toString().trim()}  TZ=${process.env.TZ}`);
  const cloud = mkCloud();
  let tA = Date.parse("2027-01-04T18:00:00"), tB = tA;
  const pA = phonePlugin(cloud, { kit: K, now: () => tA, tag: "A", filePick: FILE });
  const A = await phone("2027-01-04T18:00:00", pA);
  for (const [n, c] of [["Dairy Cow", 60], ["Rubber Ducky", 30], ["Powder Blue", 40]]) await A.addBin(n, c);
  await A.log("Dairy Cow", "Misted & Fed", { date: "2027-01-04" }); await A.log("Rubber Ducky", "Sold", { quantity: "5", price: "45", buyer: "Sam" });
  A.w.localStorage.setItem("isopod/remind", "on"); A.w.localStorage.setItem("isopod/remindAt", "19:30");
  await A.cloudOpen(); say(`#### 1. A: card "${A.cardText().slice(0, 140)}"`);
  await A.cb("drive", 1200);
  check(fileNames(cloud).length === 3, `A backed up to the Drive file (${A.toast()}; file: ${fileNames(cloud).join(", ")})`);

  tB = Date.parse("2027-01-05T19:00:00");
  const pB = phonePlugin(cloud, { kit: K, now: () => tB, tag: "B", filePick: FILE });
  const B = await phone("2027-01-05T19:00:00", pB, { perm: "prompt" });
  say(`\n#### 2. B (new, empty, notifications never asked)`);
  const r2 = await restoreFromCloud(B, "file");
  say(`   copies: ${r2.copies.join(" | ")}\n   sheet: "${r2.sheet.slice(0, 300)}"\n   toast: "${r2.toast}"`);
  check(J(B.names()) === J(A.names()) && B.logN() === A.logN(), `B has A's colonies and log (${B.names().join(", ")}; ${B.logN()} log)`);
  check(!pB.st.hold, `the hold ended (hold=${pB.st.hold})`);
  check(B.ln.asked > 0 || B.w.localStorage.getItem("isopod/remind") !== "on", `the restore asks for notifications (asked ${B.ln.asked}; remind ${B.w.localStorage.getItem("isopod/remind")}; ${B.ln.pending.size} pending)`);

  say(`\n#### 3. Both phones keep using the one Drive file`);
  await B.addBin("Zebra (added on B)", 20);
  await B.cloudOpen(); await B.cb("now", 1200); say(`   B: Back Up Now → "${B.toast()}"; file: ${fileNames(cloud).join(", ")}`);
  tA = Date.parse("2027-01-06T07:00:00");
  await A.log("Powder Blue", "Misted & Fed", { date: "2027-01-06" });
  await A.cloudOpen(); say(`   A's card before its backup: "${A.cardText().slice(0, 200)}"`);
  await A.cb("now", 1200); say(`   A: Back Up Now → "${A.toast()}"; file: ${fileNames(cloud).join(", ")}`);
  say(`   writes to the one file: ${cloud.writes.map((w) => w.by).join(" → ")}`);
  check(fileNames(cloud).some((n) => /^Zebra/i.test(n)), "the Drive file still holds B's new colony after A's backup", `file: ${fileNames(cloud).join(", ")}`);
  check(A.toastAll.concat(B.toastAll).some((x) => /another phone|other phone/i.test(x)), "either keeper is told two phones write the one file", "nothing says so");

  say(`\n#### 4. Folder mode, B's clock 3 hours behind`);
  const cloud2 = mkCloud(); let a2 = Date.parse("2027-01-10T20:00:00"), b2 = a2 - 3 * 3600000;
  const qA = phonePlugin(cloud2, { kit: K, now: () => a2, tag: "A", pick: DRIVE_TREE });
  const A2 = await phone("2027-01-10T20:00:00", qA); await A2.addBin("Dairy Cow", 60);
  await A2.cloudOpen(); await A2.cb("folder", 1200);
  const qB = phonePlugin(cloud2, { kit: K, now: () => b2, tag: "B", pick: DRIVE_TREE });
  const B2 = await phone("2027-01-10T20:05:00", qB); await restoreFromCloud(B2, "folder");
  a2 += 1800000; b2 += 1800000; await B2.log("Dairy Cow", "Misted & Fed", { date: "2027-01-10" });
  await B2.cloudOpen(); await B2.cb("now", 1200);
  const qD = phonePlugin(cloud2, { kit: K, now: () => a2, tag: "D", pick: DRIVE_TREE });
  const D = await phone("2027-01-10T21:00:00", qD); await D.cloudOpen(); await D.cb("restore"); await D.cb("rfolder", 900);
  const list = [...D.w.document.querySelectorAll('[data-cb="copy"]')].map((b) => b.textContent.replace(/\s+/g, " ").trim());
  say(`   folder: ${[...[...cloud2.trees.values()][0].keys()].join(", ")}\n   a new phone lists: ${list.join(" | ")}`);
  check(/Newest/.test(list[0] || "") && /2 Log Entr/.test(list[0] || ""), "the copy marked Newest is the one made last (B's, with the misting)", `first: "${list[0]}"`);

  say(`\n#### 5. Restore onto a phone that already has data`);
  const pE = phonePlugin(cloud, { kit: K, now: () => tA, tag: "E", filePick: FILE });
  const E = await phone("2027-01-06T09:00:00", pE);
  await E.addBin("Magic Potion (only on E)", 15); await E.log("Magic Potion (only on E)", "Misted & Fed", { date: "2027-01-06" });
  const before = { names: E.names(), log: E.logN(), supplies: E.lists().supplies.length };
  const r5 = await restoreFromCloud(E, "file");
  say(`   E had ${before.names.join(", ")}, ${before.log} log\n   sheet: "${r5.sheet.slice(0, 380)}"\n   after: ${E.names().join(", ")}, ${E.logN()} log; "${r5.toast}"`);
  check(/Magic Potion|1 colon|1 Colon/i.test(r5.sheet), "the sheet names what only this phone has (the colony and its log) before Replace Everything", "it doesn't");
  out.push(`\n${fails.length} FAIL`);
  fs.mkdirSync(path.join(__dirname, "../out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "../out/leaf-cloud.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); out.push("CRASH " + (e && e.stack)); fs.writeFileSync(path.join(__dirname, "../out/leaf-cloud.txt"), out.join("\n") + "\n"); process.exit(1); });
