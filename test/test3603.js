// test3603 (R11 finding 9): Siphon iPhone 1.0.2 prep. The iPhone version is 1.0.2 (project.rb and the Xcode project it
// writes), the iOS minimum stays 16.0; What's New for iPhone 1.0.2 / Play 1.0.9 leads with the new look and repeats no line
// that shipped in iPhone 1.0.1; store/ios/release-1.0.2.md is written like 1.0.1's; and the Corkbark and Leaflitter iPhone
// store kits no longer list the App Store wording fixes commit 0500b934 made, nor a missing iPhone privacy section.
const assert = require("assert"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const rb = read("app/ios/scripts/project.rb"), pbx = read("app/ios/App/App.xcodeproj/project.pbxproj");
assert.ok(rb.includes('"MARKETING_VERSION" => "1.0.5"'), "project.rb: 1.0.5 (1.0.4 is live; 1.0.3 is on branch siphon-ios-1.0.3 only)");
const vers = [...pbx.matchAll(/MARKETING_VERSION = ([^;]+);/g)].map((x) => x[1]);
assert.ok(vers.length >= 2 && vers.every((v) => v === "1.0.5"), `the Xcode project: 1.0.5 (${vers})`);
assert.ok(rb.includes('"IPHONEOS_DEPLOYMENT_TARGET" => "16.0"'), "the iOS minimum stays 16.0");
const n = JSON.parse(read("app/www/whatsnew.json")).notes.find((e) => e.ios === "1.0.2"); // (1.0.4's and 1.0.5's are newer, test3139)
assert.strictEqual(n.ios, "1.0.2"); assert.strictEqual(n.play, "1.0.9");
assert.ok(/new look/i.test(n.lines[0]), `leads with the new look (${n.lines[0]})`);
const r101 = read("store/ios/release-1.0.1.md");
const shipped = (r101.match(/```\n([\s\S]*?)```/) || [, ""])[1].split("\n").filter((l) => l.startsWith("•")).map((l) => l.slice(1).trim());
assert.ok(shipped.length > 5, "1.0.1's What's New read");
const key = (s) => s.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 4);
for (const l of n.lines) {
  for (const old of shipped) { const a = key(l), b = new Set(key(old)), same = a.filter((w) => b.has(w)).length; assert.ok(same < 3 || same / a.length < 0.5, `"${l}" repeats 1.0.1's "${old}"`); }
  assert.ok(!/Maintenance Days|Away Dates|Top Off/.test(l), `no 1.0.1 feature again (${l})`);
}
const r102 = read("store/ios/release-1.0.2.md");
assert.ok(/^# Siphon For iPhone 1\.0\.2/.test(r102) && /## What's New \(Paste Into App Store Connect\)/.test(r102) && /## Steps To Ship/.test(r102), "release-1.0.2.md, laid out like 1.0.1's");
const wn = (r102.match(/```\n([\s\S]*?)```/) || [, ""])[1];
assert.ok(wn.length > 100 && wn.length < 4000 && /new look/i.test(wn) && !/Maintenance Days|Away Dates/.test(wn), "its What's New: the new look, nothing from 1.0.1, under Apple's 4,000");
assert.ok(!/Google Play|Android/.test(wn), "no other platform named in the iPhone's What's New");
for (const f of ["store/ios-corkbark/listing.md", "store/ios-leaflitter/listing.md"]) {
  const s = read(f);
  assert.ok(!/Fixes Still To Make/.test(s) && !/has no such step yet/.test(s), `${f}: no stale Before Submitting fixes`);
  assert.ok(/0500b934/.test(s), `${f}: says which commit made them`);
}
assert.ok(!/add the iPhone wording in `privacy-iphone\.md` first/.test(read("store/ios-corkbark/listing.md")), "Corkbark: the privacy page already has its iPhone wording");
assert.ok(/On An iPhone/i.test(read("site/reptile-privacy.html")), "(and the page does)");
console.log("test3603 ok");
