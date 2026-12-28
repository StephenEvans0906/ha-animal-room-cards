// R11 part K (4): every string the iPhone builds ship that says Google Play, Play Store, Android, APK or Google (not in
// comments): string literals and template literals of every .js (acorn), and the text and attributes of every .html, in
// the three iPhone web folders built the way codemagic.yaml builds them (scripts/roomapp-ios/web.sh: Corkbark, Leaflitter;
// app/ios/scripts/web.sh: Siphon). Builds them into OUT/work first.  REPO=<checkout> node ioswords.js
const fs = require("fs"), path = require("path"), cp = require("child_process");
const REPO = path.resolve(process.env.REPO || "/root/w/r11wK");
const W = path.resolve(__dirname, "../work"), OUT = path.resolve(__dirname, "../out");
const acorn = require(path.join(REPO, "node_modules/acorn")), walk = require(path.join(REPO, "node_modules/acorn-walk"));
const sh = (c) => cp.execSync(c, { cwd: REPO, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", shell: "/bin/bash" });
function build() {
  fs.mkdirSync(W, { recursive: true });
  sh(`rm -rf ${W}/leaf-ios && ISO_WWW=${W}/leaf-ios ISO_RELEASE=1 ISO_STORE=ios ISO_PRO_FOR_ALL=0 BUILD_NUMBER=9 GITHUB_SHA=c1ebc77 node apps/isopod/scripts/build.js && node scripts/roomapp-store.js ${W}/leaf-ios --name Leaflitter --id app.onemoretank.isopods`);
  sh(`node apps/reptile/scripts/configure.js >/dev/null && rm -rf ${W}/cork-ios && cp -r apps/reptile/www ${W}/cork-ios && rm -f ${W}/cork-ios/link.js && printf '{"number": 9, "commit": "c1ebc77", "date": "2026-12-28", "store": "ios", "proForAll": false}\\n' > ${W}/cork-ios/build.json && node scripts/roomapp-store.js ${W}/cork-ios --name Corkbark --id app.onemoretank.reptiles`);
  sh(`rm -rf ${W}/siphon-ios && cp -r app/www ${W}/siphon-ios && rm -rf ${W}/siphon-ios/card && mkdir ${W}/siphon-ios/card && for f in shared.js share-card.js calculators.js journal.js applayout.js phototimeline.js animal-room-cards.js; do cp cards/$f ${W}/siphon-ios/card/; done && cp apps/shared/appkit.js ${W}/siphon-ios/card/appkit.js && node app/ios/scripts/strip-ha.js ${W}/siphon-ios`);
}
const RE = /Google Play|Play Store|Play Console|\bPlay\b(?! (a|the|it|sound|video))|Android|\bAPK\b|\.apk\b|Google/;
function scanJs(f, src) {
  const hits = []; let ast;
  try { ast = acorn.parse(src, { ecmaVersion: "latest", locations: true, allowHashBang: true }); } catch (e) { return [{ line: 0, s: "PARSE ERROR " + e.message }]; }
  const add = (s, line) => { if (RE.test(s)) hits.push({ line, s: s.replace(/\s+/g, " ").slice(0, 220) }); };
  walk.full(ast, (n) => { if (n.type === "Literal" && typeof n.value === "string") add(n.value, n.loc.start.line); else if (n.type === "TemplateElement") add(n.value.cooked || n.value.raw, n.loc.start.line); });
  return hits;
}
function scanHtml(src) {
  const hits = []; const t = src.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, " ")).replace(/<script[\s\S]*?<\/script>/g, (m) => m.replace(/[^\n]/g, " ")).replace(/<style[\s\S]*?<\/style>/g, (m) => m.replace(/[^\n]/g, " "));
  t.split("\n").forEach((l, i) => { if (RE.test(l)) hits.push({ line: i + 1, s: l.trim().slice(0, 220) }); });
  return hits;
}
if (!process.argv.includes("--no-build")) build();
const out = [];
for (const d of ["siphon-ios", "cork-ios", "leaf-ios"]) {
  const files = sh(`find ${W}/${d} -type f \\( -name '*.js' -o -name '*.html' -o -name '*.json' \\)`).trim().split("\n");
  for (const f of files) {
    const src = fs.readFileSync(f, "utf8");
    const hits = /\.js$/.test(f) ? scanJs(f, src) : /\.html$/.test(f) ? scanHtml(src) : (RE.test(src) ? src.split("\n").map((l, i) => ({ line: i + 1, s: l.trim().slice(0, 200) })).filter((x) => RE.test(x.s)) : []);
    for (const h of hits) out.push(`${d}/${path.relative(path.join(W, d), f)}:${h.line}\t${h.s}`);
  }
}
fs.writeFileSync(path.join(OUT, "ios-words.tsv"), out.join("\n") + "\n");
console.log(out.length + " strings (not comments) in the iPhone web folders name Google Play / Play Store / Android / APK / Google; list in out/ios-words.tsv");
