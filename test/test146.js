// Automatic folder backup, the Android side (test146): checked for the pieces the app relies on (Java can't run here).
// The plugin is registered before the bridge starts, named SiphonBackup, and has every method drivebackup.js calls; the
// names it writes match drivebackup.js's pattern (and its removal guard refuses anything else); copies are new files
// read back and compared; the nightly WorkManager job is unique, kept when set again, and only for Pro with a folder;
// the persisted folder permission is taken and the old one given back; the staged copy and the folder settings are kept
// out of Android's own backup (photos could pass its 25 MB limit), next to the Home Assistant sign-in exclusions;
// index.html loads drivebackup.js before app.js.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const FB = require("../app/www/drivebackup.js");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const J = "app/android/app/src/main/java/io/github/stephenevans0906/fishroom/";
const main = read(J + "MainActivity.java"), plug = read(J + "SiphonBackupPlugin.java"), core = read(J + "SiphonBackupCore.java"), worker = read(J + "SiphonBackupWorker.java");

// registered before super.onCreate
const reg = main.indexOf("registerPlugin(SiphonBackupPlugin.class)"), sup = main.indexOf("super.onCreate");
assert.ok(reg > 0 && reg < sup, "SiphonBackup is registered before the bridge starts");
assert.ok(/@CapacitorPlugin\(name = "SiphonBackup"\)/.test(plug));
// every method the JS side calls exists as a @PluginMethod
const js = read("app/www/drivebackup.js") + read("app/www/app.js");
const used = [...new Set([...js.matchAll(/\b(?:P|FB)\.(pickFolder|pickFile|status|configure|stage|backupNow|list|read|remove|forget)\(/g)].map((m) => m[1]))];
assert.ok(used.length >= 10, used.join(","));
for (const m of used) assert.ok(new RegExp(`@PluginMethod\\s+public void ${m}\\(PluginCall call\\)`).test(plug), `plugin method ${m}`);
// slow work off the bridge thread
assert.ok(/Executors\.newSingleThreadExecutor\(\)/.test(plug) && /io\.execute\(/.test(plug));
// the picker: a folder (tree), with a lasting read + write permission
assert.ok(/ACTION_OPEN_DOCUMENT_TREE/.test(plug) && /FLAG_GRANT_PERSISTABLE_URI_PERMISSION/.test(plug) && /@ActivityCallback/.test(plug));
assert.ok(/ACTION_CREATE_DOCUMENT/.test(plug) && /ACTION_OPEN_DOCUMENT\b/.test(plug) && /EXTRA_TITLE, "Siphon Backup\.json"/.test(plug), "one backup file: made new (Google Drive's save-as) or an existing one");
assert.ok((plug.match(/@ActivityCallback/g) || []).length === 2 && /setTarget\(getContext\(\), t, "file", hold\)/.test(plug) && /setTarget\(getContext\(\), t, "tree", hold\)/.test(plug));
assert.ok(/takePersistableUriPermission\(t, flags\)/.test(core) && /releasePersistableUriPermission\(old, flags\)/.test(core), "takes the new folder's permission, gives back the old");
assert.ok(/call\.reject\("cancelled", "CANCELLED"\)/.test(plug), "a backed-out picker is 'cancelled' (the app says Nothing Changed)");

// names: the Java format string makes what drivebackup.js parses
const fmt = /String\.format\(Locale\.US, "siphon-%s-%04d-%02d-%02d-%02d%02d"/.test(core) && /"%02d", k\.get\(Calendar\.SECOND\)/.test(core);
assert.ok(fmt, "Java names: siphon-<auto|photos>-YYYY-MM-DD-HHMM[SS].json");
const sample = (kind, sec) => `siphon-${kind}-2026-12-22-0314${sec ? "09" : ""}.json`;
for (const [k, s] of [["auto", false], ["auto", true], ["photos", false], ["photos", true]]) assert.ok(FB.parseName(sample(k, s)), sample(k, s));
// the Java removal guard is the same pattern
const ours = /Pattern\.compile\("([^"]+)"\)/.exec(core)[1].replace(/\\\\/g, "\\");
const re = new RegExp(ours);
for (const n of ["siphon-auto-2026-12-22-0314.json", "siphon-photos-2026-12-22-031409.json"]) assert.ok(re.test(n), n);
for (const n of ["siphon-backup-2026-12-22.json", "notes.json", "siphon-auto-2026-12-22-0314 (1).json"]) assert.ok(!re.test(n), `refused: ${n}`);

// copies: always a new file, written then read back and compared (SHA-256), deleted again if it doesn't match
assert.ok(/DocumentsContract\.createDocument\(/.test(core) && /MessageDigest\.getInstance\("SHA-256"\)/.test(core) && /Arrays\.equals\(want, digest\(back\)\)/.test(core));
assert.ok(/catch \(Exception e\) \{\s*try \{ DocumentsContract\.deleteDocument\(r, doc\)/.test(core), "a bad copy is removed");
assert.ok(!/openOutputStream\([^)]*"wa"/.test(core), "never appends (Drive's provider may not)");
// nothing new: no copy (the fingerprints the app stages)
assert.ok(/if \(!isFile\(c\) && !listsNew && !photosNew\) return record\(c, res\.put\("ok", true\)\.put\("skipped", true\)\)/.test(core));
// file mode: rewrites the one file ("wt", else "w") and reads it back; never removes anything there
assert.ok(/openOutputStream\(t, "wt"\); \} catch \(Exception e\) \{ out = r\.openOutputStream\(t, "w"\)/.test(core) && /the backup file didn't read back the same/.test(core));
assert.ok(/if \(!OURS\.matcher\(name\)\.matches\(\) \|\| isFile\(c\)\) throw/.test(core));
// the hold: the automatic runs never write to a place holding another phone's backup; Back Up Now (force) ends it
assert.ok(/if \(!force && p\.getBoolean\("hold", false\)\) return/.test(core) && /if \(force\) p\.edit\(\)\.putBoolean\("hold", false\)/.test(core));
// this phone's copies are remembered after they were checked (the app only prunes those)
assert.ok(/String name = copyInto\(c, t, lists, "auto", now\);\s*mine\(c, name\);/.test(core) && /mine\(c, pn\);/.test(core) && /s\.put\("mine", /.test(core));
// a night's retries count once toward "failed twice"
assert.ok(/lastAt - at >= 2 \* 3600000L/.test(core));
// one lock for staging and copying (the app and the nightly job never write at once)
assert.ok((core.match(/synchronized \(LOCK\)/g) || []).length >= 2);
// staged files are written whole (temp + rename), meta last
assert.ok(/writeWhole\(new File\(d, "meta\.json"\), meta\)/.test(core) && core.indexOf('"latest.json"), lists') < core.indexOf('"meta.json"), meta'));

// the nightly job
assert.ok(/enqueueUniquePeriodicWork\(WORK, ExistingPeriodicWorkPolicy\.KEEP, req\)/.test(core));
assert.ok(/PeriodicWorkRequest\.Builder\(SiphonBackupWorker\.class, 24, TimeUnit\.HOURS\)/.test(core));
assert.ok(/if \(tree\(c\) == null \|\| !prefs\(c\)\.getBoolean\("pro", false\)\) \{ wm\.cancelUniqueWork\(WORK\); return; \}/.test(core), "only for Pro with a folder");
assert.ok(/if \("night"\.equals\(by\) && !p\.getBoolean\("pro", false\)\)/.test(core), "the night run checks Pro too");
assert.ok(/extends Worker/.test(worker) && /SiphonBackupCore\.run\(getApplicationContext\(\), "night", false\)/.test(worker));
assert.ok(/Result\.retry\(\)/.test(worker) && /getRunAttemptCount\(\) < 2/.test(worker), "a failed night run is retried, twice at most");
// two failed nightly runs: one notification (needs the notification permission on Android 13+)
assert.ok(/twoFailed\(keep\)/.test(core) && /POST_NOTIFICATIONS/.test(core) && /putBoolean\("noted", true\)/.test(core));
const gradle = read("app/android/app/build.gradle");
assert.ok(/implementation "androidx\.work:work-runtime:2\.\d+\.\d+"/.test(gradle), "WorkManager dependency");

// Android's own backup: the staged copy and the folder settings stay out; the Home Assistant sign-in exclusions stay
const rules = read("app/android/app/src/main/res/xml/data_extraction_rules.xml"), old = read("app/android/app/src/main/res/xml/backup_rules.xml");
for (const [name, x, n] of [["data_extraction_rules", rules, 2], ["backup_rules", old, 1]]) {
  assert.strictEqual((x.match(/<exclude domain="file" path="folder-backup" \/>/g) || []).length, n, name);
  assert.strictEqual((x.match(/<exclude domain="sharedpref" path="siphon_backup\.xml" \/>/g) || []).length, n, name);
  assert.strictEqual((x.match(/fishroom\/ha-auth\.json/g) || []).length, n, `${name} still keeps out the sign-in`);
}
assert.ok(/SiphonBackupCore\.PREFS|PREFS = "siphon_backup"/.test(core), "the excluded prefs file is the one used");
assert.ok(/new File\(c\.getFilesDir\(\), "folder-backup"\)/.test(core), "the excluded folder is the one used");

// the page loads the rules before the app
const html = read("app/www/index.html");
assert.ok(html.indexOf('<script src="drivebackup.js"></script>') > 0 && html.indexOf('<script src="drivebackup.js"></script>') < html.indexOf('<script src="app.js"></script>'));
console.log("test146 ok");
