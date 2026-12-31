// Store updates and What's New: the files. site/app-versions.json (served by GitHub Pages) has every app and store with
// real versions or blanks, min never above latest, Siphon's App Store id; each app's whatsnew.json is valid (at most 3
// short lines, the current version's real notes, no "WC" or "tick"); every app loads appupdate.js (one copy, copied by the
// Corkbark and Leaflitter builds); the site build publishes the file; the docs carry the release and emergency steps.
const assert = require("assert");
const fs = require("fs"), os = require("os"), path = require("path");
const AU = require("../app/www/appupdate.js");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

const V = JSON.parse(read("site/app-versions.json"));
const rel = JSON.parse(read("docs/launch/releases.json"));
for (const app of ["siphon", "corkbark", "leaflitter"]) {
  assert.ok(V[app] && typeof V[app] === "object", `${app} is in the version file`);
  assert.strictEqual(typeof V[app].reason, "string");
  for (const st of ["play", "ios"]) {
    const e = V[app][st];
    assert.ok(e && typeof e === "object", `${app}.${st}`);
    for (const k of ["latest", "min"]) assert.ok(e[k] === "" || AU.valid(e[k]), `${app}.${st}.${k} is a version or blank`);
    if (e.latest && e.min) assert.ok(AU.cmp(e.min, e.latest) <= 0, `${app}.${st}: min is never above latest`);
    if (e.url) assert.ok(/^https:\/\//.test(e.url), `${app}.${st}.url is https`);
  }
}
assert.strictEqual(V.siphon.ios.id, "6851736963", "Siphon's App Store id");
assert.ok(/id=app\.siphon\.tanks$/.test(V.siphon.play.url));
assert.strictEqual(V.siphon.play.latest, rel.siphon.play.versionName, "Siphon Play latest = the version live (releases.json)");
assert.strictEqual(V.siphon.ios.latest, rel.siphon.ios.version, "Siphon iOS latest = the version live (releases.json)");
assert.ok(!V.corkbark.play.min && !V.leaflitter.play.min, "nobody is blocked today");
// today nobody on a released version is blocked
assert.strictEqual(AU.decide({ file: V, app: "siphon", store: "play", version: rel.siphon.play.versionName, ids: { package: "app.siphon.tanks" } }).kind, "none");
assert.strictEqual(AU.decide({ file: V, app: "siphon", store: "ios", version: rel.siphon.ios.version }).kind, "none");
assert.strictEqual(AU.decide({ file: V, app: "siphon", store: "play", version: "1.0.1", ids: { package: "app.siphon.tanks" } }).kind, "banner", "an old closed-test build is told, not blocked");

// the site build publishes it at the address the apps read
const { build } = require("../scripts/site-build.js");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "au-site-"));
try { build(path.join(ROOT, "site"), tmp, { playLive: false }); assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(tmp, "app-versions.json"), "utf8")), V, "published as app-versions.json"); }
finally { fs.rmSync(tmp, { recursive: true, force: true }); }
assert.strictEqual(AU.URL, "https://stephenevans0906.github.io/ha-animal-room-cards/app-versions.json");
assert.ok(/site\/\*\*/.test(read(".github/workflows/pages.yml")), "a change to site/ republishes Pages");

// the notes
for (const [f, app] of [["app/www/whatsnew.json", "siphon"], ["apps/reptile/www/whatsnew.json", "corkbark"], ["apps/isopod/src/whatsnew.json", "leaflitter"]]) {
  const n = JSON.parse(read(f));
  assert.ok(Array.isArray(n.notes) && n.notes.length, `${f}: notes`);
  for (const e of n.notes) {
    assert.ok(Array.isArray(e.lines) && e.lines.length >= 1 && e.lines.length <= 3, `${f}: 1-3 lines`);
    assert.ok(AU.valid(e.play || e.version) || AU.valid(e.ios), `${f}: a version`);
    for (const l of e.lines) {
      assert.ok(l.length <= 100, `${f}: short lines (${l})`);
      assert.ok(!/\bWC\b|\btick/i.test(l), `${f}: no "WC" or "tick" (${l})`);
      assert.ok(/[.!]$/.test(l), `${f}: sentences (${l})`);
    }
  }
}
const SN = JSON.parse(read("app/www/whatsnew.json")).notes, sn = SN.find((e) => e.ios === "1.0.2");
// (iPhone 1.0.5, the newest: iPad first. An iPhone-only entry (no play), so Play 1.0.11 still shows 1.0.4's lines.)
assert.ok(SN[0].ios === "1.0.5" && !SN[0].play && /^Now on iPad/.test(SN[0].lines[0]), "Siphon's newest notes: iPhone 1.0.5, iPad first");
assert.ok(!/Back Again|Android/i.test(SN[0].lines.join(" ")), "no Android-only line in the iPhone entry");
assert.strictEqual(AU.pickNotes(SN, "play", "1.0.11", "1.0.10").version, "1.0.11", "Play 1.0.11 skips the iPhone-only entry");
assert.ok(/daily summary/i.test(AU.pickNotes(SN, "play", "1.0.11", "1.0.10").lines[0]), "Play 1.0.11: 1.0.4's lines, the free daily reminder first");
assert.ok(/^Now on iPad/.test(AU.pickNotes(SN, "ios", "1.0.5", "1.0.4").lines[0]), "iPhone 1.0.5 shows its own lines");
// (1.0.4 / Play 1.0.11: the free daily reminder first, and nothing 1.0.2 already said)
const S4 = SN.find((e) => e.ios === "1.0.4");
assert.ok(S4 && S4.play === "1.0.11" && /daily summary/i.test(S4.lines[0]), "Siphon 1.0.4 / Play 1.0.11: the free daily reminder first");
assert.ok(AU.cmp(SN[0].ios, rel.siphon.ios.version) >= 0, "Siphon's newest iPhone notes are for the next (or, once it's out, the live) version");
// (Play 1.0.12, built from the same code as 1.0.11 was meant to be, shows the 1.0.11 entry: the newest no newer than it)
assert.ok(AU.cmp(S4.play, rel.siphon.play.versionName) <= 0 ? /daily summary/i.test(AU.pickNotes(SN, "play", rel.siphon.play.versionName, "1.0.10").lines[0]) : true, "the live Play build shows the newest Play lines");
// (The newest entry may be for a version already live, as 1.0.2 on iPhone is, until the next update adds its own. On Play its
// label may even trail the live build (1.0.9 vs 1.0.10): appupdate.js shows the newest entry no newer than the running version.)
assert.ok(sn && AU.cmp(sn.play, "1.0.9") >= 0, "Siphon 1.0.2's notes are still there");
// (iPhone 1.0.1 already said Maintenance Days, Away Dates and Top Off: 1.0.2 / Play 1.0.9 leads with the new look, R11 finding 9)
assert.ok(/new look/i.test(sn.lines[0]), "Siphon: the new look first");
assert.ok(!/Maintenance Days|Away Dates|Top Off/.test(sn.lines.join(" ")), "Siphon: no line that shipped in iPhone 1.0.1");

// every app loads it; one copy
assert.ok(/<script src="appupdate\.js"><\/script>\s*<script src="app\.js">/.test(read("app/www/index.html")), "Siphon loads appupdate.js");
assert.ok(/<script src="appupdate\.js"><\/script>/.test(read("apps/reptile/www/index.html")), "Corkbark loads it");
assert.ok(/\['app\/www\/appupdate\.js', 'appupdate\.js'\]/.test(read("apps/reptile/scripts/configure.js")), "Corkbark's configure.js copies it");
assert.ok(/www\/appupdate\.js/.test(read("apps/reptile/.gitignore")), "Corkbark's copy isn't committed");
assert.ok(/<script src="lib\/appupdate\.js"><\/script>/.test(read("apps/isopod/src/index.html")), "Leaflitter loads it");
assert.ok(/"app\/www\/appupdate\.js": "lib\/appupdate\.js"/.test(read("apps/isopod/scripts/build.js")), "Leaflitter's build copies it");
assert.ok(!fs.existsSync(path.join(ROOT, "apps/isopod/src/appupdate.js")), "no second copy in Leaflitter's src");
// Title Case on its buttons and titles; 48px; esc() on what it draws
const src = read("app/www/appupdate.js");
for (const t of ["Update Required", "Export My Data", "Got It", "What's New In ", "Is Available", ">Update<", ">Close<"]) assert.ok(src.includes(t), `says ${t}`);
assert.ok(/min-height:48px/.test(src));
assert.ok(/\$\{esc\(o\.name\)\} \$\{esc\(d\.latest\)\} Is Available/.test(src) && /\$\{esc\(why\)\}/.test(src), "file text is escaped");

// docs
const R = read("docs/launch/RELEASES.md");
assert.ok(/Bump `latest` in `site\/app-versions\.json` after the store version is live/.test(R), "RELEASES.md: the release step");
assert.ok(/## Emergency: Update Required \(raising `min`\)/.test(R) && /rarely/.test(R), "RELEASES.md: the emergency section");
const A = read("AGENTS.md");
for (const app of ["Siphon", "Corkbark", "Leaflitter"]) assert.ok(new RegExp(`  - ${app}: glue in`).test(A), `AGENTS.md: a line for ${app}`);
// the GitHub test-build check is untouched, and still only for test builds
assert.ok(/async function checkUpdate\(\) \{\n    if \(playBuild \|\| !native \|\| !P\.CapacitorHttp \|\| !buildNo/.test(read("app/www/app.js")));
console.log("test3139 ok");
