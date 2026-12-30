// corkpro 5, Corkbark: Cloud Backup (Pro; Siphon's, ported). With the RoomBackup plugin (a fake that behaves like
// Siphon's SiphonBackupCore.java, test/folder-rig.js) Backup & Restore has the Cloud Backup card: Free sees "Cloud Backup
// Comes With Corkbark Pro" and a button that opens the Pro sheet (never a dead end), and can still restore. Pro chooses
// Google Drive and backs up at once (corkbark-… names, the Corkbark backup format, animals, log, settings and photos),
// and a new phone restores through Restore This Backup? (Undo Restore with it), which ends the place's hold. Without the
// plugin (iPhone) there's no card.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const { FB, fakePlugin } = require("./folder-rig.js");
const K = FB.forApp({ prefix: "corkbark", app: "Corkbark" });
const PIX = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==";
const text = (h) => (h.$("#cbk") ? h.$("#cbk").textContent.replace(/\s+/g, " ") : "");
const btns = (h) => [...h.$("#cbk").querySelectorAll("button")].map((b) => b.textContent.trim());
const cb = async (h, k, extra = "") => { const el = h.$(`#cbk [data-cb="${k}"]${extra}`); assert.ok(el, `no Cloud Backup button ${k}: ${btns(h).join(" | ")}`); el.click(); await sleep(120); };
const openBackup = async (h) => { await h.click('[data-act="tab"][data-t="more"]'); await h.click('[data-act="more:backup"]'); await sleep(80); };
(async () => {
  const t0 = Date.parse("2026-12-28T20:00:00");
  // iPhone / no plugin: no card
  const ios = await boot({}, t0);
  await openBackup(ios);
  assert.ok(!ios.$("#cbk"), "no Cloud Backup card without the plugin");

  // Free: the card says Pro, its button opens the Pro sheet; Restore From A Backup still there
  const P = fakePlugin({ kit: K, now: () => t0, filePick: { uri: "content://com.google.android.apps.docs.storage/document/f1", name: "Corkbark Backup.json" } });
  const h = await boot({}, t0, (w) => { w.Capacitor = { Plugins: { RoomBackup: P } }; });
  await h.addAnimal("Noodle"); await sleep(40);
  await openBackup(h);
  assert.ok(h.$("#cbk"), "the Cloud Backup card");
  assert.ok(/Cloud Backup Comes With Corkbark Pro/.test(text(h)) && /Restoring from a backup is free/.test(text(h)), text(h));
  assert.deepStrictEqual(btns(h), ["⭐ Turn On With Corkbark Pro", "↩️ Restore From A Backup"]);
  await cb(h, "pro");
  assert.ok(h.$(".sheet") && /Cloud Backup comes with Corkbark Pro/.test(h.$("#prowhy").textContent), "the Pro sheet says why");
  assert.ok(/Cloud Backup/.test(h.$(".proadds").textContent) && /Genetics Calculator/.test(h.$(".proadds").textContent), "the Pro sheet lists Cloud Backup");
  await h.click('.sheet [data-act="close"]');
  h.R.db.settings.pro = true; await h.R.db.save(); // (the test build's Pro switch)
  await openBackup(h);
  assert.ok(/Cloud Backup Is Off/.test(text(h)), text(h));
  assert.ok(btns(h).includes("☁️ Back Up To Google Drive") && btns(h).includes("📄 Existing File") && btns(h).includes("📁 A Folder"), btns(h).join(" | "));
  // Pro: Back Up To Google Drive → the file is made and written at once
  await cb(h, "drive"); await sleep(200);
  assert.ok(P.calls.includes("pickFile:false:false"), P.calls.join(","));
  assert.ok(/✅ Backed Up To .*1 Animal · \d+ Log (Entry|Entries)/.test(h.toast()), h.toast());
  const doc = JSON.parse(P.file);
  assert.strictEqual(doc.format, "reptile-room-backup"); assert.strictEqual(doc.app, "Corkbark"); assert.strictEqual(doc.lists.animals.length, 1);
  assert.ok(doc.settings && typeof doc.settings === "object", "settings ride along");
  assert.ok(/Corkbark Backup\.json/.test(text(h)) || /Backed Up|Last Backup|Google Drive/i.test(text(h)), text(h));
  assert.ok(btns(h).includes("☁️ Back Up Now") && btns(h).includes("📁 Change Place") && btns(h).includes("↩️ Restore From Backup File") && btns(h).includes("Turn Off Cloud Backup"), btns(h).join(" | "));
  // a change later: Back Up Now copies it, photos included
  const id = JSON.parse(h.R.db.lists.animals[0].description).id;
  await h.R.db.addPhoto(id, PIX, t0 - 1000, "First");
  await h.addAnimal("Pebble"); await sleep(40);
  await openBackup(h);
  await cb(h, "now"); await sleep(200);
  assert.ok(/✅ Backed Up To .*2 Animals .*1 Photo/.test(h.toast()), h.toast());
  const doc2 = JSON.parse(P.file);
  assert.strictEqual(doc2.lists.animals.length, 2);
  assert.ok(doc2.photoTimeline && doc2.photoTimeline[id] && doc2.photoTimeline[id][0].data === PIX && doc2.photos[id] === PIX, "photos in the backup file");

  // a new phone (Free): Restore From A Backup → Backup File → that copy → Restore This Backup? → restored, hold ended
  const P2 = fakePlugin({ kit: K, now: () => t0 + 86400000, file: P.file, filePick: { uri: "content://com.google.android.apps.docs.storage/document/f1", name: "Corkbark Backup.json" } });
  const n = await boot({}, t0 + 86400000, (w) => { w.Capacitor = { Plugins: { RoomBackup: P2 } }; });
  await openBackup(n);
  await cb(n, "restore");
  assert.ok(/Where is your backup\?/.test(text(n)) && /Corkbark Backup\.json/.test(text(n)), text(n));
  await cb(n, "rfile"); await sleep(200);
  assert.ok(P2.calls.includes("pickFile:true:true"), "picked to restore from: held " + P2.calls.join(","));
  assert.ok(/Restore This Backup/.test(text(n)) && /2 Animals/.test(text(n)), text(n));
  await cb(n, "copy"); await sleep(200);
  const sheet = n.$(".sheet"); assert.ok(sheet && /Restore This Backup\?/.test(sheet.textContent) && /From the backup file \(Google Drive/.test(sheet.textContent), sheet && sheet.textContent);
  await n.click('.sheet [data-act="save"]'); await sleep(300);
  assert.ok(/Restored 2 Animals/.test(n.toast()), n.toast());
  assert.strictEqual(n.R.db.lists.animals.length, 2);
  assert.strictEqual(await n.R.db.photoData(id, t0 - 1000), PIX, "the photo came back");
  assert.strictEqual(P2.st.hold, false, "restored from: the hold ends");
  // shipped words
  const fs = require("fs"), path = require("path");
  for (const f of ["app/www/drivebackup.js", "apps/shared/cloudui.js"]) assert.ok(!/Home Assistant|\bowner\b/i.test(fs.readFileSync(path.join(__dirname, "..", f), "utf8")), f + ": no Home Assistant / owner words");
  console.log("test5764 ok: Cloud Backup (Pro) in Corkbark");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
