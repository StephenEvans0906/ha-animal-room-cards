// test7006 (Stephen, Jan 1 2027, decision 8d): Leaflitter's store listings, site, press kit, help, Pro sheet and App
// Review note no longer say Free has "every feature … except claims and holds": they name what Pro adds (unlimited
// colonies, claims and holds, Shipping Charged / Postage Paid, and Cloud Backup on Android: never in the iPhone text).
// Each listing's length is checked against its store's limit by test1311 / test3522.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const FILES = ["apps/isopod/store/listing.md", "store/ios-leaflitter/listing.md", "site/leaflitter/index.html", "site/leaflitter/press/index.html", "site/leaflitter/help/index.html", "apps/isopod/src/isoapp.js"];
for (const f of FILES) {
  const s = read(f);
  assert.ok(!/every feature[^.\n]{0,120}except claims/i.test(s) && !/everything else but Claims/i.test(s) && !/except Claims, Holds and Paid/.test(s), `${f}: no "every feature … except claims and holds"`);
  assert.ok(/claims and holds/i.test(s) && /Shipping Charged and Postage Paid/.test(s), `${f}: names claims and holds and Shipping Charged / Postage Paid`);
}
for (const f of ["apps/isopod/store/listing.md", "site/leaflitter/index.html", "site/leaflitter/press/index.html", "site/leaflitter/help/index.html"]) assert.ok(/unlimited colonies/i.test(read(f)) && /Cloud Backup/.test(read(f)), `${f}: unlimited colonies and Cloud Backup`);
const ios = read("store/ios-leaflitter/listing.md");
assert.ok(!/Cloud Backup to Google Drive|Google Drive/.test(ios.split("## App Review Information")[0].split("FREE, WITH AN OPTIONAL LEAFLITTER PRO")[1] || ""), "the iPhone listing doesn't promise Cloud Backup (Android only)");
assert.ok(/Pro adds unlimited colonies, Claims and Holds on sales/.test(ios), "the App Review note names what Pro adds");
assert.ok(/Free keeps <b>\$\{PRO\.limit\} active colonies<\/b> with the guide, breeder tools, Today, reminders, Money and backups\./.test(read("apps/isopod/src/isoapp.js")), "the Pro sheet");
console.log("test7006 ok");
