// Store builds of Corkbark and Leaflitter (test1250): scripts/roomapp-store.js cuts the test-only code out of each app's
// web folder, and the result carries no test unlock, no "Test Build" label, no owner unlock and no Home Assistant, but
// the release name and app id. The check bites (an uncut folder fails it), and roomapps-play.yml builds the store config,
// fails fast without the four upload-key secrets, and never uploads to Google Play.
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
const R = require("../scripts/roomapp-store.js");
let failed = 0;
const check = (ok, msg) => { if (ok) console.log(`ok - ${msg}`); else { failed++; console.log(`FAIL - ${msg}`); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "roomapp-store-"));
const copy = (from, to) => fs.cpSync(path.join(ROOT, from), to, { recursive: true });
const cli = (dir, name, id) => cp.spawnSync(process.execPath, [path.join(ROOT, "scripts/roomapp-store.js"), dir, "--name", name, "--id", id], { encoding: "utf8" });
const all = (dir) => R.files(dir).map((f) => fs.readFileSync(f, "utf8")).join("\n");
try {
  // the marker cut itself
  check(R.strip("a/*@test*/b/*@end-test*/c<!--@test-->d<!--@end-test-->e") === "ace", "strip cuts JS and HTML test-only regions");
  let threw = 0; for (const t of ["a/*@test*/b", "a/*@end-test*/b", "/*@test*/a/*@test*/b/*@end-test*/"]) { try { R.strip(t); } catch (e) { threw++; } }
  check(threw === 3, "an unclosed, stray or nested marker is an error, not a silent cut");
  const lit = R.literals('// "Home Assistant" in a comment\nconst a = "one", b = `two ${x ? `three` : \'four\'} five`; /* "six" */ const r = /seven/.test(a); return /eight"/;');
  check(["one", "two ", "three", "four", " five"].every((s) => lit.includes(s)) && !lit.some((s) => /Home Assistant|six|seven|eight/.test(s)), "literals: strings and templates, not comments or regexes");

  // Corkbark: the committed www, as roomapps-play.yml stamps it
  const cork = path.join(tmp, "corkbark");
  copy("apps/reptile/www", cork);
  fs.rmSync(path.join(cork, "link.js"), { force: true }); // the test builds' owner-only link (gitignored): a store build's configure.js (REPTILE_RELEASE=1) leaves it out
  fs.copyFileSync(path.join(ROOT, "app/www/reptilelogic.js"), path.join(cork, "reptilelogic.js"));
  fs.writeFileSync(path.join(cork, "build.json"), JSON.stringify({ number: 41, commit: "abc1234", date: "2026-12-25", store: "play", proForAll: false }));
  const ccfg = JSON.parse(read("apps/reptile/app.config.json"));
  const before = R.check(cork, { name: ccfg.appName, id: ccfg.appId });
  check(before.some((p) => /Test Build/i.test(p)) && before.some((p) => /Home Assistant/.test(p)) && before.some((p) => /marker/.test(p)), "Corkbark uncut: the check finds the test unlock, the Home Assistant line and the markers");
  const rc = cli(cork, ccfg.appName, ccfg.appId);
  check(rc.status === 0, "Corkbark store build passes" + (rc.status ? `: ${rc.stderr}` : ""));
  const ct = all(cork);
  check(!/Unlock \(Test Build\)|Turn Off \(Test Build\)|Unlocked \(Test Build\)|Home Assistant Link|"protest"|"buildline": /.test(ct) && !ct.includes('case "protest"') && !ct.includes("@test"), "Corkbark store build: no test unlock, no 7-tap Home Assistant line, no markers");
  check(ccfg.appName === "Corkbark" && ccfg.appId === "app.onemoretank.reptiles" && /"appName": "Corkbark"/.test(fs.readFileSync(path.join(cork, "config.js"), "utf8")), "Corkbark release name and app id");
  check(ccfg.products && ccfg.products.lifetime === "reptile_pro" && ccfg.products.sub === "reptile_pro_sub", "Corkbark Play product ids are set");

  // Leaflitter: scripts/build.js as a store build (ISO_RELEASE=1), into a folder of its own
  const leaf = path.join(tmp, "leaflitter");
  const lb = cp.spawnSync(process.execPath, [path.join(ROOT, "apps/isopod/scripts/build.js")], { cwd: ROOT, encoding: "utf8", env: { ...process.env, ISO_WWW: leaf, ISO_RELEASE: "1", BUILD_NUMBER: "41", GITHUB_SHA: "abc1234def" } });
  check(lb.status === 0 && fs.existsSync(path.join(leaf, "index.html")), "Leaflitter store build made with ISO_RELEASE=1");
  const lcfg = JSON.parse(read("apps/isopod/app.config.json"));
  const ac = fs.readFileSync(path.join(leaf, "appconfig.js"), "utf8"), conf = JSON.parse(ac.slice(ac.indexOf("=") + 1).trim().replace(/;$/, ""));
  check(conf.appName === "Leaflitter" && conf.appId === "app.onemoretank.isopods" && conf.build.test === false && conf.build.store === "play" && conf.build.proForAll === false, "Leaflitter: release name, app id, a paid Play build");
  check(conf.proOnSale === true && lcfg.proOnSale === true && conf.products.lifetime === "isopod_pro" && conf.products.sub === "isopod_pro_sub", "Leaflitter sells Pro through Google Play with its product ids");
  check(!("releaseRepo" in conf) && !("apkName" in conf), "Leaflitter store build: no GitHub test-release details");
  const lbefore = R.check(leaf, { name: lcfg.appName, id: lcfg.appId });
  check(lbefore.some((p) => /owner/.test(p)) && lbefore.some((p) => /Preview Free/.test(p)), "Leaflitter uncut: the check finds the owner unlock and Preview Free");
  const rl = cli(leaf, lcfg.appName, lcfg.appId);
  check(rl.status === 0, "Leaflitter store build passes" + (rl.status ? `: ${rl.stderr}` : ""));
  const lt = all(leaf);
  check(!/Preview Free Version|Show Pro Again|on this test build|Pro On \(Test Build\)|Unlocked On This Test Build|Home Assistant Link|"owner"/.test(lt) && !lt.includes("@test"), "Leaflitter store build: no test switches, no owner unlock, no markers");
  const beta = path.join(tmp, "leafbeta");
  cp.spawnSync(process.execPath, [path.join(ROOT, "apps/isopod/scripts/build.js")], { cwd: ROOT, encoding: "utf8", env: { ...process.env, ISO_WWW: beta, ISO_RELEASE: "1", ISO_PRO_FOR_ALL: "1" } });
  check(/"proForAll": true/.test(fs.readFileSync(path.join(beta, "appconfig.js"), "utf8")), "Leaflitter closed-test build is stamped proForAll");
  const test = path.join(tmp, "leaftest");
  cp.spawnSync(process.execPath, [path.join(ROOT, "apps/isopod/scripts/build.js")], { cwd: ROOT, encoding: "utf8", env: { ...process.env, ISO_WWW: test, ISO_RELEASE: "" } });
  check(/"appName": "Leaflitter Test"/.test(fs.readFileSync(path.join(test, "appconfig.js"), "utf8")) && !/"store"/.test(fs.readFileSync(path.join(test, "appconfig.js"), "utf8")), "a test build still has the test name and no store stamp");

  // the workflow: store config, signing from the four secrets per app, fail fast, a draft release, never Play itself
  const wf = read(".github/workflows/roomapps-play.yml");
  check(/^on:\s*\n\s*workflow_dispatch:/m.test(wf) && !/^\s*(push|pull_request|schedule):/m.test(wf), "roomapps-play: run by hand only");
  const names = ["UPLOAD_KEYSTORE_B64", "UPLOAD_KEYSTORE_PASSWORD", "UPLOAD_KEY_ALIAS", "UPLOAD_KEY_PASSWORD"];
  check(["CORKBARK", "LEAFLITTER"].every((p) => names.every((n) => wf.includes(`secrets.${p}_${n}`))), "the four upload-key secrets for each app");
  const first = wf.indexOf("Check the upload key secrets are there"), co = wf.indexOf("actions/checkout");
  check(first > 0 && first < co && /missing="\$missing \$\{P\}_UPLOAD_KEYSTORE_B64"/.test(wf) && /::error::Missing repository secrets/.test(wf), "missing secrets fail first, naming them");
  check(/"store": "play", "proForAll": %s/.test(wf) && /ISO_RELEASE: "1"/.test(wf) && (wf.match(/roomapp-store\.js www --name "\$APP_NAME" --id "\$APP_ID"/g) || []).length === 2, "store config stamped and cut for both apps");
  check(/VERSION_CODE: \$\{\{ github\.run_number \}\}/.test(wf) && /export VERSION_NAME="\$\(node "\$GITHUB_WORKSPACE\/scripts\/roomapp-version\.js"/.test(wf) && !/VERSION_NAME: "1\.0"/.test(wf) && /bundleRelease assembleRelease/.test(wf), "versionCode = run number (only goes up), versionName from whatsnew.json (E1 #4), .aab and a universal APK");
  check(/tag="\$TAG"; aab="\$APP\.aab"/.test(wf) && /gh release create "\$tag" --draft/.test(wf) && /TAG: \$\{\{ inputs\.app \}\}-play/.test(wf) && /actions\/upload-artifact/.test(wf), "the .aab goes to an artifact and the corkbark-play / leaflitter-play draft release");
  check(!/r0adkll|upload-google-play|androidpublisher|fastlane|supply/i.test(wf), "never uploads to Google Play itself");
  check(/CN=Android Debug/.test(wf) && /application-debuggable/.test(wf) && /application-label:'\$APP_NAME'/.test(wf), "the bundle is checked: upload key, not debuggable, release name");
  const g = read("apps/reptile/android/app/build.gradle"), aj = read("apps/isopod/scripts/android.js");
  check(/signingConfigs\.upload/.test(g) && /UPLOAD_KEY_PASSWORD/.test(g) && /VERSION_NAME/.test(g) && /signingConfigs\.upload/.test(aj) && /UPLOAD_KEY_PASSWORD/.test(aj) && /VERSION_NAME/.test(aj), "both apps sign release builds with the upload key and take VERSION_NAME");
  check(/com\.android\.vending\.BILLING/.test(read("apps/reptile/android/app/src/main/AndroidManifest.xml")) && /com\.android\.vending\.BILLING/.test(aj), "both apps ask for the BILLING permission");
  check(!fs.readdirSync(path.join(ROOT, "apps/reptile/android/app")).some((f) => /\.(jks|p12|keystore)$/.test(f) && f !== "debug.keystore"), "no upload key committed");
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failed) { console.log(`test1250: ${failed} failed`); process.exit(1); }
console.log("test1250: all passed");
