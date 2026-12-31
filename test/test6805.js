// test6805 (E8 #9, #12, #13; E9 #7; E14 #12):
// - E8 #9: each app's stat strip (one button to Today) names every number it shows, not only Today's;
// - E8 #12: Siphon's Tank Journal chips and Calculators buttons, Leaflitter's Today bin name and + Log colony chips are 48px;
// - E8 #13: the Pet Sitter Sheet's "Making the preview…" on the white preview page is dark grey (#555 on #fff, 7.5:1);
// - E9 #7: Corkbark's and Leaflitter's privacy pages name the weekly Automatic Backup and Cloud Backup (Android, Pro);
//   Corkbark's iPhone section (and store/ios-corkbark/privacy-iphone.md) names Govee; Leaflitter's no longer says "If Pro is offered";
// - E14 #12: Corkbark More says "1,466 species", as the listing.
const assert = require("assert"), fs = require("fs"), path = require("path");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
assert.ok(/aria-label="Today: \$\{dueN \+ late\} Due\$\{late \? `, \$\{late\} Overdue` : ""\}\. \$\{live\.length\} \$\{live\.length === 1 \? "Tank" : "Tanks"\}\$\{fishN \? `, \$\{fishN\.toLocaleString\("en-US"\)\} Livestock` : ""\}"/.test(read("cards/applayout.js")), "Siphon's strip names Tanks and Livestock");
assert.ok(/Feeds"\} Overdue` : ""\}\$\{looks \? `, \$\{looks\} Need A Look` : ""\}\. \$\{m\.active\.length\} \$\{m\.active\.length === 1 \? "Animal" : "Animals"\}"/.test(read("apps/reptile/www/rapp.js")), "Corkbark's strip names the overdue feeds and Animals");
assert.ok(/\. \$\{c\.live\.length\} \$\{c\.live\.length === 1 \? "Colony" : "Colonies"\}\$\{anyCount \? `, \$\{tot\.toLocaleString\("en-US"\)\} Isopods` : ""\}"/.test(read("apps/isopod/src/isolayout.js")), "Leaflitter's strip names Colonies and Isopods");
assert.ok(/\.shchips \.segb \{ flex: 0 1 auto; min-height: 48px;/.test(read("cards/animal-room-cards.js")), "Tank Journal chips 48px");
const calc = read("cards/calculators.js");
assert.ok(/\.calc \.cxacts > button \{ flex: 1 1 auto; min-height: 48px; \}/.test(calc) && /\.calc \.cxseg \.segb \{ min-height: 48px;/.test(calc), "Calculators 48px");
const tend = read("apps/isopod/src/isotend.js");
assert.ok(/\.iso-tbn \{[^}]*min-height: 48px;/.test(tend) && /\.iso-lt \.iso-ltcols > \.k-chip \{ flex: none; min-height: 48px;/.test(tend), "Leaflitter 48px");
assert.ok(/#sitterov \.stprev \.sthint\{color:#555\}/.test(read("app/www/sitter.js")), "Making the preview… is readable");
const cp = read("site/reptile-privacy.html"), lp = read("site/isopod/privacy.html"), ci = read("store/ios-corkbark/privacy-iphone.md");
for (const [n, p] of [["Corkbark", cp], ["Leaflitter", lp]]) {
  assert.ok(/Automatic Backup once a week/.test(p) && /Cloud Backup \(Android, part of (Corkbark|Leaflitter) Pro, off until you turn it on\)/.test(p), n + ": both backups named");
  assert.ok(/Last updated December 31, 2026/.test(p), n + ": dated");
}
assert.ok(!/If Pro is offered/.test(lp) && /Leaflitter Pro \(optional\) is bought/.test(lp), "Leaflitter: Pro is on sale");
const iphone = cp.slice(cp.indexOf("<h2>On An iPhone</h2>"));
assert.ok(/Govee Sensors/.test(iphone) && /Bluetooth permission/.test(iphone) && /Cloud Backup is not\s+part of the iPhone app/.test(iphone), "Corkbark iPhone: Govee, and no Cloud Backup");
assert.ok(/Govee Sensors/.test(ci), "privacy-iphone.md the same");
assert.ok(read("apps/reptile/www/rapp.js").includes('"Temps and prey size for 1,466 species"'));
console.log("ok test6805");
