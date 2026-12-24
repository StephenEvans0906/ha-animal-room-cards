// Cloud Backup never fails silently (test143): Back Up Now failing toasts the reason and says nothing on the
// phone was lost; one failed run is a ⏳ note, two in a row are ⚠️ in the status box and a toast on the next open
// (once, not on every resume); a lost permission and a deleted folder each say so, offer "Choose Folder Again" and
// toast on open; a good run clears it; staging that fails is reported; the problems log keeps the errors.
const assert = require("assert");
const { makeApp, fakePlugin, tick } = require("./folder-rig");

(async () => {
  const plugin = fakePlugin();
  await plugin.pickFolder(); await plugin.configure({ pro: true });
  const A = await makeApp({ plugin });
  const { $, toasts, click, w } = A;
  await tick(300);
  assert.strictEqual($("fbk_box").dataset.level, "ok", "first copy made at start");
  assert.strictEqual(plugin.folder.size, 1);

  // one failed Back Up Now: a toast with the reason, a ⏳ note in the box
  plugin.fail = "Google Drive is out of space";
  await click("fbk_now", 300);
  assert.strictEqual(toasts[toasts.length - 1], "⚠️ Backup Didn't Work: Google Drive is out of space. Nothing On This Phone Was Lost");
  assert.strictEqual($("fbk_box").dataset.level, "note");
  assert.strictEqual($("fbk_icon").textContent, "⏳");
  assert.ok(/The last try didn't work \(Google Drive is out of space\)/.test($("fbk_detail").textContent));
  // a night's retry minutes later counts as the same failure
  await plugin.backupNow({ by: "night", force: true });
  await A.fire("resume"); await tick(300);
  assert.strictEqual($("fbk_box").dataset.level, "note", "retries close together are one failure");
  // an earlier failed night too: 2 in a row → ⚠️, and a toast on the next open (resume), once
  plugin.st.runs.splice(plugin.st.runs.length - 2, 0, { at: Date.now() - 20 * 3600000, ok: false, by: "night", error: "Google Drive is out of space" });
  const t0 = toasts.length;
  await A.fire("resume"); await tick(300);
  assert.strictEqual($("fbk_box").dataset.level, "warn");
  assert.strictEqual($("fbk_icon").textContent, "⚠️");
  assert.strictEqual($("fbk_title").textContent, "The Last 2 Backups Failed");
  assert.ok(toasts.slice(t0).includes("⚠️ The Last 2 Cloud Backups Failed: Google Drive is out of space"), toasts.slice(t0).join(" | "));
  const t1 = toasts.length;
  await A.fire("resume"); await tick(300);
  assert.ok(!toasts.slice(t1).some((t) => /Last 2 Automatic/.test(t)), "said once, not on every resume");
  const probs = JSON.parse(w.localStorage.getItem("fishroom/problems") || "[]").map((x) => x.m).join(" | ");
  assert.ok(/Cloud backup failed: Google Drive is out of space/.test(probs), probs);

  // fixed: the next good run clears it
  plugin.fail = null;
  await click("fbk_now", 300);
  assert.strictEqual($("fbk_box").dataset.level, "ok");
  assert.ok(/^✅ Backed Up To Google Drive/.test(toasts[toasts.length - 1]));

  // the permission is taken away (Drive signed out, app data cleared on the provider): ⚠️ + Choose Folder Again + toast on open
  plugin.st.access = false;
  const t2 = toasts.length;
  await A.fire("resume"); await tick(300);
  assert.strictEqual($("fbk_title").textContent, "Siphon Can't Reach The Backup Folder");
  assert.strictEqual($("fbk_change").textContent, "📁 Choose Again");
  assert.ok($("fbk_change").classList.contains("primary"));
  assert.ok(toasts.slice(t2).includes("⚠️ Cloud Backup Stopped: Siphon lost access to the backup folder. Choose it again in More → Backup & Restore"), toasts.slice(t2).join(" | "));
  // Back Up Now then fails and says why
  await click("fbk_now", 300);
  assert.strictEqual(toasts[toasts.length - 1], "⚠️ Backup Didn't Work: Siphon no longer has permission to use the backup folder. Nothing On This Phone Was Lost");
  // choosing the folder again fixes it (and backs up)
  await click("fbk_change");
  await click("fbk_folder", 400);
  assert.strictEqual($("fbk_box").dataset.level, "ok");
  assert.strictEqual($("fbk_change").textContent, "📁 Change Place");

  // the folder is deleted
  plugin.st.exists = false;
  const t3 = toasts.length;
  await A.fire("resume"); await tick(300);
  assert.strictEqual($("fbk_title").textContent, "The Backup Folder Is Gone");
  assert.ok(toasts.slice(t3).some((t) => /^⚠️ Cloud Backup Stopped: The backup folder is gone/.test(t)));
  plugin.st.exists = true;

  // staging fails (phone storage full): Back Up Now says so
  plugin.stageFail = "No space left on device";
  w.SiphonFolder.folder.status.staged = null; // (force a fresh stage)
  await click("fbk_now", 300);
  assert.ok(/^⚠️ Backup Didn't Work: Couldn't get the data ready: No space left on device/.test(toasts[toasts.length - 1]), toasts[toasts.length - 1]);
  plugin.stageFail = null;
  // the status can't be read at all: the box says so, never "Checking…" for good
  plugin.statusFail = "the plugin crashed";
  const F = w.SiphonFolder.folder;
  await F.refresh();
  assert.strictEqual(F.statusErr, "the plugin crashed");
  plugin.statusFail = null;
  console.log("test143 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
