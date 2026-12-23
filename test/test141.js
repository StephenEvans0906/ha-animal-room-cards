// Cloud Backup in the app, Siphon Pro (test141): Phone Data shows Cloud Backup right after On This Phone with three
// choices. "Back Up To Google Drive" makes one backup file (Android's save-as) and backs up at once: the file is the
// Full Backup format with every list and the photos (never the Home Assistant sign-in), rewritten by each backup.
// "A Folder" makes dated copies (photos in their own copy, only when they changed) and tidies only the copies this phone
// made: another phone's copies and other files stay. Back Up Now always backs up and toasts; the status box says when
// and where; Change Place offers the choices again (Cancel keeps the place); Turn Off needs two taps and keeps the
// backups; a cancelled picker says nothing changed.
const assert = require("assert");
const { makeApp, fakePhotos, PHOTO, tick, FB, backupText } = require("./folder-rig");

(async () => {
  const photos = fakePhotos([{ key: "tank:t0", at: 1700000000000, data: PHOTO }]);
  const A = await makeApp({ tanks: 2, logs: 3, photos });
  const { $, plugin, toasts, click } = A;
  const vis = (id) => !$(id).classList.contains("hidden") && !$(id).closest(".hidden");
  await click("dataopen");
  assert.ok(A.w.SiphonPro.active, "test build: Pro");
  assert.ok(vis("fbk"), "the section shows when the plugin is there");
  assert.strictEqual($("onphone").nextElementSibling.id, "fbk");
  assert.strictEqual($("fbk").querySelector("h2").textContent, "Cloud Backup");
  assert.strictEqual($("fbk_title").textContent, "Cloud Backup Is Off");
  assert.ok(vis("fbk_drive") && vis("fbk_exist") && vis("fbk_folder") && !vis("fbk_pickcancel"));
  assert.strictEqual($("fbk_drive").textContent, "☁️ Back Up To Google Drive");
  assert.ok(!vis("fbk_pro") && !vis("fbk_pill") && !vis("fbk_acts") && !vis("fbk_off"));

  // a cancelled picker
  plugin.filePick = "cancel";
  await click("fbk_drive", 200);
  assert.strictEqual(toasts[toasts.length - 1], "Nothing Chosen: Nothing Changed");
  assert.strictEqual(plugin.st.uri, "");

  // Back Up To Google Drive: one file, backed up at once
  plugin.filePick = { uri: "content://com.google.android.apps.docs.storage/document/f1", name: "Siphon Backup.json" };
  await click("fbk_drive", 400);
  assert.ok(plugin.calls.includes("pickFile:false:false"), "a new file, not held");
  assert.ok(toasts.includes("✅ Backing Up To Google Drive · Siphon Backup.json…"), toasts.join(" | "));
  assert.strictEqual(toasts[toasts.length - 1], "✅ Backed Up To Google Drive: 2 Tanks · 3 Log Entries · 1 Photo");
  assert.ok(plugin.calls.includes("configure:true"), "the nightly job is set for Pro");
  const doc = JSON.parse(plugin.file);
  assert.strictEqual(doc.format, "fish-room-backup");
  assert.deepStrictEqual(Object.keys(doc.lists).sort(), ["deleted", "log", "notes", "supplies", "tanks"]);
  assert.strictEqual(doc.lists.tanks.length, 2); assert.strictEqual(doc.lists.log.length, 3);
  assert.strictEqual(doc.photos.length, 1, "one file holds the photos too");
  assert.ok(!/SECRET-REFRESH-TOKEN|ha-auth/.test(plugin.file), "never the Home Assistant sign-in");
  const parsed = A.w.FishStore.parseBackup(plugin.file);
  assert.ok(parsed.ok && parsed.counts.tanks === 2 && parsed.photos.length === 1, "the import reads it");
  assert.strictEqual($("fbk_box").dataset.level, "ok");
  assert.ok(/^Last Backup: \w{3}, \w{3} \d+ · \d+:\d\d [AP]M · Google Drive$/.test($("fbk_title").textContent), $("fbk_title").textContent);
  assert.strictEqual($("fbk_detail").textContent, "Google Drive · Siphon Backup.json · Every Night And After Changes · Up To Date");
  assert.ok(!vis("fbk_drive") && vis("fbk_acts") && vis("fbk_off"));
  assert.strictEqual($("fbk_restore").textContent, "↩️ Restore From Backup File");

  // Back Up Now rewrites the file (busy meanwhile)
  const w0 = plugin.writes;
  $("fbk_now").click();
  assert.ok($("fbk_now").disabled && $("fbk_now").textContent === "☁️ Backing Up…");
  await tick(300);
  assert.ok(!$("fbk_now").disabled && plugin.writes === w0 + 1);
  assert.ok(plugin.calls.includes("backupNow:app:true"));
  assert.strictEqual(toasts[toasts.length - 1], "✅ Backed Up To Google Drive: 2 Tanks · 3 Log Entries · 1 Photo");

  // Change Place → Cancel keeps it; → A Folder: dated copies
  await click("fbk_change");
  assert.ok(vis("fbk_drive") && vis("fbk_pickcancel") && !vis("fbk_acts"));
  await click("fbk_pickcancel");
  assert.ok(!vis("fbk_drive") && vis("fbk_acts") && plugin.st.kind === "file");
  // the folder already has another phone's copies and a file of the person's
  const otherDay = (d) => FB.nameFor(new Date(2026, 11, d, 3, 0).getTime());
  for (let d = 1; d <= 20; d++) plugin.folder.set(otherDay(d), backupText(5, 50));
  plugin.folder.set("holiday.jpg", "x");
  await click("fbk_change");
  await click("fbk_folder", 400);
  assert.ok(plugin.calls.includes("pickFolder:false"));
  assert.strictEqual(toasts[toasts.length - 1], "✅ Backed Up To Google Drive: 2 Tanks · 3 Log Entries · 1 Photo");
  const names = [...plugin.folder.keys()];
  const mineLists = plugin.st.mine.filter((n) => /auto/.test(n)), pics = names.filter((n) => /photos/.test(n));
  assert.strictEqual(mineLists.length, 1); assert.strictEqual(pics.length, 1, "photos in their own copy");
  const ldoc = JSON.parse(plugin.folder.get(mineLists[0]));
  assert.ok(!ldoc.photos && ldoc.lists.tanks.length === 2, "the dated copy has the lists, not the photos");
  assert.strictEqual(JSON.parse(plugin.folder.get(pics[0])).photos[0].data, PHOTO);
  assert.ok(/Keeps 11 Copies/.test($("fbk_detail").textContent), $("fbk_detail").textContent);
  // Back Up Now again: the same day's older copy of this phone goes; another phone's 20 copies and the photo file stay
  await tick(600);
  await click("fbk_now", 300);
  const after = [...plugin.folder.keys()];
  assert.strictEqual(after.filter((n) => /auto/.test(n) && plugin.st.mine.includes(n)).length, 1, "this phone: newest of the day kept");
  for (let d = 1; d <= 20; d++) assert.ok(after.includes(otherDay(d)), `another phone's copy of Dec ${d} kept`);
  assert.ok(after.includes("holiday.jpg"));
  assert.strictEqual($("fbk_restore").textContent, "↩️ Restore From Backup Folder");

  // a change on the phone: no copy yet (the last one is minutes old: tonight's job takes it); leaving the app stages
  const runs0 = plugin.calls.filter((c) => /^backupNow/.test(c)).length;
  A.w.SiphonFolder.folder.changed();
  assert.ok(A.w.SiphonFolder.folder.dirty);
  await A.fire("pause");
  assert.strictEqual(plugin.calls.filter((c) => /^backupNow/.test(c)).length, runs0);

  // Turn Off: two taps; the backups stay
  await click("fbk_off");
  assert.strictEqual($("fbk_off").textContent, "Tap Again To Turn Off");
  assert.ok(plugin.st.uri, "one tap changes nothing");
  await tick(600);
  await click("fbk_off", 200);
  assert.strictEqual(plugin.st.uri, "");
  assert.strictEqual(toasts[toasts.length - 1], "✅ Cloud Backup Off · The Backups Already There Stay");
  assert.ok(plugin.folder.size >= 22, "copies kept");
  assert.strictEqual($("fbk_title").textContent, "Cloud Backup Is Off");
  assert.ok(vis("fbk_drive"));
  assert.ok(/Cloud Backup: every night and after changes, to Google Drive/.test($("profeats").textContent));
  console.log("test141 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
