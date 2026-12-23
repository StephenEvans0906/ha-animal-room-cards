// Restore from Cloud Backup (test144). A new, empty phone: Restore From A Backup asks where the backup is (a file or a
// folder); the place picked is held, so nothing is written there before the restore. A folder lists its copies newest
// first with date, tanks and entries, marks copies another phone made, and disables a damaged one; files that aren't
// Siphon's aren't listed. Tapping a copy opens the usual import preview ("from the backup folder", photos counted) and
// Import goes through the normal path (photos added); the hold then ends and this phone backs up there. On a phone with
// data it's Replace Everything with its safety copy, so Undo Last Import shows. A single backup file (Google Drive) is
// restored the same way. "Existing File" on a backup with data waits (⏸️) instead of overwriting it; a file that isn't a
// Siphon backup is never used. An empty folder says what to do; a folder that can't be read says why. Free can restore.
const assert = require("assert");
const { makeApp, fakePlugin, fakePhotos, backupText, PHOTO, tick, J } = require("./folder-rig");
const emptyPhone = () => { const f = {}; for (const n of ["tanks", "log", "supplies", "deleted"]) f[`fishroom/${n}.json`] = "[]"; return f; };

(async () => {
  // ---- a folder, on a Free phone (restoring is free) ----
  {
    const folder = {
      "siphon-auto-2026-12-22-0314.json": backupText(4, 12, "2026-12-22T09:14:00.000Z"),
      "siphon-auto-2026-12-21-0300.json": backupText(3, 9),
      "siphon-auto-2026-12-20-0300.json": '{"format":"fish-room-backup","version":1,"lists":{"tanks":[', // cut off
      "siphon-photos-2026-12-22-0314.json": J({ format: "fish-room-backup", version: 1, exported: "2026-12-22T09:14:00.000Z", photosOnly: true, photos: [{ key: "tank:t0", at: 1700000000000, data: PHOTO }, { key: "tank:t1", at: 1700000000001, data: PHOTO }], lists: { tanks: [], log: [], supplies: [], notes: [], deleted: [] } }),
      "holiday.jpg": "x",
    };
    const plugin = fakePlugin({ folder });
    const photos = fakePhotos([]);
    const A = await makeApp({ plugin, files: emptyPhone(), photos, free: true });
    const { $, toasts, click, w } = A;
    await click("dataopen");
    assert.ok(!w.SiphonPro.active, "Free (preview)");
    assert.strictEqual($("fbk_restore").textContent, "↩️ Restore From A Backup");
    assert.ok(/Restoring from a backup is free/.test($("fbk_detail").textContent));
    await click("fbk_restore", 200);
    assert.strictEqual($("fbk_list").querySelector(".fbk-lhead").textContent, "Where Is Your Backup?");
    await click("fbk_rfolder", 500);
    assert.ok(plugin.calls.includes("pickFolder:true"), "picked to restore from: held");
    const box = $("fbk_list");
    assert.ok(!box.classList.contains("hidden"));
    const btns = [...box.querySelectorAll("button.copy")];
    assert.deepStrictEqual(btns.map((b) => b.dataset.name), ["siphon-auto-2026-12-22-0314.json", "siphon-auto-2026-12-21-0300.json", "siphon-auto-2026-12-20-0300.json"]);
    assert.ok(/^Tue, Dec 22 · 3:14 AM\s*Newest\s*Another Phone$/.test(btns[0].querySelector(".cw").textContent.trim()), btns[0].querySelector(".cw").textContent);
    assert.strictEqual(btns[0].querySelector(".muted").textContent, "4 Tanks · 12 Log Entries");
    assert.strictEqual(btns[1].querySelector(".muted").textContent, "3 Tanks · 9 Log Entries");
    assert.ok(btns[2].querySelector(".muted").textContent === "⚠️ Damaged: Can't Be Restored. Try An Older Copy." && btns[2].disabled);
    assert.strictEqual(box.querySelector(".fbk-lhead").textContent, "Choose A Copy To Restore");
    assert.ok($("fbk_other") && $("fbk_lclose"));
    // tap the newest: the import preview, from the folder, with its photos; focus on its title
    await click(btns[0], 300);
    assert.ok(box.classList.contains("hidden"), "the list closes");
    assert.ok(!$("preview").classList.contains("hidden"));
    assert.strictEqual(w.document.activeElement.id, "p_title");
    assert.strictEqual($("p_tanks").textContent, "4"); assert.strictEqual($("p_log").textContent, "12");
    assert.ok(/from the backup folder \(Google Drive\)/.test($("p_detail").textContent), $("p_detail").textContent);
    assert.ok(/2 photos/.test($("p_detail").textContent), $("p_detail").textContent);
    assert.strictEqual($("pgo").textContent, "Import");
    await click("pgo", 600);
    assert.strictEqual(JSON.parse(A.files["fishroom/tanks.json"]).length, 4, "restored");
    assert.strictEqual(photos.restored.length, 2, "the photo copy's photos were added");
    assert.ok(/✅ Imported 4 tanks, 12 log entries/.test($("msg").textContent), $("msg").textContent);
    assert.ok(/Past The Free Limit Of 3/.test($("msg").textContent), "Free: the usual rule (nothing deleted)");
    await tick(200);
    assert.strictEqual(plugin.st.hold, false, "restored: the hold ends");
    assert.ok(!plugin.calls.some((c) => /^backupNow/.test(c)), "Free: still nothing written");

    // with data on the phone: the older copy → Replace Everything, then Undo Last Import is offered
    await tick(500);
    await click("fbk_restore", 500);
    const b2 = [...$("fbk_list").querySelectorAll("button.copy")];
    await click(b2[1], 300);
    assert.strictEqual($("pgo").textContent, "Replace Everything");
    await click("pgo", 600);
    assert.strictEqual(JSON.parse(A.files["fishroom/tanks.json"]).length, 3);
    assert.ok(!$("restore").classList.contains("hidden") && $("restore").textContent === "↩️ Undo Last Import", "safety copy + Undo Last Import");
    assert.ok(/"phone"/.test(A.files["fishroom/before-import.json"] || ""));

    // a copy that vanished between listing and tapping: a toast, nothing changed
    await tick(500);
    await click("fbk_restore", 500);
    const b3 = [...$("fbk_list").querySelectorAll("button.copy")];
    plugin.folder.delete(b3[0].dataset.name);
    await tick(600);
    await click(b3[0], 300);
    assert.ok(/^⚠️ Couldn't Read That Copy: /.test(toasts[toasts.length - 1]), toasts[toasts.length - 1]);
    assert.ok($("preview").classList.contains("hidden") && JSON.parse(A.files["fishroom/tanks.json"]).length === 3);
    await click("fbk_lclose");
    // an empty folder says what to do
    for (const k of [...plugin.folder.keys()]) plugin.folder.delete(k);
    await tick(500); await click("fbk_restore", 500);
    assert.ok(/No Siphon backups in Google Drive · Siphon Backups yet\. Choose the place your old phone backed up to\./.test($("fbk_list").textContent), $("fbk_list").textContent);
    // a folder that can't be read: the reason, a toast, and a way to choose another
    await tick(500); await click("fbk_restore", 500); // closes
    plugin.listFail = "network error";
    await tick(500); await click("fbk_restore", 500);
    assert.ok(/⚠️ Couldn't Read Google Drive · Siphon Backups: Network error/.test($("fbk_list").textContent), $("fbk_list").textContent);
    assert.strictEqual(toasts[toasts.length - 1], "⚠️ Couldn't Read The Backup: Network error");
    await click("fbk_other");
    assert.strictEqual($("fbk_list").querySelector(".fbk-lhead").textContent, "Where Is Your Backup?");
  }

  // ---- one backup file on Google Drive, Pro, a new phone ----
  {
    const file = J({ ...JSON.parse(backupText(2, 7, "2026-12-22T09:14:00.000Z")), photos: [{ key: "tank:t0", at: 1700000000000, data: PHOTO }] });
    const plugin = fakePlugin({ file });
    const photos = fakePhotos([]);
    const A = await makeApp({ plugin, files: emptyPhone(), photos });
    const { $, click, toasts } = A;
    await click("dataopen");
    await click("fbk_restore", 200);
    await click("fbk_rfile", 500);
    assert.ok(plugin.calls.includes("pickFile:true:true"), "an existing file, held");
    assert.strictEqual(plugin.st.hold, true);
    const b = [...$("fbk_list").querySelectorAll("button.copy")];
    assert.strictEqual(b.length, 1);
    assert.strictEqual($("fbk_list").querySelector(".fbk-lhead").textContent, "Restore This Backup");
    assert.strictEqual(b[0].querySelector(".muted").textContent, "2 Tanks · 7 Log Entries · 1 Photo");
    assert.strictEqual($("fbk_box").dataset.level, "hold");
    assert.ok(!plugin.calls.some((c) => /^backupNow/.test(c)), "nothing written to the old phone's file");
    await click(b[0], 300);
    assert.ok(/from the backup file \(Google Drive\)/.test($("p_detail").textContent), $("p_detail").textContent);
    await click("pgo", 800);
    assert.strictEqual(JSON.parse(A.files["fishroom/tanks.json"]).length, 2);
    assert.strictEqual(photos.restored.length, 1);
    await tick(300);
    assert.strictEqual(plugin.st.hold, false, "restored: this phone now backs up to the same file");
    assert.ok(toasts.length >= 0);
  }

  // ---- "Existing File" (Pro, a phone with data): a backup there waits; a non-backup is refused; an empty one is used ----
  {
    const plugin = fakePlugin({ file: backupText(5, 40) });
    const A = await makeApp({ plugin, tanks: 1, logs: 1 });
    const { $, click, toasts } = A;
    await click("dataopen");
    await click("fbk_exist", 500);
    assert.ok(plugin.calls.includes("pickFile:true:true"));
    assert.ok(/^⏸️ Google Drive · Siphon Backup\.json: A Backup With 5 Tanks And 40 Log Entries\. Restore It, Or Tap Back Up Now To Replace It$/.test(toasts[toasts.length - 1]), toasts[toasts.length - 1]);
    assert.strictEqual($("fbk_box").dataset.level, "hold");
    assert.strictEqual($("fbk_icon").textContent, "⏸️");
    A.w.SiphonFolder.folder.changed(); await A.fire("pause"); await A.fire("resume"); await tick(300);
    assert.strictEqual(JSON.parse(plugin.file).lists.tanks.length, 5, "the other backup is untouched");
    // Back Up Now replaces it (asked for)
    await click("fbk_now", 400);
    assert.strictEqual(JSON.parse(plugin.file).lists.tanks.length, 1);
    assert.strictEqual(plugin.st.hold, false);
    // a file that isn't a Siphon backup: never used
    await click("fbk_change");
    plugin.file = "Shopping list: shrimp food";
    await click("fbk_exist", 500);
    assert.strictEqual(toasts[toasts.length - 1], "⚠️ That File Isn't A Siphon Backup, So It Wasn't Used: Pick Another, Or Tap Back Up To Google Drive");
    assert.strictEqual(plugin.file, "Shopping list: shrimp food");
    assert.strictEqual(plugin.st.uri, "");
    // an empty file: used straight away
    plugin.file = "";
    await click("fbk_exist", 500);
    assert.strictEqual(JSON.parse(plugin.file).lists.tanks.length, 1);
    assert.ok(/^✅ Backed Up To Google Drive/.test(toasts[toasts.length - 1]));
  }
  console.log("test144 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
