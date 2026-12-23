// Automatic folder backup, the rules (test140): copy names, which copies are kept (7 daily + 4 weekly, 2 photo copies,
// other files never touched), the week rule, where the folder is, the status line's date, and what the status says in
// every state (off, Pro needed, permission lost, folder gone, 2 failed runs, nothing backed up for 3 days, one failure,
// up to date). Pure functions from app/www/drivebackup.js.
const assert = require("assert");
const FB = require("../app/www/drivebackup.js");

// names: what SiphonBackupCore.java writes, read back
const t = new Date(2026, 11, 22, 3, 14, 9).getTime();
assert.strictEqual(FB.nameFor(t), "siphon-auto-2026-12-22-0314.json");
assert.strictEqual(FB.nameFor(t, "lists", true), "siphon-auto-2026-12-22-031409.json");
assert.strictEqual(FB.nameFor(t, "photos"), "siphon-photos-2026-12-22-0314.json");
const pn = FB.parseName("siphon-auto-2026-12-22-0314.json");
assert.deepStrictEqual([pn.kind, pn.day, pn.at], ["lists", "2026-12-22", new Date(2026, 11, 22, 3, 14).getTime()]);
assert.strictEqual(FB.parseName("siphon-photos-2026-12-22-031409.json").kind, "photos");
for (const bad of ["siphon-backup-2026-12-22.json", "siphon-auto-2026-12-22-0314 (1).json", "siphon-auto-2026-13-01-0314.json", "siphon-auto-2026-12-22-2514.json", "notes.txt", "", null]) assert.strictEqual(FB.parseName(bad), null, `not ours: ${bad}`);

// weeks start on Monday: Mon Dec 21 2026 … Sun Dec 27 2026 are one week, Mon Dec 28 the next
const wk = (d) => FB.weekOf(d);
assert.strictEqual(new Date(2026, 11, 21).getDay(), 1, "Dec 21 2026 is a Monday");
for (const d of ["2026-12-22", "2026-12-25", "2026-12-27"]) assert.strictEqual(wk(d), wk("2026-12-21"), d);
assert.strictEqual(wk("2026-12-28"), wk("2026-12-21") + 1);
assert.strictEqual(wk("2026-12-20"), wk("2026-12-21") - 1, "Sunday before is the week before");

// retention: 40 days of nightly copies, 3 copies on the newest day, 2 photo copies plus an older one, a file of the person's
const names = [];
for (let i = 0; i < 40; i++) { const d = new Date(2026, 11, 22 - i, 3, 0); names.push(FB.nameFor(d.getTime())); }
names.push(FB.nameFor(new Date(2026, 11, 22, 9, 30).getTime()), FB.nameFor(new Date(2026, 11, 22, 14, 5).getTime()));
names.push("siphon-photos-2026-12-22-0300.json", "siphon-photos-2026-12-15-0300.json", "siphon-photos-2026-12-01-0300.json", "my-notes.json", "siphon-backup-2026-12-01.json");
const p = FB.plan(names);
const keepLists = p.keep.filter((n) => /auto/.test(n));
// daily: Dec 22 (the 14:05 copy, the newest that day) … Dec 16: 7 days
assert.deepStrictEqual(keepLists.slice(0, 7), ["siphon-auto-2026-12-22-1405.json", "siphon-auto-2026-12-21-0300.json", "siphon-auto-2026-12-20-0300.json", "siphon-auto-2026-12-19-0300.json", "siphon-auto-2026-12-18-0300.json", "siphon-auto-2026-12-17-0300.json", "siphon-auto-2026-12-16-0300.json"]);
// weekly: the newest copy of each of the 4 weeks before (Dec 15 is in the week of Dec 14; then Dec 13, Dec 6, Nov 29)
assert.deepStrictEqual(keepLists.slice(7), ["siphon-auto-2026-12-15-0300.json", "siphon-auto-2026-12-13-0300.json", "siphon-auto-2026-12-06-0300.json", "siphon-auto-2026-11-29-0300.json"]);
assert.strictEqual(keepLists.length, FB.KEEP_DAYS + FB.KEEP_WEEKS);
assert.deepStrictEqual(p.keep.filter((n) => /photos/.test(n)), ["siphon-photos-2026-12-22-0300.json", "siphon-photos-2026-12-15-0300.json"]);
assert.ok(p.remove.includes("siphon-photos-2026-12-01-0300.json") && p.remove.includes("siphon-auto-2026-12-22-0930.json") && p.remove.includes("siphon-auto-2026-12-22-0300.json"));
assert.ok(!p.remove.includes("my-notes.json") && !p.keep.includes("my-notes.json") && !p.remove.includes("siphon-backup-2026-12-01.json"), "other files are never touched");
assert.strictEqual(p.keep.length + p.remove.length, names.length - 2);
// few copies: all kept; a gap of weeks still keeps the newest; none: nothing
assert.deepStrictEqual(FB.plan(["siphon-auto-2026-12-22-0300.json", "siphon-auto-2026-10-01-0300.json"]).remove, []);
assert.deepStrictEqual(FB.plan([]), { keep: [], remove: [] });
assert.deepStrictEqual(FB.plan(["x.json"]), { keep: [], remove: [] });
// running the plan again on what it kept removes nothing more (stable)
assert.deepStrictEqual(FB.plan(p.keep).remove, []);

// where the folder is
assert.strictEqual(FB.providerName("com.google.android.apps.docs.storage"), "Google Drive");
assert.strictEqual(FB.providerName("com.google.android.apps.docs.storage.legacy"), "Google Drive");
assert.strictEqual(FB.providerName("com.android.externalstorage.documents"), "This Phone");
assert.strictEqual(FB.providerName("com.microsoft.skydrive.content.StorageAccessProvider"), "OneDrive");
assert.strictEqual(FB.providerName("org.example.cloud", "My Cloud"), "My Cloud");
assert.strictEqual(FB.fmtWhen(new Date(2026, 11, 22, 3, 14).getTime()), "Tue, Dec 22 · 3:14 AM");
assert.strictEqual(FB.fmtWhen(NaN), "");

// status in every state
const now = new Date(2026, 11, 23, 10, 0).getTime();
const base = { uri: "content://com.google.android.apps.docs.storage/tree/x", kind: "tree", name: "Siphon Backups", provider: "com.google.android.apps.docs.storage", access: true, exists: true, runs: [{ at: now - 7 * 3600000, ok: true, by: "night" }], lastHash: "h1", lastGood: { at: new Date(2026, 11, 23, 3, 14).getTime(), name: "siphon-auto-2026-12-23-0314.json" }, staged: { hash: "h1" } };
assert.strictEqual(FB.health(null).level, "none");
assert.strictEqual(FB.health({ uri: "" }).title, "Cloud Backup Is Off");
let h = FB.health(base, now);
assert.strictEqual(h.level, "ok");
assert.strictEqual(h.title, "Last Backup: Wed, Dec 23 · 3:14 AM · Google Drive");
assert.strictEqual(h.detail, "Google Drive · Siphon Backups · Every Night And After Changes · Keeps 11 Copies · Up To Date");
h = FB.health({ ...base, staged: { hash: "h2" } }, now);
assert.ok(h.level === "ok" && !/Up To Date/.test(h.detail), "changes waiting for tonight: still fine, not 'up to date'");
// one backup file (Google Drive): no copy count
h = FB.health({ ...base, kind: "file", name: "Siphon Backup.json" }, now);
assert.ok(h.file && h.detail === "Google Drive · Siphon Backup.json · Every Night And After Changes · Up To Date", h.detail);
// a folder on the phone: fine, but it says the copies don't survive a lost phone
h = FB.health({ ...base, provider: "com.android.externalstorage.documents", name: "Download" }, now);
assert.ok(h.level === "ok" && /· This Phone$/.test(h.title) && /This Phone · Download/.test(h.detail) && /on this phone only: choose Google Drive/.test(h.detail), h.detail);
h = FB.health(base, now, false);
assert.ok(h.level === "pro" && h.title === "Cloud Backup Is Paused" && /^Last Backup: /.test(h.detail) && /Siphon Pro\. Restoring from it stays free/.test(h.detail), JSON.stringify(h));
h = FB.health({ ...base, access: false }, now);
assert.ok(h.level === "warn" && h.problem === "access" && h.title === "⚠️ Siphon Can't Reach The Backup Folder" && /Choose it again/.test(h.detail) && /^⚠️/.test(h.toast), JSON.stringify(h));
h = FB.health({ ...base, kind: "file", access: false }, now);
assert.strictEqual(h.title, "⚠️ Siphon Can't Reach The Backup File");
h = FB.health({ ...base, exists: false }, now);
assert.ok(h.level === "warn" && h.problem === "gone" && /moved or deleted\. Choose a place again\. Last backup: Wed, Dec 23 · 3:14 AM\./.test(h.detail), h.detail);
// another phone's backup there (picked to restore from): waiting, nothing written
h = FB.health({ ...base, hold: true }, now);
assert.ok(h.level === "hold" && /Another Phone/.test(h.title) && /Nothing is written until then/.test(h.detail));
h = FB.health({ ...base, hold: true, kind: "file" }, now);
assert.ok(/This File Has A Backup/.test(h.title) && /replaces what the file holds now/.test(h.detail));
const fail = (m, at = now) => ({ at, ok: false, by: "night", error: m });
h = FB.health({ ...base, runs: [...base.runs, fail("no space left")] }, now);
assert.ok(h.level === "note" && /No space left/.test(h.detail) && /tries again tonight/.test(h.detail), "one failure: a note, not an alarm");
// a night's retries (minutes apart) count once
h = FB.health({ ...base, runs: [...base.runs, fail("x", now - 40 * 60000), fail("x", now - 10 * 60000), fail("x")] }, now);
assert.strictEqual(h.level, "note", "retries the same night are one failure");
h = FB.health({ ...base, runs: [...base.runs, fail("x", now - 25 * 3600000), { at: now - 3 * 3600000, ok: true, skipped: true }, fail("drive said no.")] }, now);
assert.ok(h.level === "warn" && h.problem === "failed" && h.title === "⚠️ The Last 2 Backups Failed" && /^Drive said no\./.test(h.detail) && h.toast === "⚠️ The Last 2 Cloud Backups Failed: Drive said no", JSON.stringify(h));
assert.strictEqual(FB.failedTries([fail("a", now - 5 * 3600000), fail("b")]).length, 2);
h = FB.health({ ...base, runs: [fail("a", now - 9 * 3600000), fail("b", now - 5 * 3600000), { at: now, ok: true, by: "app" }] }, now);
assert.strictEqual(h.level, "ok", "a good run after failures clears it");
h = FB.health({ ...base, lastGood: { at: now - 4 * 86400000 }, staged: { hash: "h9" } }, now);
assert.ok(h.level === "warn" && h.problem === "stale" && h.title === "⚠️ No Backup For 4 Days", h.title);
h = FB.health({ ...base, lastGood: { at: now - 9 * 86400000 } }, now);
assert.strictEqual(h.level, "ok", "nothing changed since the last copy: an old copy is still up to date");
// the data couldn't be staged: said, never "Up To Date"
h = FB.health(base, now, true, { stageErr: "the phone's data looks damaged, so the last good backup was kept" });
assert.ok(h.level === "note" && /newest changes aren't backed up yet: the phone's data looks damaged/.test(h.detail), h.detail);
h = FB.health({ ...base, lastGood: { at: now - 5 * 86400000 } }, now, true, { stageErr: "no space" });
assert.ok(h.level === "warn" && h.problem === "stale" && /No space\./.test(h.detail), h.detail);
h = FB.health({ ...base, lastGood: null, runs: [] }, now);
assert.strictEqual(h.title, "No Backup Yet");
console.log("test140 ok");
