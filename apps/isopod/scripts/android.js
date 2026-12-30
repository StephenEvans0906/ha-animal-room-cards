#!/usr/bin/env node
// Makes the Isopod Grove Android project: `npx cap add android` (once), then the overlay in native/android/
// (MainActivity, the Due Today widget, the launcher icon PNGs from scripts/make-icons.js), the test key, version and SDK levels, then `npx cap sync android`.
// Safe to run again and again. Run `node scripts/build.js` first (it writes www/ and capacitor.config.json).
// No dependencies; CI runs it in .github/workflows/isopod-apk.yml.
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const REPO = path.resolve(ROOT, '..', '..');
const AND = path.join(ROOT, 'android');
const APP = path.join(AND, 'app');
const OVERLAY = path.join(ROOT, 'native', 'android');
const SIPHON = path.join(REPO, 'app', 'android'); // Siphon's project: the test key and SDK levels come from here

const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.config.json'), 'utf8'));
const appId = cfg.appId;
if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(appId || '')) fail('app.config.json appId is not a valid Android package: ' + appId);
const bg = String((cfg.colors && cfg.colors.bg) || '#1b241d').replace('#', '').toUpperCase();
if (!/^[0-9A-F]{6}$/.test(bg)) fail('app.config.json colors.bg must be #rrggbb');

function fail(msg) { console.error('android.js: ' + msg); process.exit(1); }
function run(cmd) { console.log('> ' + cmd); execSync(cmd, { cwd: ROOT, stdio: 'inherit' }); }
function read(f) { return fs.readFileSync(f, 'utf8'); }
function write(f, s) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  if (fs.existsSync(f) && read(f) === s) return;
  fs.writeFileSync(f, s);
  console.log('  wrote ' + path.relative(ROOT, f));
}
function xml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, "\\'").replace(/"/g, '\\"'); }
function fill(s) { return s.replace(/__PKG__/g, appId).replace(/__APPID__/g, appId).replace(/__BG__/g, bg); }

// 1. the generated project
if (!fs.existsSync(path.join(ROOT, 'capacitor.config.json'))) fail('no capacitor.config.json: run `node scripts/build.js` first');
if (!fs.existsSync(path.join(ROOT, 'www', 'index.html'))) fail('no www/index.html: run `node scripts/build.js` first');
if (!fs.existsSync(path.join(AND, 'app', 'build.gradle'))) run('npx cap add android');

// 2. the overlay: Java into the app's package, resources as they are
const javaDir = path.join(APP, 'src', 'main', 'java', ...appId.split('.'));
for (const f of fs.readdirSync(path.join(OVERLAY, 'java'))) {
  if (f.endsWith('.java')) write(path.join(javaDir, f), fill(read(path.join(OVERLAY, 'java', f))));
}
// Cloud Backup's native side (Leaflitter Pro): RoomBackup*.java, made from Siphon's SiphonBackup*.java (only the names change)
for (const f of require(path.join(REPO, 'apps', 'shared', 'android', 'roombackup.js')).write(javaDir, { pkg: appId, app: cfg.appName || 'Leaflitter', prefix: 'leaflitter' })) console.log('  wrote ' + f);
(function copyRes(from, to) {
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copyRes(a, b);
    else if (e.name.endsWith('.xml')) write(b, fill(read(a)));
    else { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); }
  }
})(path.join(OVERLAY, 'res'), path.join(APP, 'src', 'main', 'res'));
// the launcher icon used to be a vector (drawable/iso_launcher_fg.xml); it is PNGs now, and both can't share a name
for (const f of ['drawable/iso_launcher_fg.xml']) {
  const p = path.join(APP, 'src', 'main', 'res', f);
  if (fs.existsSync(p)) { fs.unlinkSync(p); console.log('  removed ' + path.relative(ROOT, p)); }
}

// 3. names: the Play build is appName, test builds (debug, app ID + ".test") are testName
const stringsFile = path.join(APP, 'src', 'main', 'res', 'values', 'strings.xml');
let strings = read(stringsFile);
for (const k of ['app_name', 'title_activity_main']) {
  strings = strings.replace(new RegExp('(<string name="' + k + '">)[^<]*(</string>)'), '$1' + xml(cfg.appName) + '$2');
}
write(stringsFile, strings);
write(path.join(APP, 'src', 'debug', 'res', 'values', 'strings.xml'),
  "<?xml version='1.0' encoding='utf-8'?>\n<resources>\n" +
  '    <!-- test builds from GitHub: their own name, so they can sit beside the Play Store app -->\n' +
  '    <string name="app_name">' + xml(cfg.testName) + '</string>\n' +
  '    <string name="title_activity_main">' + xml(cfg.testName) + '</string>\n</resources>\n');

// 3b. test builds only (the debug source set): Home Assistant's sign-in hands the one-time code back to the app at
// <appId>://auth-callback (the owner-only link: apps/shared/roomlink.js, site/link/leaflitter/). A store build never has it.
write(path.join(APP, 'src', 'debug', 'AndroidManifest.xml'),
  '<?xml version="1.0" encoding="utf-8"?>\n<!-- made by scripts/android.js: test builds only, merged into MainActivity -->\n' +
  '<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n    <application>\n' +
  '        <activity android:name=".MainActivity" android:exported="true">\n            <intent-filter>\n' +
  '                <action android:name="android.intent.action.VIEW" />\n                <category android:name="android.intent.category.DEFAULT" />\n' +
  '                <category android:name="android.intent.category.BROWSABLE" />\n' +
  '                <data android:scheme="' + appId + '" android:host="auth-callback" />\n' +
  '            </intent-filter>\n        </activity>\n    </application>\n</manifest>\n');

// 4. the test key: Android's standard debug key (not a secret), shared with Siphon so every test APK installs over the last
const key = path.join(SIPHON, 'app', 'debug.keystore');
if (!fs.existsSync(key)) fail('missing ' + key);
fs.copyFileSync(key, path.join(APP, 'debug.keystore'));

// 5. build.gradle: version from CI, the .test suffix and test key for debug builds, no shrinking
const gradleFile = path.join(APP, 'build.gradle');
let g = read(gradleFile);
g = g.replace(/^(\s*)versionCode\b.*$/m, '$1versionCode((System.getenv("VERSION_CODE") ?: "1") as Integer)');
g = g.replace(/^(\s*)versionName\b.*$/m, '$1versionName(System.getenv("VERSION_NAME") ?: "1.0." + (System.getenv("VERSION_CODE") ?: "1"))');
if (!/targetSdkVersion\s+rootProject/.test(g)) {
  g = g.replace(/^(\s*)(minSdkVersion rootProject\.ext\.minSdkVersion)$/m, '$1$2\n$1targetSdkVersion rootProject.ext.targetSdkVersion');
}
if (!/signingConfigs\s*\{/.test(g)) {
  g = g.replace(/^(\s*)buildTypes \{/m,
    '$1signingConfigs {\n' +
    '$1    // test builds share Siphon\'s key (Android\'s standard debug key, not a secret), so a new APK installs over the last\n' +
    '$1    testKey {\n' +
    "$1        storeFile file('debug.keystore')\n" +
    "$1        storePassword 'android'\n" +
    "$1        keyAlias 'androiddebugkey'\n" +
    "$1        keyPassword 'android'\n" +
    '$1    }\n' +
    '$1}\n' +
    '$1buildTypes {');
}
if (!/applicationIdSuffix/.test(g)) {
  g = g.replace(/^(\s*)buildTypes \{/m,
    '$1buildTypes {\n' +
    '$1    debug {\n' +
    '$1        applicationIdSuffix ".test"\n' +
    '$1        signingConfig signingConfigs.testKey\n' +
    '$1    }');
}
// store builds (roomapps-play.yml): the private upload key from the LEAFLITTER_UPLOAD_* secrets, only when UPLOAD_KEYSTORE is set
if (!/signingConfigs\.upload/.test(g)) {
  g = g.replace(/^(\s*)signingConfigs \{/m,
    '$1signingConfigs {\n' +
    '$1    if (System.getenv("UPLOAD_KEYSTORE")) {\n' +
    '$1        upload {\n' +
    '$1            storeFile file(System.getenv("UPLOAD_KEYSTORE"))\n' +
    '$1            storePassword System.getenv("UPLOAD_KEYSTORE_PASSWORD")\n' +
    '$1            keyAlias System.getenv("UPLOAD_KEY_ALIAS") ?: "upload"\n' +
    '$1            keyPassword System.getenv("UPLOAD_KEY_PASSWORD") ?: System.getenv("UPLOAD_KEYSTORE_PASSWORD")\n' +
    '$1        }\n' +
    '$1    }');
  g = g.replace(/^(\s*)release \{/m, '$1release {\n$1    if (System.getenv("UPLOAD_KEYSTORE")) signingConfig signingConfigs.upload');
}
if (!/signingConfigs\.upload/.test(g) || !/release \{\n\s*if \(System\.getenv\("UPLOAD_KEYSTORE"\)\) signingConfig/.test(g)) fail('build.gradle: could not add the upload signing config');
// Cloud Backup's nightly run (RoomBackupWorker), as Siphon's
if (!/androidx\.work:work-runtime/.test(g)) g = g.replace(/^(\s*)implementation project\(':capacitor-android'\)$/m, '$1implementation project(\':capacitor-android\')\n$1implementation "androidx.work:work-runtime:2.10.1"');
if (!/androidx\.work:work-runtime/.test(g)) fail('build.gradle: could not add WorkManager (Cloud Backup)');
g = g.replace(/minifyEnabled true/, 'minifyEnabled false'); // shrinking can break Capacitor plugins at run time
write(gradleFile, g);

// 6. variables.gradle: the SDK levels (and library versions) Siphon builds with
const varsFile = path.join(AND, 'variables.gradle');
let vars = read(varsFile);
for (const m of read(path.join(SIPHON, 'variables.gradle')).matchAll(/^\s*(\w+)\s*=\s*(.+?)\s*$/gm)) {
  const re = new RegExp('^(\\s*)' + m[1] + '\\s*=.*$', 'm');
  if (re.test(vars)) vars = vars.replace(re, '$1' + m[1] + ' = ' + m[2]);
  else vars = vars.replace(/\}\s*$/, '    ' + m[1] + ' = ' + m[2] + '\n}\n');
}
write(varsFile, vars);

// 7. the manifest: the Due Today widget
const manFile = path.join(APP, 'src', 'main', 'AndroidManifest.xml');
let man = read(manFile);
if (!/android:name="\.IsoWidget"/.test(man)) {
  man = man.replace(/(\s*)<\/application>/,
    '\n\n        <!-- Home screen widget: Due Today (IsoWidget.java draws what IsoWidgetPlugin.update saved) -->\n' +
    '        <receiver android:name=".IsoWidget" android:label="@string/widget_name" android:exported="false">\n' +
    '            <intent-filter>\n' +
    '                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />\n' +
    '            </intent-filter>\n' +
    '            <meta-data android:name="android.appwidget.provider" android:resource="@xml/iso_widget_info" />\n' +
    '        </receiver>$1</application>');
}
// Travel: after a time-zone change each daily reminder moves to its clock time where the phone is now, without opening
// the app (native/android/java/ReminderZoneReceiver.java, the same as Corkbark's; the plugin keeps the alarms)
if (!/android:name="\.ReminderZoneReceiver"/.test(man)) {
  man = man.replace(/(\s*)<\/application>/,
    '\n\n        <!-- Travel: daily reminders keep their clock time after a time-zone change (ReminderZoneReceiver.java) -->\n' +
    '        <receiver android:name=".ReminderZoneReceiver" android:exported="true">\n' +
    '            <intent-filter>\n' +
    '                <action android:name="android.intent.action.TIME_SET" />\n' +
    '                <action android:name="android.intent.action.TIMEZONE_CHANGED" />\n' +
    '            </intent-filter>\n' +
    '        </receiver>$1</application>');
}
if (!/android:name="\.ReminderZoneReceiver"/.test(man)) fail('AndroidManifest.xml: could not add the time-zone receiver');
// Leaflitter Pro through Google Play Billing (store builds), as Siphon's manifest says it
if (!/com\.android\.vending\.BILLING/.test(man)) man = man.replace(/(\s*)<uses-permission android:name="android\.permission\.INTERNET" \/>/, '$1<uses-permission android:name="android.permission.INTERNET" />$1<uses-permission android:name="com.android.vending.BILLING" />');
if (!/com\.android\.vending\.BILLING/.test(man)) fail('AndroidManifest.xml: could not add the BILLING permission');
// Bin Labels: a label's QR opens leaflitter://colony/<bin id> (through site/leaflitter/c/), which opens that colony
// (apps/isopod/src/isolabel.js, isoapp.js openLink). Every build, store builds too: it carries no test-only code.
if (!/android:scheme="leaflitter"/.test(man)) {
  man = man.replace(/(<activity\b[^>]*android:name="\.MainActivity"[\s\S]*?)(\s*)<\/activity>/,
    '$1\n            <!-- Bin Labels: a label\'s QR code opens that colony (isolabel.js) -->\n' +
    '            <intent-filter>\n' +
    '                <action android:name="android.intent.action.VIEW" />\n' +
    '                <category android:name="android.intent.category.DEFAULT" />\n' +
    '                <category android:name="android.intent.category.BROWSABLE" />\n' +
    '                <data android:scheme="leaflitter" android:host="colony" />\n' +
    '            </intent-filter>$2</activity>');
}
if (!/android:scheme="leaflitter"/.test(man)) fail('AndroidManifest.xml: could not add the bin label link');
// 📷 Take Photo: Android 11+ only shows apps the manifest asks about; this asks for the phone's camera app. No CAMERA
// permission: Capacitor's file chooser hands the picture to the system camera app (file in files/Pictures through the
// FileProvider, native/android/res/xml/file_paths.xml; MainActivity clears the originals at the next start)
if (!/android\.media\.action\.IMAGE_CAPTURE/.test(man)) {
  man = man.replace(/(\s*)<\/application>/, '$1</application>\n\n    <queries>\n        <intent>\n            <action android:name="android.media.action.IMAGE_CAPTURE" />\n        </intent>\n    </queries>');
}
if (!/android\.media\.action\.IMAGE_CAPTURE/.test(man)) fail('AndroidManifest.xml: could not add the camera query');
if (/android\.permission\.CAMERA"/.test(man)) fail('AndroidManifest.xml: CAMERA must not be declared (Capacitor would then need it at run time)');
// Android's own backup: photos out of Google's cloud backup (its 25 MB limit drops everything past it), the sign-in never
// moved (native/android/res/xml/data_extraction_rules.xml and backup_rules.xml; test1803)
if (!/android:dataExtractionRules=/.test(man)) man = man.replace(/<application\b/, '<application\n        android:dataExtractionRules="@xml/data_extraction_rules"\n        android:fullBackupContent="@xml/backup_rules"');
if (!/android:dataExtractionRules="@xml\/data_extraction_rules"/.test(man) || !/android:fullBackupContent="@xml\/backup_rules"/.test(man)) fail('AndroidManifest.xml: could not point the backup at the backup rules');
// Daily reminders are inexact (isoapp.js isExactNotification: false): take out the exact-alarm permission that
// @capacitor/local-notifications merges in, so Android never sends people to "Alarms & reminders" and Play asks no
// exact-alarm questions (Siphon's and Corkbark's manifests do the same)
if (!/xmlns:tools=/.test(man)) man = man.replace(/<manifest xmlns:android="http:\/\/schemas\.android\.com\/apk\/res\/android"/, '<manifest xmlns:android="http://schemas.android.com/apk/res/android"\n    xmlns:tools="http://schemas.android.com/tools"');
if (!/SCHEDULE_EXACT_ALARM" tools:node="remove"/.test(man)) man = man.replace(/(\s*)<uses-permission android:name="android\.permission\.INTERNET" \/>/, '$1<uses-permission android:name="android.permission.INTERNET" />$1<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" tools:node="remove" />');
if (!/xmlns:tools=/.test(man) || !/SCHEDULE_EXACT_ALARM" tools:node="remove"/.test(man)) fail('AndroidManifest.xml: could not remove the exact-alarm permission');
write(manFile, man);

// 8. web files and plugins into the project
run('npx cap sync android');
console.log('android.js: done (' + appId + ')');
