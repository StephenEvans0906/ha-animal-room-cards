// E16 Corkbark: two phones, one Google Drive (pretend). Through the app's own Backup & Restore screen and the Cloud Backup
// card (apps/shared/cloudui.js, data-cb buttons):
//   1. Phone A (Pro, daily reminder on, 3 animals, a photo) turns on Cloud Backup → Back Up To Google Drive (one file).
//   2. Phone B, a new phone that has never been asked for notifications, with nothing on it: Restore From A Backup →
//      📄 Backup File → the copy → Restore This Backup? → Restore. Is everything there, is the hold released, are
//      notifications asked for (E12 #1, owner: a release blocker)?
//   3. Both phones keep going: B logs a feed and backs up; A (still used, it hasn't seen B's feed) logs a weight and backs up.
//      What is in the one Drive file now, and is either keeper told that the other phone writes the same file?
//   4. Folder mode, clocks differ: A's clock is right, B's is 3 hours behind (or its time zone is): which copy is "Newest"?
//   5. A restore onto a phone that already has data: what the sheet says is lost against what is really lost.
//   REPO=<checkout> node cork-cloud.js   (output OUT/out/cork-cloud.txt)
const path = require("path"), fs = require("fs");
const { cork, REPO } = require("./cork-lib.js");
const { mkCloud, phonePlugin, DRIVE_FILE, DRIVE_TREE } = require("./cloud-lib.js");
const FB = require(path.join(REPO, "app/www/drivebackup.js"));
const K = FB.forApp({ prefix: "corkbark", app: "Corkbark" });
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say("      " + String(extra)); } return ok; };
const tap = async (t, act, id, ms = 120) => { const b = t.w.document.createElement("button"); b.dataset.act = act; if (id) b.dataset.id = id; t.w.document.body.appendChild(b); b.click(); await t.sleep(ms); b.remove(); };
const idOf = (t, name) => (t.recs("animals").find((x) => x.d.name === name) || { d: {} }).d.id;
const logOf = (t) => t.recs("log").map((x) => `${x.d.date || ""} ${x.d.kind || x.d.type || ""} ${(t.recs("animals").find((a) => a.d.id === x.d.animal) || { d: {} }).d.name || x.d.animal || ""}`.trim()).sort();
const fileDoc = (cloud) => { const t = cloud.files.get(DRIVE_FILE("Corkbark Backup.json").uri); try { return JSON.parse(t); } catch (e) { return null; } };
const docAnimals = (d) => (d ? d.lists.animals.map((it) => JSON.parse(it.description).name).sort() : []);
const docLogN = (d) => (d ? d.lists.log.length : 0);

async function restoreFromCloud(t, mode) {
  await t.more("backup");
  await t.cb("restore");
  await t.cb(mode === "file" ? "rfile" : "rfolder", 600);
  const copies = t.$$('[data-cb="copy"]').map((b) => b.textContent.replace(/\s+/g, " ").trim());
  const first = t.$('[data-cb="copy"]');
  if (!first) return { copies, sheet: "(no copy listed) " + t.cardText(), toast: t.toast() };
  first.click(); await t.sleep(400);
  const sheet = t.sheetText();
  const go = t.$('#sheethost [data-act="save"]'); if (go) { go.click(); await t.sleep(700); }
  return { copies, sheet, toast: t.toast() };
}

(async () => {
  say(`Commit: ${require("child_process").execFileSync("git", ["-C", REPO, "rev-parse", "--short=8", "HEAD"]).toString().trim()}  TZ=${process.env.TZ}`);
  // ---------- 1. Phone A ----------
  const cloud = mkCloud();
  let tA = Date.parse("2027-01-04T06:00:00"), tB = tA;
  const pA = phonePlugin(cloud, { kit: K, now: () => tA, tag: "A", filePick: DRIVE_FILE("Corkbark Backup.json") });
  const A = await cork("2027-01-04T06:00:00", { plugin: pA });
  A.R.db.settings.pro = true; // (a test build's Pro; part pro-two.js does the store's)
  await A.addAnimal("Ash", { a_feed: "7", a_lastfed: "2026-12-30" });
  await A.addAnimal("Bo", { a_feed: "5", a_lastfed: "2027-01-02" });
  await A.addAnimal("Cy", { a_feed: "10", a_lastfed: "2026-12-20" });
  await A.R.addPhotoUrl && A.R.addPhotoUrl(idOf(A, "Ash"), "data:image/jpeg;base64," + Buffer.from("JPEG:ash").toString("base64")).catch(() => {});
  await tap(A, "quickfeed", idOf(A, "Cy"));
  await A.more("settings"); await A.click('[data-act="remon"][data-v="1"]'); await A.sleep(120);
  await A.more("backup");
  say(`\n#### 1. Phone A, Pro: Cloud Backup card before: "${A.cardText().slice(0, 160)}"`);
  await A.cb("drive", 900);
  const d1 = fileDoc(cloud);
  check(!!d1, `A backed up to the Drive file (${A.toast()})`);
  say(`   file holds animals ${docAnimals(d1).join(", ")}, ${docLogN(d1)} log entries, settings.remind ${JSON.stringify(d1 && d1.settings && d1.settings.remind)}, photos ${d1 && d1.photoTimeline ? Object.keys(d1.photoTimeline).length : 0}`);

  // ---------- 2. Phone B: new, empty, never asked for notifications ----------
  tB = Date.parse("2027-01-05T19:00:00");
  const pB = phonePlugin(cloud, { kit: K, now: () => tB, tag: "B", filePick: DRIVE_FILE("Corkbark Backup.json") });
  const B = await cork("2027-01-05T19:00:00", { plugin: pB, perm: "prompt" });
  say(`\n#### 2. Phone B (new, empty, notifications never asked): card "${(await B.more("backup"), B.cardText()).slice(0, 200)}"`);
  const r2 = await restoreFromCloud(B, "file");
  say(`   copies listed: ${r2.copies.join(" | ")}`);
  say(`   sheet: "${r2.sheet.slice(0, 300)}"`);
  say(`   toast: "${r2.toast}"`);
  check(J(B.animals()) === J(A.animals()), `B has A's animals (${B.animals().join(", ")})`);
  check(J(logOf(B)) === J(logOf(A)), `B has A's log (${logOf(B).length} entries)`);
  check(!!(B.R.photos && B.R.photos[idOf(B, "Ash")]), "B has Ash's photo");
  check(!pB.st.hold, `the place's hold ended after the restore (hold=${pB.st.hold})`);
  const remB = B.R.db.settings.remind || {};
  check(!remB.on || B.ln.asked > 0, `E12 #1 (owner: release blocker): the restore asks for notifications or says reminders are off (remind ${J(remB)}; asked ${B.ln.asked} times; permission still "${B.ln.perm}"; ${B.ln.pending.size} notifications handed to the plugin)`);
  const warnText = B.toastAll.filter((x) => /notif|remind|🔕/i.test(x));
  say(`   toasts on B about reminders: ${warnText.length ? warnText.join(" | ") : "(none)"}`);
  await B.more("settings");
  const onBtn = B.$('[data-act="remon"][data-v="1"]');
  say(`   B's Settings › Daily Reminder: On pressed=${onBtn && onBtn.getAttribute("aria-pressed")}`);

  // ---------- 3. both phones keep going ----------
  say(`\n#### 3. Both phones keep using the one Drive file`);
  await B.more("backup"); say(`   B's card after the restore: "${B.cardText().slice(0, 220)}"`);
  await tap(B, "quickfeed", idOf(B, "Ash"));
  await B.addAnimal("Dee (added on B)", { a_feed: "7" });
  await B.more("backup"); await B.cb("now", 900);
  const d3 = fileDoc(cloud);
  say(`   B: Back Up Now → "${B.toast()}"; file now: ${docAnimals(d3).join(", ")}, ${docLogN(d3)} log`);
  tA = Date.parse("2027-01-06T07:00:00");
  // A doesn't know about B; it logs a feed of its own and backs up (Back Up Now; the nightly run does the same)
  await tap(A, "quickfeed", idOf(A, "Bo"));
  await A.more("backup");
  say(`   A's card before its next backup: "${A.cardText().slice(0, 220)}"`);
  await A.cb("now", 900);
  const d4 = fileDoc(cloud);
  say(`   A: Back Up Now → "${A.toast()}"; file now: ${docAnimals(d4).join(", ")}, ${docLogN(d4)} log`);
  say(`   who wrote the one Drive file, in order: ${cloud.writes.map((w) => w.by).join(" → ")}`);
  check(docAnimals(d4).some((n) => /^Dee/i.test(n)), "the Drive file still holds what B added (Dee) after A's next backup", `it holds only A's phone: ${docAnimals(d4).join(", ")}`);
  const warned = A.toastAll.concat(B.toastAll).filter((x) => /another phone|other phone/i.test(x)).concat(/Another Phone/i.test(A.cardText()) ? ["A's card"] : []);
  check(warned.length > 0, "either keeper is told that two phones write the one backup file", "nothing on either phone says so");
  // a third phone restores now: what does it get?
  const pC = phonePlugin(cloud, { kit: K, now: () => tA + 3600000, tag: "C", filePick: DRIVE_FILE("Corkbark Backup.json") });
  const C3 = await cork("2027-01-06T08:00:00", { plugin: pC });
  await restoreFromCloud(C3, "file");
  say(`   a third phone restoring now gets: ${C3.animals().join(", ")} (${logOf(C3).length} log); B's Dee and B's feed of Ash ${C3.animals().some((n) => /^Dee/i.test(n)) ? "are there" : "are gone"}`);
  C3.w.close();

  // ---------- 4. folder mode, B's clock 3 h behind ----------
  say(`\n#### 4. Folder mode: A's clock right, B's clock 3 hours behind`);
  const cloud2 = mkCloud();
  let a2 = Date.parse("2027-01-10T20:00:00"), b2 = a2 - 3 * 3600000;
  const qA = phonePlugin(cloud2, { kit: K, now: () => a2, tag: "A", pick: DRIVE_TREE });
  const A2 = await cork("2027-01-10T20:00:00", { plugin: qA }); A2.R.db.settings.pro = true;
  await A2.addAnimal("Ash", { a_feed: "7", a_lastfed: "2027-01-01" });
  await A2.more("backup"); await A2.cb("folder", 900);
  const qB = phonePlugin(cloud2, { kit: K, now: () => b2, tag: "B", pick: DRIVE_TREE });
  const B2 = await cork("2027-01-10T20:05:00", { plugin: qB });
  await restoreFromCloud(B2, "folder");
  B2.R.db.settings.pro = true;
  a2 += 30 * 60000; b2 += 30 * 60000; // half an hour later B logs and backs up (its newest copy), A had backed up before
  await tap(B2, "quickfeed", idOf(B2, "Ash"));
  await B2.more("backup"); await B2.cb("now", 900);
  say(`   folder now: ${[...cloud2.trees.values()][0] ? [...[...cloud2.trees.values()][0].keys()].join(", ") : ""}`);
  say(`   real order of writes: ${cloud2.writes.map((w) => `${w.by}@${new Date(w.at + (w.by === "B" ? 3 * 3600000 : 0)).toISOString().slice(11, 16)}Z(real)`).join(" → ")}`);
  const pD = phonePlugin(cloud2, { kit: K, now: () => a2, tag: "D", pick: DRIVE_TREE });
  const D4 = await cork("2027-01-10T21:00:00", { plugin: pD });
  await D4.more("backup"); await D4.cb("restore"); await D4.cb("rfolder", 700);
  const list = D4.$$('[data-cb="copy"]').map((b) => b.textContent.replace(/\s+/g, " ").trim());
  say(`   a new phone lists: ${list.join(" | ")}`);
  const newestIsB = /Newest/.test(list[0] || "") && /\b2 Log|2 Log Entries/.test(list[0]);
  check(newestIsB, "the copy marked Newest is the one made last (B's, with the feed)", `the first copy is "${list[0]}"`);
  D4.w.close(); A2.w.close(); B2.w.close();

  // ---------- 5. restore onto a phone that already has data ----------
  say(`\n#### 5. Restore onto a phone that already has data`);
  const pE = phonePlugin(cloud, { kit: K, now: () => tA, tag: "E", filePick: DRIVE_FILE("Corkbark Backup.json") });
  const E = await cork("2027-01-06T09:00:00", { plugin: pE });
  await E.addAnimal("Eel (only on E)", { a_feed: "7", a_lastfed: "2027-01-01" });
  await tap(E, "quickfeed", idOf(E, "Eel (only on E)"));
  await E.more("freezer"); { const b = E.$('[data-act="fzadd"]'); if (b) { b.click(); await E.sleep(40); E.fill("z_name", "Small Mice"); E.fill("z_qty", "20"); await E.click('[data-act="save"]'); } else say("   (no Add Feeder button: " + E.$$("[data-act]").map((x) => x.dataset.act).slice(0, 30).join(",") + ")"); }
  await E.more("settings"); await E.click('[data-act="remon"][data-v="1"]').catch(() => {}); await E.sleep(80);
  const before = { animals: E.animals(), log: E.R.db.lists.log.length, freezer: E.R.db.lists.freezer.length, supplies: E.R.db.lists.supplies.length, settings: J(E.R.db.settings) };
  const r5 = await restoreFromCloud(E, "file");
  say(`   E had: ${before.animals.join(", ")}, ${before.log} log, ${before.freezer} freezer item(s)`);
  say(`   sheet: "${r5.sheet.slice(0, 360)}"`);
  const after = { animals: E.animals(), log: E.R.db.lists.log.length, freezer: E.R.db.lists.freezer.length };
  say(`   after: ${after.animals.join(", ")}, ${after.log} log, ${after.freezer} freezer item(s); toast "${r5.toast}"`);
  const lostFreezer = before.freezer && !E.R.db.lists.freezer.some((it) => /Small Mice/.test(it.summary));
  check(!lostFreezer || /freezer|feeder/i.test(r5.sheet.split("replaced.")[1] || ""), "a freezer item that's only on this phone is named among what would be lost", `lost: Small Mice (20); the sheet names only animals and log entries`);
  check(/Eel/.test(r5.sheet) || /1 animal/.test(r5.sheet), "the sheet says the animal only on this phone would be lost");
  out.push(`\n${fails.length} FAIL`);
  fs.mkdirSync(path.join(__dirname, "../out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "../out/cork-cloud.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); out.push("CRASH " + (e && e.stack)); fs.writeFileSync(path.join(__dirname, "../out/cork-cloud.txt"), out.join("\n") + "\n"); process.exit(1); });
function J(x) { return JSON.stringify(x); }
