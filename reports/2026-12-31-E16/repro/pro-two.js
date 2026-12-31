// E16 Corkbark: Pro bought on one phone, then the other phone. Store builds ("store": "play"), each phone with its own
// NativePurchases plugin on one store account (cloud-lib.js storeAccount), and the shared pretend Drive for Cloud Backup.
//   1. A: Free, 8 animals made through Add Animal (the 6th on asks for Pro) → buys Lifetime → adds the rest → Cloud Backup.
//   2. B (same account, new phone, online): is Pro there at start (no Restore Purchase tapped)? Restores A's Cloud Backup:
//      are all 8 active?
//   3. C (same account, new phone, offline at its first start: the store can't be asked): restores A's Cloud Backup on Free
//      (3 go to Archived), then comes online and the store says Pro. Are the 3 brought back, or told how?
//   4. The trial (owner, Dec 31: "Close the gap", "Limit everyone"): D starts the yearly trial, adds 8 animals, the trial
//      ends without paying (the store lists nothing). What is active on D, and on a new phone E that restores D's backup?
//   REPO=<checkout> node pro-two.js   (output OUT/out/pro-two.txt)
const path = require("path"), fs = require("fs");
const { cork, REPO } = require("./cork-lib.js");
const { mkCloud, phonePlugin, storeAccount, DRIVE_FILE } = require("./cloud-lib.js");
const FB = require(path.join(REPO, "app/www/drivebackup.js"));
const CFG = require(path.join(REPO, "apps/reptile/app.config.json"));
const K = FB.forApp({ prefix: "corkbark", app: "Corkbark" });
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say("      " + String(extra)); } return ok; };
const FILE = DRIVE_FILE("Corkbark Backup.json");
const active = (t) => t.R.model.active.filter((a) => !a.sample).length, archived = (t) => t.R.model.archived.length;
async function restoreFromCloud(t) {
  await t.more("backup"); await t.cb("restore"); await t.cb("rfile", 600);
  const c = t.$('[data-cb="copy"]'); if (!c) return { sheet: "(no copy) " + t.cardText() };
  c.click(); await t.sleep(400);
  const sheet = t.sheetText(); const go = t.$('#sheethost [data-act="save"]'); if (go) { go.click(); await t.sleep(700); }
  return { sheet, toast: t.toast() };
}
(async () => {
  say(`Commit: ${require("child_process").execFileSync("git", ["-C", REPO, "rev-parse", "--short=8", "HEAD"]).toString().trim()}`);
  const acct = storeAccount(CFG.products), cloud = mkCloud();
  const pA = phonePlugin(cloud, { kit: K, tag: "A", filePick: FILE });
  const A = await cork("2027-01-04T09:00:00", { plugin: pA, np: acct.plugin(), store: "play" });
  check(!!A.R.billing && !A.R.Gate.isPro(), "A: a store build, Free");
  for (let i = 1; i <= 5; i++) await A.addAnimal(`Snake ${i}`, { a_feed: "7" });
  await A.click('[data-act="tab"][data-t="animals"]'); await A.click('[data-act="addanimal"]'); await A.sleep(60);
  say(`#### 1. A, the 6th animal: "${A.sheetText().slice(0, 120)}"`);
  const buy = A.$('[data-act="probuy"][data-v="lifetime"]'); if (buy) { buy.click(); await A.sleep(200); }
  check(A.R.Gate.isPro(), `A bought Lifetime ("${A.toast()}")`);
  await A.click('[data-act="close"]').catch(() => {});
  for (let i = 6; i <= 8; i++) await A.addAnimal(`Snake ${i}`, { a_feed: "7" });
  await A.more("backup"); await A.cb("drive", 900);
  check(active(A) === 8, `A has 8 active animals and backed up ("${A.toast()}")`);

  say(`\n#### 2. B: same store account, new phone, online`);
  const B = await cork("2027-01-05T09:00:00", { plugin: phonePlugin(cloud, { kit: K, tag: "B", filePick: FILE }), np: acct.plugin(), store: "play" });
  await B.sleep(100);
  check(B.R.Gate.isPro(), "B: Pro at start, with no Restore Purchase tapped");
  const r2 = await restoreFromCloud(B);
  say(`   sheet: "${r2.sheet.slice(0, 200)}"; toast "${r2.toast}"`);
  check(active(B) === 8 && archived(B) === 0, `B: all 8 active after the restore (${active(B)} active, ${archived(B)} archived)`);

  say(`\n#### 3. C: same account, offline at its first start`);
  const npC = acct.plugin({ offline: true });
  const C = await cork("2027-01-05T10:00:00", { plugin: phonePlugin(cloud, { kit: K, tag: "C", filePick: FILE }), np: npC, store: "play" });
  await C.sleep(100);
  say(`   C at start: Pro ${C.R.Gate.isPro()}`);
  const r3 = await restoreFromCloud(C);
  say(`   sheet: "${r3.sheet.slice(0, 320)}"\n   toast: "${r3.toast}"`);
  say(`   C after the restore, on Free: ${active(C)} active, ${archived(C)} archived`);
  npC.offline = false;
  const ls = C.dump();
  C.w.close();
  const C2 = await cork("2027-01-05T18:00:00", { plugin: phonePlugin(cloud, { kit: K, tag: "C", filePick: FILE }), np: npC, store: "play", ls });
  await C2.sleep(150);
  say(`   C opened again online: Pro ${C2.R.Gate.isPro()}; ${active(C2)} active, ${archived(C2)} archived; toasts: ${C2.toastAll.join(" | ") || "(none)"}`);
  await C2.click('[data-act="tab"][data-t="animals"]');
  const home = C2.$("main") ? C2.$("main").textContent.replace(/\s+/g, " ") : "";
  const told = /Bring Back|Archived/.test(home) || C2.toastAll.some((x) => /Bring Back|Archived/.test(x));
  check(active(C2) === 8 || told, "C with Pro: the 3 parked at the Free limit come back, or the Animals page says how", `still ${archived(C2)} archived; Animals says nothing (Bring Back All is under More → Corkbark Pro and More → Archived Animals)`);
  await C2.more("archived"); say(`   More → Archived Animals: "${(C2.$("main") || { textContent: "" }).textContent.replace(/\s+/g, " ").slice(0, 200)}"`);

  say(`\n#### 4. The trial ends without paying`);
  const acct2 = storeAccount(CFG.products), npD = acct2.plugin();
  const D = await cork("2027-01-06T09:00:00", { np: npD, store: "play" });
  for (let i = 1; i <= 5; i++) await D.addAnimal(`Gecko ${i}`, { a_feed: "3" });
  await D.click('[data-act="tab"][data-t="animals"]'); await D.click('[data-act="addanimal"]'); await D.sleep(60);
  const yb = D.$('[data-act="probuy"][data-v="yearly"]'); if (yb) { yb.click(); await D.sleep(200); }
  const trialTok = acct2.owned[0];
  check(D.R.Gate.isPro(), `D started the yearly trial ("${D.toast()}")`);
  await D.click('[data-act="close"]').catch(() => {});
  for (let i = 6; i <= 8; i++) await D.addAnimal(`Gecko ${i}`, { a_feed: "3" });
  const dBackup = await D.R.db.exportBackup(new Date("2027-01-06T10:00:00"));
  acct2.owned.length = 0; // a week later the trial ended unpaid: Google Play lists no purchase
  const lsD = D.dump(); D.w.close();
  const D2 = await cork("2027-01-14T09:00:00", { np: acct2.plugin(), store: "play", ls: lsD });
  await D2.sleep(150);
  say(`   D a week later: Pro ${D2.R.Gate.isPro()}; ${active(D2)} active, ${archived(D2)} archived; toasts ${D2.toastAll.join(" | ") || "(none)"}`);
  check(active(D2) <= D2.R.Gate.limit, `owner's decision (close the gap, limit everyone): D on Free has at most ${D2.R.Gate.limit} active (main: ${active(D2)})`, "not built on main yet (E9 #6)");
  await D2.click('[data-act="tab"][data-t="animals"]'); await D2.click('[data-act="addanimal"]'); await D2.sleep(60);
  say(`   D's Add Animal on Free with ${active(D2)} active: "${D2.sheetText().slice(0, 160)}"`);
  const E = await cork("2027-01-14T10:00:00", { np: acct2.plugin(), store: "play" });
  E.R.importText(dBackup); await E.sleep(120); const es = E.sheetText(); const go = E.$('#sheethost [data-act="save"]'); if (go) { go.click(); await E.sleep(600); }
  say(`   E restores D's backup on Free: "${es.slice(0, 260)}" → ${active(E)} active, ${archived(E)} archived`);
  check(active(E) === active(D2), "D and E (one keeper, one store account, the same data) show the same animals active", `D: ${active(D2)} active; E: ${active(E)} active`);
  out.push(`\n${fails.length} FAIL`);
  fs.mkdirSync(path.join(__dirname, "../out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "../out/pro-two.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); out.push("CRASH " + (e && e.stack)); fs.writeFileSync(path.join(__dirname, "../out/pro-two.txt"), out.join("\n") + "\n"); process.exit(1); });
