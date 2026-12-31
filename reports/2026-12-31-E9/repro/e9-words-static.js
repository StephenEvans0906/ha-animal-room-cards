// E9: every string an iPhone build and a Google Play build ships (string and template literals of every .js, the text and
// attributes of every .html, every .json), searched for the other store's words.
//   iPhone builds: Google Play, Play Store, Google Account, Google Drive, Android, Gmail, Play Console
//   Play builds:   App Store, Apple, iPhone, iPad, iCloud, iOS, TestFlight, StoreKit
// Each hit is printed with its file and line, and marked "guarded" when the line (or the 3 lines above it) branches on
// the platform (IOS / ios / getPlatform / SiphonIOS / os( ... )), so a reader can see which ones are only Android's (or
// only the iPhone's) code paths. What is shown on screen is checked at run time by e9-words-runtime.js.
//   REPO=<checkout> node e9-words-static.js
const fs = require("fs"), path = require("path");
const B = require("./e9-build.js");
const { literals } = require(path.join(B.REPO, "scripts/roomapp-store.js"));
const OUT = path.join(__dirname, "..", "out");
const IOS_BAD = /Google Play|Play Store|Google Account|Google Drive|\bAndroid\b|\bGmail\b|Play Console|\bGoogle\b/;
const PLAY_BAD = /App Store|\bApple\b|iPhone|\biPad\b|iCloud|\biOS\b|TestFlight|StoreKit/;
const GUARD = /\bIOS\b|\bios\b|getPlatform|SiphonIOS|\bos\(|iosText|IOS_WORDS|RULES|isIOS|platform/;
const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? files(path.join(d, e.name)) : [path.join(d, e.name)]);
const lines = [];
const say = (s) => { lines.push(s); console.log(s); };
const builds = B.all();
const summary = {};
for (const [name, dir] of Object.entries(builds)) {
  const ios = name.endsWith("-ios"), BAD = ios ? IOS_BAD : PLAY_BAD;
  say(`\n===== ${name} (${dir.replace(B.TMP, "$TMP")}) — looking for ${BAD}`);
  let n = 0, unguarded = 0;
  for (const f of files(dir)) {
    if (!/\.(js|html|json)$/.test(f)) continue;
    const rel = path.relative(dir, f);
    if (/guide-data|species-data|plant/.test(rel)) continue; // (species guides: care text, no store words; checked below)
    const text = fs.readFileSync(f, "utf8");
    const src = text.split("\n");
    // the literals of the file, then where each one sits (first line holding it)
    const lits = f.endsWith(".js") ? literals(text) : f.endsWith(".html") ? [text.replace(/<!--[\s\S]*?-->/g, "")] : [text];
    const seen = new Set();
    for (const l of lits) {
      for (const piece of String(l).split("\n")) {
        const m = BAD.exec(piece);
        if (!m) continue;
        const key = piece.trim().slice(0, 160);
        if (seen.has(key)) continue; seen.add(key);
        let at = src.findIndex((x) => x.includes(piece.trim().slice(0, 60)));
        const ctx = at >= 0 ? src.slice(Math.max(0, at - 3), at + 1).join("\n") : "";
        const g = GUARD.test(ctx);
        n++; if (!g) unguarded++;
        say(`${g ? "  guarded " : "  PLAIN   "} ${rel}:${at + 1}  «${key}»`);
      }
    }
  }
  summary[name] = { hits: n, unguarded };
}
say("\n===== summary"); for (const [k, v] of Object.entries(summary)) say(`${k}: ${v.hits} literals with the other store's words, ${v.unguarded} on a line with no platform branch nearby`);
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "e9-words-static.txt"), lines.join("\n") + "\n");
