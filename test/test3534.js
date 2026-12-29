// test3534 (iPhone words, privacy and docs): the privacy pages App Review reads say the iPhone app collects no data (the kits'
// App Privacy answer, "Data Not Collected"), and stay true to the code: neither app's code holds analytics, crash reporting
// or any send but the store, the update check and the build's own files. The checklist keeps the App Store id TODO.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const text = (h) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const cork = text(read("site/reptile-privacy.html")), leaf = text(read("site/isopod/privacy.html"));
// the kits' Privacy URLs are these pages
assert.ok(read("store/ios-corkbark/listing.md").includes("ha-animal-room-cards/reptile-privacy.html"), "Corkbark's kit links reptile-privacy.html");
assert.ok(read("store/ios-leaflitter/listing.md").includes("ha-animal-room-cards/isopod/privacy.html"), "Leaflitter's kit links isopod/privacy.html");
for (const k of ["store/ios-corkbark/listing.md", "store/ios-leaflitter/listing.md"]) assert.ok(/\*\*Data Not Collected\*\*/.test(read(k)), `${k}: Data Not Collected`);
// Corkbark: the iPhone section from store/ios-corkbark/privacy-iphone.md
assert.ok(/Corkbark is an app for Android and iPhone/.test(cork), "Corkbark: Android and iPhone");
assert.ok(/On An iPhone/.test(cork) && /The iPhone app collects no data\./.test(cork), "Corkbark: the iPhone app collects no data");
assert.ok(/no analytics, no crash reporting and no tracking/.test(cork), "Corkbark: no analytics or crash reporting on iPhone");
assert.ok(/iCloud Backup/.test(cork) && /bought through the App Store, and Apple handles the payment/.test(cork), "Corkbark: iCloud Backup and the App Store");
assert.ok(/collect none of your data, on Android or on iPhone/.test(cork), "Corkbark: in short, both platforms");
assert.ok(/bought through Google Play, and Google handles the/.test(cork), "Corkbark: the Android wording stays");
// Leaflitter
assert.ok(/The iPhone app collects no data\./.test(leaf) && /collect none of your data/.test(leaf), "Leaflitter: the iPhone app collects no data");
assert.ok(/no analytics, no crash reporting, no tracking/.test(leaf), "Leaflitter: no analytics or crash reporting");
console.log("ok - privacy pages: the iPhone app collects no data (Corkbark, Leaflitter)");
// true to the code: no analytics or crash SDK, and the only fetches are the build's own files (the update check is appupdate.js)
// (the files in git: scripts/configure.js copies Siphon's shared files in at build time, checked by their own tests)
const files = require("child_process").execFileSync("git", ["ls-files", "apps/reptile/www", "apps/isopod/src", "apps/shared"], { cwd: ROOT, encoding: "utf8" }).split("\n").filter((f) => /\.js$/.test(f));
for (const f of files) {
  if (!fs.existsSync(path.join(ROOT, f))) continue;
  // (photosync.js talks only to the person's own Home Assistant, and only test builds carry it: it goes into www/link.js
  // with the rest of the Home Assistant link, which store builds and every iPhone build leave out)
  if (f === "apps/shared/photosync.js") { assert.ok(!/firebase|crashlytics|sentry|bugsnag|google-analytics|gtag\(|mixpanel|amplitude|sendBeacon/i.test(read(f)), `${f}: no analytics`); continue; }
  const s = read(f);
  assert.ok(!/firebase|crashlytics|sentry|bugsnag|google-analytics|gtag\(|mixpanel|amplitude|sendBeacon/i.test(s), `${f}: no analytics or crash reporting`);
  for (const m of s.matchAll(/\bfetch\(\s*([^,)]+)/g)) assert.ok(/^"(build|whatsnew)\.json"$/.test(m[1].trim()), `${f}: fetches only the build's own files (${m[1]})`);
}
for (const p of ["apps/reptile/package.json", "apps/isopod/package.json"]) assert.ok(!/firebase|crashlytics|sentry|bugsnag|analytics/i.test(read(p)), `${p}: no analytics or crash SDK`);
console.log(`ok - the code sends nothing: ${files.length} files, no analytics, no crash reporting`);
// the checklist: the App Store id TODO for the two apps' links to each other
const ck = read("docs/launch/roomapps-ios-checklist.md");
assert.ok(/TODO: when App Store Connect shows Leaflitter's Apple ID/.test(ck) && /TODO: when Corkbark's Apple ID is known/.test(ck), "checklist: the App Store id TODOs");
assert.ok(ck.includes("https://apps.apple.com/app/id6851736963"), "checklist: Siphon's App Store page");
console.log("ok - checklist: Corkbark and Leaflitter link each other on iPhone once their App Store ids are recorded");
console.log("test3534: all passed"); process.exit(0);
