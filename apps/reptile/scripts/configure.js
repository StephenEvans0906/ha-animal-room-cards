#!/usr/bin/env node
// Writes capacitor.config.json from app.config.json (the ONE place for the app's identity) and copies the shared
// reptile logic and the Pet Sitter Sheet (sitter.js, journal.js) into www/. Run before every `cap sync` (npm run sync does both).
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'app.config.json'), 'utf8'));
for (const k of ['appId', 'appName', 'background']) {
  if (!cfg[k]) { console.error(`app.config.json is missing "${k}"`); process.exit(1); }
}

const cap = {
  appId: cfg.appId,
  appName: cfg.appName,
  webDir: 'www',
  backgroundColor: cfg.background,
  // the app's code needs Chrome 80+ (optional chaining): an older Android System WebView gets webview-update.html instead of
  // a blank screen (docs/playbook/device-checks.md)
  android: { allowMixedContent: false, backgroundColor: cfg.background, minWebViewVersion: 80 },
  server: { errorPath: 'webview-update.html' },
  ios: { backgroundColor: cfg.background },
  plugins: { LocalNotifications: { smallIcon: 'ic_stat_reptile', iconColor: cfg.accent || '#f0a344' } }
};
fs.writeFileSync(path.join(root, 'capacitor.config.json'), JSON.stringify(cap, null, 2) + '\n');
console.log(`capacitor.config.json: ${cap.appId} "${cap.appName}"`);

// www/config.js: the same identity for the web app (window.REPTILE_CONFIG), committed so it can be checked
const pub = Object.assign({}, cfg);
Object.keys(pub).forEach((k) => { if (k.startsWith('_')) delete pub[k]; }); // ("_" keys are notes)
fs.mkdirSync(path.join(root, 'www'), { recursive: true });
const js = 'window.REPTILE_CONFIG = ' + JSON.stringify(pub, null, 2) + ';\n';
const cfgPath = path.join(root, 'www', 'config.js');
if (!fs.existsSync(cfgPath) || fs.readFileSync(cfgPath, 'utf8') !== js) fs.writeFileSync(cfgPath, js);

const src = path.join(root, '..', '..', 'app', 'www', 'reptilelogic.js');
const www = path.join(root, 'www');
fs.mkdirSync(www, { recursive: true });
if (fs.existsSync(src)) {
  fs.copyFileSync(src, path.join(www, 'reptilelogic.js'));
  console.log('www/reptilelogic.js copied from app/www/reptilelogic.js');
} else {
  console.error('app/www/reptilelogic.js not found'); process.exit(1);
}

// the Pet Sitter Sheet (shared with Siphon and Leaflitter): app/www/sitter.js, and its PDF writer cards/journal.js,
// which the Vet Sheet (www/rvet.js) also lays its pages out with
// and Siphon's spreadsheet reader app/www/importer.js, which Import A Spreadsheet (www/rimport.js) reads files with
// and the store update check and What's New (app/www/appupdate.js, shared with Siphon and Leaflitter)
// and Add A Job (app/www/carejobs.js, the keeper's own jobs, shared with Siphon and Leaflitter)
// and Your Own Species' form and rules (apps/shared/ownspkit.js, shared with Leaflitter)
// and the weekly Automatic Backup (apps/shared/autobackup.js, shared with Leaflitter; Siphon's rules)
// and Cloud Backup, Pro (Siphon's app/www/drivebackup.js rules and apps/shared/cloudui.js, its card; shared with Leaflitter)
for (const [from, to] of [['app/www/sitter.js', 'sitter.js'], ['cards/journal.js', 'journal.js'], ['app/www/importer.js', 'importer.js'], ['app/www/appupdate.js', 'appupdate.js'], ['apps/shared/appkit.js', 'appkit.js'], ['app/www/carejobs.js', 'carejobs.js'], ['apps/shared/ownspkit.js', 'ownspkit.js'], ['apps/shared/autobackup.js', 'autobackup.js'], ['app/www/drivebackup.js', 'drivebackup.js'], ['apps/shared/cloudui.js', 'cloudui.js']]) {
  const p = path.join(root, '..', '..', from);
  if (!fs.existsSync(p)) { console.error(from + ' not found'); process.exit(1); }
  fs.copyFileSync(p, path.join(www, to));
  console.log('www/' + to + ' copied from ' + from);
}

// Cloud Backup's native side (Corkbark Pro): made from Siphon's SiphonBackup*.java by apps/shared/android/roombackup.js
// (only the names change), into the Android project as RoomBackup*.java (window.Capacitor.Plugins.RoomBackup)
{
  const javaDir = path.join(root, 'android', 'app', 'src', 'main', 'java', 'app', 'onemoretank', 'reptileroom');
  if (fs.existsSync(javaDir)) {
    const done = require(path.join(root, '..', 'shared', 'android', 'roombackup.js')).write(javaDir, { pkg: 'app.onemoretank.reptileroom', app: 'Corkbark', prefix: 'corkbark' });
    console.log('android RoomBackup*.java: ' + (done.length ? done.join(', ') + ' written' : 'up to date'));
  }
}

// www/link.js: the owner-only Home Assistant link (sign-in, two-way sync with the Reptile Room card and live sensor readings), for test builds
// only. A store build (REPTILE_RELEASE=1, and every iPhone build) gets none of it: no link.js, so no sign-in code or text.
const linkPath = path.join(www, 'link.js');
if (process.env.REPTILE_RELEASE === '1') {
  fs.rmSync(linkPath, { force: true });
  console.log('www/link.js: left out (store build)');
} else {
  const repo = path.join(root, '..', '..');
  const parts = ['app/www/haauth.js', 'app/www/sync.js', 'apps/shared/photosync.js', 'apps/shared/roomlink.js', 'apps/reptile/link/rlive.js', 'apps/reptile/link/rlink.js'];
  const js = '// GENERATED by apps/reptile/scripts/configure.js (test builds only): ' + parts.join(', ') + '\n' + parts.map((p) => fs.readFileSync(path.join(repo, p), 'utf8')).join('\n;\n');
  if (!fs.existsSync(linkPath) || fs.readFileSync(linkPath, 'utf8') !== js) fs.writeFileSync(linkPath, js);
  console.log('www/link.js: the owner-only Home Assistant link (test build)');
}

// ios/App/Reptile.xcconfig: the same identity for the Xcode project (gitignored, made again on every run). The project
// reads $(REPTILE_BUNDLE_ID), $(REPTILE_APP_NAME) and $(REPTILE_APP_GROUP) from it; no iOS file repeats them.
const iosApp = path.join(root, 'ios', 'App');
if (fs.existsSync(iosApp)) {
  const xc = [
    '// Made by apps/reptile/scripts/configure.js from app.config.json. Do not edit: change app.config.json and run it again.',
    'REPTILE_BUNDLE_ID = ' + cfg.appId,
    'REPTILE_APP_NAME = ' + cfg.appName,
    'REPTILE_APP_GROUP = group.$(REPTILE_BUNDLE_ID)',
    ''
  ].join('\n');
  const xcPath = path.join(iosApp, 'Reptile.xcconfig');
  if (!fs.existsSync(xcPath) || fs.readFileSync(xcPath, 'utf8') !== xc) fs.writeFileSync(xcPath, xc);
  console.log(`ios/App/Reptile.xcconfig: ${cfg.appId} "${cfg.appName}"`);
}
