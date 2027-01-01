// Reptile app: Siphon is left as it was, and the Reptile app's identity lives in ONE place.
// - Siphon's app/ build: same app ID, same card files copied, its APK workflow never builds on apps/ changes, and
//   nothing under app/ points at apps/reptile (the Reptile app only READS app/www/reptilelogic.js).
// - apps/reptile/app.config.json is the only place the app ID and names are written: capacitor.config.json and
//   www/config.js are generated from it (and match it), build.gradle reads it, no XML repeats the ID or the name.
// - The Reptile workflow publishes only to reptile-latest.
const assert = require("assert");
const fs = require("fs"), path = require("path"), cp = require("child_process");
const R = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
// Siphon
const sCap = JSON.parse(R("app/capacitor.config.json"));
assert.strictEqual(sCap.appId, "app.siphon.tanks"); assert.strictEqual(sCap.appName, "Siphon");
assert.ok(/\["shared\.js", "share-card\.js", "calculators\.js", "journal\.js", "applayout\.js", "phototimeline\.js", "animal-room-cards\.js"\]/.test(R("app/scripts/copy-card.js")), "Siphon copies the same card files");
for (const wf of ["apk.yml", "play.yml", "ios.yml"]) { const y = R(".github/workflows/" + wf); assert.ok(!/apps\/(?!shared\/)/.test(y) && !/reptile-latest/.test(y), `${wf} doesn't build or publish the Reptile app`); }
const grepApp = cp.spawnSync("grep", ["-rl", "apps/reptile", path.join(__dirname, "../app"), "--exclude-dir=node_modules"], { encoding: "utf8" });
assert.strictEqual(grepApp.stdout.trim(), "", "nothing in app/ refers to apps/reptile");
// one place
const cfg = JSON.parse(R("apps/reptile/app.config.json"));
assert.ok(/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(cfg.appId), "a valid application ID");
assert.notStrictEqual(cfg.appId, sCap.appId);
assert.ok(cfg.freeAnimalLimit > 0);
cp.execFileSync(process.execPath, [path.join(__dirname, "../apps/reptile/scripts/configure.js")], { stdio: "ignore" });
const cap = JSON.parse(R("apps/reptile/capacitor.config.json"));
assert.strictEqual(cap.appId, cfg.appId); assert.strictEqual(cap.appName, cfg.appName); assert.strictEqual(cap.webDir, "www");
const pub = Object.fromEntries(Object.entries(cfg).filter(([k]) => !k.startsWith("_"))); // ("_" keys are notes)
assert.strictEqual(R("apps/reptile/www/config.js"), "window.REPTILE_CONFIG = " + JSON.stringify(pub, null, 2) + ";\n", "www/config.js matches app.config.json (run apps/reptile/scripts/configure.js)");
assert.strictEqual(R("apps/reptile/www/reptilelogic.js"), R("app/www/reptilelogic.js"), "the app runs the same rules as the dashboard card");
const gradle = R("apps/reptile/android/app/build.gradle");
assert.ok(/JsonSlurper\(\)\.parse\(file\('\.\.\/\.\.\/app\.config\.json'\)\)/.test(gradle) && /applicationId appConfig\.appId/.test(gradle), "build.gradle reads the ID from app.config.json");
const tracked = cp.execFileSync("git", ["ls-files", "apps/reptile"], { cwd: path.join(__dirname, ".."), encoding: "utf8" }).split("\n").filter((f) => f && !/app\.config\.json$|capacitor\.config\.json$|www\/config\.js$|package(-lock)?\.json$|\.(png|webp|jar|keystore)$/.test(f));
for (const f of tracked) { const t = fs.readFileSync(path.join(__dirname, "..", f), "utf8"); assert.ok(!t.includes(cfg.appId), `${f} repeats the app ID: keep it only in app.config.json`); }
// workflow
const wf = R(".github/workflows/reptile-apk.yml");
assert.ok(/branches: \[main\]/.test(wf), "builds from main");
assert.ok(!/app-latest|play-latest/.test(wf), "never touches Siphon's releases");
// the web app loads only its own files
const html = R("apps/reptile/www/index.html");
const srcs = [...html.matchAll(/src="([^"]+)"/g)].map((m) => m[1]);
assert.deepStrictEqual(srcs, ["config.js", "appkit.js", "appupdate.js", "carejobs.js", "reptilelogic.js", "rmodel.js", "rstore.js", "autobackup.js", "drivebackup.js", "cloudui.js", "rbilling.js", "rbreed.js", "rbreedui.js", "rgenetics.js", "rgeneticsui.js", "rfeeders.js", "journal.js", "sitter.js", "rsitter.js", "rlabel.js", "importer.js", "rimport.js", "ownspkit.js", "rgovee.js", "rclimate.js", "rshare.js", "rapp.js"]);
// billing: a copy of Siphon's rules with ids from app.config.json; Siphon's own file is untouched
assert.ok(!/siphon_pro|Siphon/.test(R("apps/reptile/www/rbilling.js").replace(/^\s*\/\/.*$/gm, "")), "no Siphon product or name in the Reptile billing code");
assert.ok(cfg.products && cfg.products.lifetime && cfg.products.sub);
console.log("test902 ok");
