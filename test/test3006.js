// test3006 (Duet R5 finding 16): Leaflitter's store listing, press page and privacy page say a bin label's QR code opens
// the app directly (leaflitter://colony/<id>, apps/isopod/src/isolabel.js), and that only labels printed before Dec 26,
// 2026 open a web page first; none still says every label scan opens a web page or needs the internet.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const listing = read("apps/isopod/store/listing.md"), press = read("site/leaflitter/press/index.html"), privacy = read("site/isopod/privacy.html"), label = read("apps/isopod/src/isolabel.js");
assert.ok(/const SCHEME = "leaflitter";/.test(label) && /\$\{SCHEME\}:\/\/colony\//.test(label), "the QR still holds leaflitter://colony/<id>");
for (const [n, t] of [["listing", listing], ["press page", press]]) {
  assert.ok(t.includes("• Works offline (bin labels open the app directly; labels printed before Dec 26, 2026 open a web page first)"), `${n}: labels open the app`);
  assert.ok(!/scanning a bin label opens a web page first/.test(t), `${n}: the old line is gone`);
}
assert.ok(/A bin label's QR code opens Leaflitter on that colony directly: scanning it needs no internet and visits no website\./.test(privacy), "privacy: new labels");
assert.ok(/Labels printed before December 26, 2026 hold a link to a page of this website/.test(privacy), "privacy: older labels");
assert.ok(!/A bin label's QR code opens a page of this website/.test(privacy), "privacy: the old sentence is gone");
console.log("test3006 ok");
