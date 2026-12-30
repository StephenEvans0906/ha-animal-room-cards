// corkpro 7: Cloud Backup's shared parts. Siphon's rules (app/www/drivebackup.js) give Corkbark and Leaflitter their own
// names through forApp() while Siphon's stay as they were; the native side (RoomBackup*.java) is Siphon's Java with only
// the names changed (apps/shared/android/roombackup.js): Corkbark's committed copy matches it, both apps register the
// plugin, have WorkManager for the nightly run and keep the staged copy out of Android's own backup; the copy lists and
// script tags carry drivebackup.js and cloudui.js.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const FB = require("../app/www/drivebackup.js");
const RB = require("../apps/shared/android/roombackup.js");

// Siphon unchanged
assert.ok(/^siphon-auto-2026-12-22-0314\.json$/.test(FB.nameFor(Date.parse("2026-12-22T03:14:00"))));
assert.ok(FB.parseName("siphon-auto-2026-12-22-0314.json"));
assert.strictEqual(FB.cfg.app, "Siphon"); assert.strictEqual(FB.cfg.format, "fish-room-backup");
const ST = { uri: "content://x/tree/y", kind: "tree", name: "Backups", access: true, exists: true, runs: [], mine: [] };
assert.ok(/comes with Siphon Pro/.test(FB.health(ST, Date.now(), false).detail));
// Corkbark / Leaflitter: their own names, and never another app's copies
for (const [prefix, app] of [["corkbark", "Corkbark"], ["leaflitter", "Leaflitter"]]) {
  const K = FB.forApp({ prefix, app, pro: `${app} Pro` });
  const n = K.nameFor(Date.parse("2026-12-22T03:14:00"));
  assert.strictEqual(n, `${prefix}-auto-2026-12-22-0314.json`);
  assert.strictEqual(K.nameFor(Date.parse("2026-12-22T03:14:00"), "photos"), `${prefix}-photos-2026-12-22-0314.json`);
  assert.ok(K.parseName(n) && !K.parseName("siphon-auto-2026-12-22-0314.json") && !FB.parseName(n), "each app reads only its own copies");
  const plan = K.plan([n, "siphon-auto-2026-12-01-0300.json", "notes.txt"], new Set([n]), Date.parse("2026-12-23T03:00:00"));
  assert.ok(!plan.remove.includes("siphon-auto-2026-12-01-0300.json"), "never removes another app's copy");
  const h = K.health(ST, Date.now(), false);
  assert.ok(new RegExp(`${app} Pro`).test(h.title + h.detail) && !/Siphon/.test(JSON.stringify(h)), JSON.stringify(h));
  const lost = K.health({ ...ST, access: false }, Date.now(), true);
  assert.ok(new RegExp(`${app} Can't Reach`).test(lost.title) && !/Siphon/.test(JSON.stringify(lost)), JSON.stringify(lost));
}
// the Java: Siphon's with only the names changed
const SRC = "app/android/app/src/main/java/io/github/stephenevans0906/fishroom";
const mk = RB.make({ pkg: "app.onemoretank.reptileroom", app: "Corkbark", prefix: "corkbark" });
const CORK = "apps/reptile/android/app/src/main/java/app/onemoretank/reptileroom";
for (const [name, text] of Object.entries(mk)) {
  assert.strictEqual(read(`${CORK}/${name}`), text, `${name} is up to date (run node apps/reptile/scripts/configure.js)`);
  assert.ok(!/Home Assistant|Siphon|siphon/.test(text.split("\n").slice(1).join("\n")), `${name}: no Siphon or Home Assistant words (past its GENERATED line)`);
  const sib = read(`${SRC}/${name.replace("Room", "Siphon")}`);
  // the same code once the names are put back
  const back = text.split("\n").slice(1).join("\n").replace(/RoomBackup/g, "SiphonBackup").replace(/corkbark/g, "siphon").replace(/Corkbark/g, "Siphon").replace(/^package [\w.]+;/m, "");
  const norm = (s) => s.replace(/^package [\w.]+;/m, "").replace(/\/\/.*$|\/\*[\s\S]*?\*\/|^\s*\*.*$/gm, "").replace(/Backup & (Phone Data|Restore)/g, "").replace(/\s+/g, " ");
  assert.strictEqual(norm(back), norm(sib), `${name}: the same code as Siphon's`);
}
assert.ok(/"corkbark_backup"/.test(mk["RoomBackupCore.java"]) && /"\^corkbark-\(auto\|photos\)-/.test(mk["RoomBackupCore.java"]) && /"Corkbark Backup\.json"/.test(mk["RoomBackupPlugin.java"]) && /name = "RoomBackup"/.test(mk["RoomBackupPlugin.java"]));
const leaf = RB.make({ pkg: "app.onemoretank.isopods", app: "Leaflitter", prefix: "leaflitter" });
assert.ok(/^\/\/ GENERATED[^\n]*\npackage app\.onemoretank\.isopods;/.test(leaf["RoomBackupCore.java"]) && /"Leaflitter Backup\.json"/.test(leaf["RoomBackupPlugin.java"]));
assert.throws(() => RB.make({ pkg: "bad pkg", app: "X", prefix: "x" }));
// registered, WorkManager, kept out of Android's backup
assert.ok(/registerPlugin\(RoomBackupPlugin\.class\)/.test(read(`${CORK}/MainActivity.java`)));
assert.ok(/registerPlugin\(RoomBackupPlugin\.class\)/.test(read("apps/isopod/native/android/java/MainActivity.java")));
assert.ok(/androidx\.work:work-runtime/.test(read("apps/reptile/android/app/build.gradle")));
assert.ok(/androidx\.work:work-runtime/.test(read("apps/isopod/scripts/android.js")) && /roombackup\.js/.test(read("apps/isopod/scripts/android.js")));
for (const [f, pref] of [["apps/reptile/android/app/src/main/res/xml/data_extraction_rules.xml", "corkbark"], ["apps/reptile/android/app/src/main/res/xml/backup_rules.xml", "corkbark"], ["apps/isopod/native/android/res/xml/data_extraction_rules.xml", "leaflitter"], ["apps/isopod/native/android/res/xml/backup_rules.xml", "leaflitter"]]) {
  const x = read(f);
  assert.ok(/path="folder-backup"/.test(x) && new RegExp(`path="${pref}_backup\\.xml"`).test(x), f);
}
// copied in and loaded
assert.ok(/drivebackup\.js/.test(read("apps/reptile/scripts/configure.js")) && /cloudui\.js/.test(read("apps/reptile/scripts/configure.js")));
assert.ok(/www\/drivebackup\.js/.test(read("apps/reptile/.gitignore")) && /www\/cloudui\.js/.test(read("apps/reptile/.gitignore")));
assert.ok(/<script src="drivebackup\.js"><\/script>\n<script src="cloudui\.js"><\/script>/.test(read("apps/reptile/www/index.html")));
assert.ok(/"app\/www\/drivebackup\.js": "lib\/drivebackup\.js"/.test(read("apps/isopod/scripts/build.js")) && /lib\/cloudui\.js/.test(read("apps/isopod/src/index.html")));
console.log("test5766 ok: Cloud Backup's shared rules and Java");
