// Cloud Backup is Siphon Pro (test145): Siphon Free sees the section with its ⭐ Pro badge and "Turn On With
// Siphon Pro", which opens the Pro sheet; no folder picker, no Back Up Now. A phone that had a folder and loses Pro keeps
// the folder (the nightly job is paused: native pro flag off) and can still restore; getting Pro back turns the job on
// again and backs up. The manual Export / Import stays free (the Restore A Backup card is untouched).
const assert = require("assert");
const { makeApp, fakePlugin, tick } = require("./folder-rig");

(async () => {
  // Free, never set up
  {
    const A = await makeApp({ free: true });
    const { $, click, plugin } = A;
    await click("dataopen");
    assert.ok(!A.w.SiphonPro.active);
    assert.ok(!$("fbk").classList.contains("hidden"));
    assert.strictEqual($("fbk_title").textContent, "Cloud Backup Comes With Siphon Pro");
    assert.ok(/Every night and after changes, Siphon backs up your tanks, log and photos to Google Drive \(or a folder you choose\)\. A new phone restores from it\. Restoring from a backup is free\./.test($("fbk_detail").textContent));
    assert.ok(!$("fbk_pill").classList.contains("hidden") && $("fbk_pill").textContent === "⭐ Pro");
    assert.ok(!$("fbk_pro").classList.contains("hidden") && $("fbk_pro").textContent === "⭐ Turn On With Siphon Pro");
    assert.ok($("fbk_pick").classList.contains("hidden") && $("fbk_acts").classList.contains("hidden"), "no picker, no Back Up Now");
    assert.ok($("prosheet").classList.contains("hidden"));
    await click("fbk_pro");
    assert.ok(!$("prosheet").classList.contains("hidden"), "the Pro sheet opens");
    assert.ok(!plugin.calls.some((c) => /^pick/.test(c)));
    // the manual backup and import are still there and free
    assert.ok(!$("importcard").classList.contains("hidden"));
    assert.ok(!$("fbk_restore").classList.contains("hidden"));
  }
  // Pro phone with a folder, now Free (Preview Free): paused, folder kept
  {
    const plugin = fakePlugin();
    await plugin.pickFolder(); await plugin.configure({ pro: true });
    const A = await makeApp({ plugin, free: true });
    const { $, click, toasts } = A;
    await tick(200);
    assert.strictEqual(plugin.st.pro, false, "the nightly job is told: no Pro");
    assert.ok(plugin.st.uri, "the folder is kept");
    assert.ok(!plugin.calls.some((c) => /^backupNow/.test(c)), "nothing copied without Pro");
    assert.strictEqual($("fbk_box").dataset.level, "pro");
    assert.strictEqual($("fbk_title").textContent, "Cloud Backup Is Paused");
    assert.ok(/Restoring from it stays free/.test($("fbk_detail").textContent));
    assert.strictEqual($("fbk_off").textContent, "Forget This Folder");
    assert.strictEqual($("fbk_restore").textContent, "↩️ Restore From Backup Folder");
    // changes on a Free phone stage nothing
    const st0 = plugin.calls.filter((c) => c === "stage").length;
    A.w.SiphonFolder.folder.changed(); await A.fire("pause");
    assert.strictEqual(plugin.calls.filter((c) => c === "stage").length, st0);
    // Pro again (Show Pro Again on a test build): the job is on and a backup is made
    await click("propreview", 600);
    assert.ok(A.w.SiphonPro.active);
    assert.strictEqual(plugin.st.pro, true);
    assert.ok(plugin.calls.some((c) => /^backupNow/.test(c)), "backed up once Pro is back");
    assert.strictEqual($("fbk_box").dataset.level, "ok");
    assert.ok($("fbk_pill").classList.contains("hidden") && !$("fbk_acts").classList.contains("hidden"));
    assert.ok(toasts.includes("✅ Pro Shown Again"));
  }
  // the status can't be read: the box says so (never "Checking…" for good)
  {
    const plugin = fakePlugin(); plugin.statusFail = "the plugin crashed";
    const A = await makeApp({ plugin });
    assert.strictEqual(A.$("fbk_title").textContent, "Couldn't Check Cloud Backup");
    assert.strictEqual(A.$("fbk_box").dataset.level, "warn");
    assert.ok(/The plugin crashed/.test(A.$("fbk_detail").textContent));
  }
  // no plugin (browser preview, older APK): no section
  {
    const A = await makeApp({ plugin: null });
    assert.ok(A.$("fbk").classList.contains("hidden"));
  }
  console.log("test145 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
