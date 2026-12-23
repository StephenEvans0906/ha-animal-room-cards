// Wording Sweep (test500): "WC" is spelled out as "Water Change" everywhere a person reads it: the Fish card
// (tiles, header, quick buttons, tank popup, reminders), the app shell, the Android widgets and notifications, the
// help site and the store texts. Comments and code names (type "wc", data-wc) may still say wc.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const walk = (d, re) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name), re) : re.test(e.name) ? [path.join(d, e.name)] : []));
// code comments out (/* */, and // not inside a URL); HTML comments out
const noComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1").replace(/<!--[\s\S]*?-->/g, "");

const files = [
  "cards/animal-room-cards.js", "cards/shared.js", "cards/journal.js", "cards/share-card.js", "cards/calculators.js", "cards/applayout.js",
  ...walk("app/www", /\.(js|html)$/).filter((f) => !/problems\.js$|[\\/]card[\\/]/.test(f)), // problems.js: its word list for scrubbing
  ...walk("app/android/app/src/main/java", /\.java$/), ...walk("app/android/app/src/main/res", /\.xml$/),
  ...walk("site", /\.html$/), ...walk("store", /\.md$/), "docs/launch/release-notes.md",
];
const hits = [];
for (const f of files) {
  if (!fs.existsSync(path.join(ROOT, f))) continue;
  noComments(read(f)).split("\n").forEach((l, i) => { if (/\bWCs?\b/.test(l)) hits.push(`${f}:${i + 1}: ${l.trim().slice(0, 140)}`); });
}
assert.deepStrictEqual(hits, [], `"WC" a person can read:\n${hits.join("\n")}`);

// the texts that used to say WC, now in full
const fish = read("cards/animal-room-cards.js");
for (const s of ["Water Change As Needed", "`Water Change Overdue ${-left}d`", "\"Water Change Due Today\"", "`Water Change In ${left}d`", "Last Water Change ${", "`${wcN} Water Change${wcN > 1 ? \"s\" : \"\"} Due`", "nm(\"Water Change Due\"", "wc: \"Water Change\", feed: \"Feed\"", "<span class=\"qwc\">Water Change</span>"])
  assert.ok(fish.includes(s), "the Fish card says: " + s);
const kit = read("app/android/app/src/main/java/io/github/stephenevans0906/fishroom/WidgetKit.java");
assert.ok(/"Water Change " \+ fact/.test(kit) && /"💧 " \+ fact/.test(kit), "the Tank widget's fact is in full words (a drop icon only when the words can't fit)");
const small = read("app/android/app/src/main/res/layout/widget_nextup_small.xml");
assert.ok(/android:id="@\+id\/n_kind"[^/]*android:maxLines="2"/.test(small), "Next Up 1x1: \"Water Change\" may take two lines");
assert.ok(/\/\^Water Changes\? Due\//.test(read("app/www/app.js")), "the reminder line kind reads water change lines");
console.log("test500 ok");
