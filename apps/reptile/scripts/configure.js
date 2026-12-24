#!/usr/bin/env node
// Writes capacitor.config.json from app.config.json (the ONE place for the app's identity) and copies the shared
// reptile logic into www/. Run before every `cap sync` (npm run sync does both).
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
  android: { allowMixedContent: false, backgroundColor: cfg.background },
  ios: { backgroundColor: cfg.background },
  plugins: { LocalNotifications: { smallIcon: 'ic_stat_reptile', iconColor: cfg.accent || '#e39b3f' } }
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
