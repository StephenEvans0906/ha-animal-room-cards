// Corkbark and Leaflitter iPhone builds (test3521): the iOS projects pass App Store upload rules (arm64, no export question,
// iPhone only, like Siphon), the build scripts stamp an App Store build ("store": "ios") with the release flags that leave out
// the owner-only Home Assistant link, and the signing script signs the app and its widget with each app's own App Group and
// checks the bundle ids that apple.js asks Apple about. Nothing here talks to Apple or needs a Mac.
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process"), crypto = require("crypto"), assert = require("assert");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const cork = JSON.parse(read("apps/reptile/app.config.json")), leaf = JSON.parse(read("apps/isopod/app.config.json"));

// 1. Corkbark's committed Xcode project
const plist = read("apps/reptile/ios/App/App/Info.plist"), pbx = read("apps/reptile/ios/App/App.xcodeproj/project.pbxproj");
assert.ok(!plist.includes("armv7") && /<key>UIRequiredDeviceCapabilities<\/key>\s*<array>\s*<string>arm64<\/string>/.test(plist), "Corkbark: arm64 only");
assert.ok(/<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/.test(plist), "Corkbark: no export compliance question");
assert.ok(!pbx.includes("TARGETED_DEVICE_FAMILY = 1;") && (pbx.match(/TARGETED_DEVICE_FAMILY = "1,2";/g) || []).length === 4 && JSON.parse(read("store/ipad.json")).corkbark === true, "Corkbark: iPhone and iPad from 1.0.1 (store/ipad.json), app and widget, Debug and Release");
assert.ok(pbx.includes('PRODUCT_BUNDLE_IDENTIFIER = "$(REPTILE_BUNDLE_ID).widget";') && pbx.includes("ReptileWidget.appex in Embed Foundation Extensions"), "Corkbark: the widget is <appId>.widget and embedded");
const SUB = require("../scripts/roomapp-ios/submit.js");
assert.ok((pbx.match(/MARKETING_VERSION = 1\.0\.1;/g) || []).length === 4 && !/MARKETING_VERSION = (?!1\.0\.1;)/.test(pbx), "Corkbark: app and widget both version 1.0.1");
assert.strictEqual(SUB.VERSIONS.corkbark, "1.0.1", "submit.js sends Corkbark's project version");

// 2. Leaflitter's generated project: scripts/ios.js and add-widget.rb make the same choices
const ios = read("apps/isopod/scripts/ios.js"), rb = read("apps/isopod/native/ios/add-widget.rb");
assert.ok(ios.includes('replace(/<string>armv7<\\/string>/g, "<string>arm64</string>")') && ios.includes("<key>ITSAppUsesNonExemptEncryption</key>"), "Leaflitter: arm64 and no export question in the generated Info.plist");
assert.ok(ios.includes('IPAD.apply(fs.readFileSync(pbx, "utf8"), IPAD.ipad("leaflitter"))') && JSON.parse(read("store/ipad.json")).leaflitter === true && rb.includes('s["TARGETED_DEVICE_FAMILY"] = "1"') && !rb.includes('"1,2"'), "Leaflitter: the family from store/ipad.json (iPad on from 1.0.1), app and widget (add-widget.rb's iPhone-only widget is set after)");
assert.ok(ios.includes('const MARKETING_VERSION = "1.0.1";') && ios.includes(".replace(/MARKETING_VERSION = [^;\\n]*;/g, `MARKETING_VERSION = ${MARKETING_VERSION};`)") && rb.includes('s["MARKETING_VERSION"] = "1.0.1"'), "Leaflitter: app and widget version 1.0.1, set by ios.js");
assert.strictEqual(SUB.VERSIONS.leaflitter, "1.0.1", "submit.js sends Leaflitter's project version");
assert.ok(ios.indexOf("add-widget.rb") < ios.indexOf("TARGETED_DEVICE_FAMILY") && ios.indexOf("TARGETED_DEVICE_FAMILY") < ios.indexOf('run("npx cap sync ios")'), "Leaflitter: the device family is set after the widget target is added, before cap sync");
assert.ok(rb.includes('"#{app_id}.widget"') && ios.includes('fs.rmSync(path.join(here, "www", "link.js")'), "Leaflitter: widget <appId>.widget, no link.js");

// 3. Leaflitter's build.js: ISO_STORE=ios stamps the App Store build, Play stays the default
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "roomapp-ios-"));
try {
  const conf = (store) => {
    const out = path.join(tmp, store || "play");
    const r = cp.spawnSync(process.execPath, [path.join(ROOT, "apps/isopod/scripts/build.js")], { encoding: "utf8", env: { ...process.env, ISO_WWW: out, ISO_RELEASE: "1", ISO_PRO_FOR_ALL: "0", BUILD_NUMBER: "5001", ...(store ? { ISO_STORE: store } : {}) } });
    assert.strictEqual(r.status, 0, r.stderr);
    const t = fs.readFileSync(path.join(out, "appconfig.js"), "utf8");
    return { out, c: JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)) };
  };
  const a = conf("ios");
  assert.ok(a.c.build.store === "ios" && a.c.build.test === false && a.c.build.proForAll === false && a.c.build.number === 5001 && a.c.appName === leaf.appName, "Leaflitter: an App Store build, paid, the release name");
  assert.ok(!fs.existsSync(path.join(a.out, "link.js")), "Leaflitter iPhone build: no Home Assistant link");
  const st = cp.spawnSync(process.execPath, [path.join(ROOT, "scripts/roomapp-store.js"), a.out, "--name", leaf.appName, "--id", leaf.appId], { encoding: "utf8" });
  assert.strictEqual(st.status, 0, "Leaflitter iPhone build passes the store-build check: " + st.stderr);
  assert.strictEqual(conf("").c.build.store, "play", "Leaflitter: without ISO_STORE it is still the Google Play build");

  // 4. apple.js: asks about each app's own ids, and writes a .p8 key that lost its line breaks
  const ap = read("scripts/roomapp-ios/apple.js");
  assert.ok(ap.includes('IDS = [APP, APP + ".widget"]') && !ap.includes("app.siphon.tanks"), "apple.js: <appId> and <appId>.widget, never Siphon's");
  const { privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  const flat = privateKey.export({ type: "pkcs8", format: "pem" }).replace(/\n/g, " ");
  const keyFile = path.join(tmp, "AuthKey_TEST.p8");
  const k = cp.spawnSync(process.execPath, [path.join(ROOT, "scripts/roomapp-ios/apple.js"), cork.appId, "key", keyFile], { encoding: "utf8", env: { ...process.env, KEY_P8: flat } });
  assert.strictEqual(k.status, 0, k.stdout + k.stderr);
  crypto.createPrivateKey(fs.readFileSync(keyFile, "utf8"));
  assert.ok(!k.stdout.includes("PRIVATE KEY"), "apple.js prints no key");
  const bad = cp.spawnSync(process.execPath, [path.join(ROOT, "scripts/roomapp-ios/apple.js"), "corkbark", "check"], { encoding: "utf8" });
  assert.ok(bad.status !== 0, "apple.js wants an app id first");
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

// 5. web.sh: the release flags and the iPhone stamp, per app
const web = read("scripts/roomapp-ios/web.sh");
assert.ok(/REPTILE_RELEASE=1 node scripts\/configure\.js/.test(web) && read("apps/reptile/scripts/configure.js").includes("process.env.REPTILE_RELEASE === '1'"), "Corkbark: a store configure (no link.js)");
assert.ok(web.includes('"store": "ios", "proForAll": %s') && /ISO_RELEASE=1 ISO_STORE=ios/.test(web), "both stamped store ios");
assert.ok((web.match(/roomapp-store\.js www --name "\$NAME" --id "\$ID"/g) || []).length === 2, "both cut down like the Play build");
assert.ok(web.includes("www/link.js") && web.includes("ios/App/App/public/link.js") && /case "\$PRO" in true\|false\)/.test(web), "web.sh stops on a Home Assistant link or a bad Pro switch");

// 6. testflight.sh: Siphon's signing, with each app's App Group and ids
const tf = read("scripts/roomapp-ios/testflight.sh"), sip = read("app/ios/scripts/testflight.sh");
for (const s of ["CODE_SIGNING_ALLOWED=NO", "-allowProvisioningUpdates", "<key>method</key><string>app-store-connect</string>", "<key>destination</key><string>upload</string>", "<key>manageAppVersionAndBuildNumber</key><false/>", 'trap \'rm -rf "$WORK"\' EXIT', "lost its App Group"])
  assert.ok(tf.includes(s) && sip.includes(s), "the same as Siphon's: " + s);
assert.ok(tf.includes('GROUP="group.$ID"') && tf.includes("<string>$GROUP</string>") && /sign --entitlements "\$WORK\/group\.entitlements" "\$w"/.test(tf) && /sign --entitlements "\$WORK\/group\.entitlements" "\$BUILT"/.test(tf), "the app and widget signed with group.<appId>");
assert.ok(tf.includes('want="$ID.widget"') && tf.includes("corkbark) DIR=apps/reptile; WIDGET=ReptileWidget") && tf.includes("leaflitter) DIR=apps/isopod; WIDGET=IsoWidget"), "the bundle ids and widgets checked");
assert.ok(!/set -x|echo "?\$KEY_P8|cat "\$KEY"/.test(tf), "no secret printed");
assert.ok(!/siphon/i.test(tf.replace(/Siphon's app\/ios\/scripts\/testflight\.sh/g, "")), "nothing of Siphon's ids in the room apps' signing");

// 7. no signing files in the new folders
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
for (const d of ["scripts/roomapp-ios", "store/ios-corkbark", "store/ios-leaflitter"]) for (const f of walk(path.join(ROOT, d))) assert.ok(!/\.(p8|p12|jks|mobileprovision|cer)$/i.test(f), "no signing file: " + f);
console.log("ok test3521");
