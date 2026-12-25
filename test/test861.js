// Security (test861): what ships in the app builds. No secrets or source maps in the web bundle; the Android manifest
// exports only what the launcher and the system need, allows no cleartext and isn't debuggable; the WebView blocks mixed
// content and only debug builds can be inspected; Android backup never carries the Home Assistant sign-in; the
// FileProvider shares only the cache (and the camera app's files/Pictures for 📷 Take Photo); iPhone has no ATS exceptions and no URL scheme other apps can call; no signing key
// other than Android's public debug key is in the repo; the emoji re-draw never re-parses markup with < or > in attributes.
const assert = require("assert");
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const A = "app/android/app/src/main/";

// 1. the web bundle (app/www and the cards copied into it): no keys, tokens, private keys or source maps
const files = [...fs.readdirSync(path.join(ROOT, "app/www")).filter((f) => /\.(js|html|json)$/.test(f)).map((f) => "app/www/" + f),
  ...fs.readdirSync(path.join(ROOT, "cards")).filter((f) => f.endsWith(".js")).map((f) => "cards/" + f)];
const SECRET = [/ghp_[A-Za-z0-9]{30,}/, /github_pat_[A-Za-z0-9_]{30,}/, /AIza[0-9A-Za-z_-]{30,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\bsk-[A-Za-z0-9]{30,}/,
  /\beyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\./, /xox[baprs]-[A-Za-z0-9-]{20,}/, /AKIA[0-9A-Z]{16}/];
for (const f of files) {
  const s = read(f);
  for (const re of SECRET) assert.ok(!re.test(s), `${f}: looks like a secret (${re})`);
  assert.ok(!/sourceMappingURL=/.test(s), `${f}: no source map link`);
  assert.ok(!/\b(192\.168|10\.0)\.\d+\.\d+\b|homeassistant\.local|duckdns\.org/.test(s), `${f}: no private Home Assistant address`);
}

// 2. Capacitor: mixed content blocked, WebView debugging left to Capacitor's default (debug builds only), no live-reload server
const cap = JSON.parse(read("app/capacitor.config.json"));
assert.strictEqual(cap.android.allowMixedContent, false);
assert.ok(!("webContentsDebuggingEnabled" in (cap.android || {})) && !("webContentsDebuggingEnabled" in cap), "debugging not forced on");
assert.ok(!cap.server || (!cap.server.url && !cap.server.cleartext), "no dev server or cleartext");

// 3. the Android manifest
const man = read(A + "AndroidManifest.xml");
assert.ok(!/usesCleartextTraffic="true"|android:debuggable|networkSecurityConfig/.test(man), "no cleartext, not debuggable");
const exported = [...man.matchAll(/<(activity|receiver|service|provider)\b[^>]*?android:name="([^"]+)"[^>]*?android:exported="true"/g)].map((m) => m[2]).sort();
assert.deepStrictEqual(exported, [".MainActivity", ".ReminderBootReceiver", ".WidgetClock", ".WidgetConfigActivity"], "only these are exported: " + exported);
assert.strictEqual((man.match(/android:scheme=/g) || []).length, 2, "two schemes: the sign-in callback and the mailto query");
assert.ok(/<data android:scheme="app\.siphon\.tanks" android:host="auth-callback" \/>/.test(man), "the only deep link is the sign-in callback");
assert.ok(/FileProvider"[\s\S]*?android:exported="false"[\s\S]*?android:grantUriPermissions="true"/.test(man), "FileProvider not exported");
const paths = read(A + "res/xml/file_paths.xml");
// (plus, for 📷 Take Photo, the one folder the phone's camera app writes into: the app's own files/Pictures, cleared at start; test1323)
const paths0 = paths.replace(/<external-files-path name="camera_photos" path="Pictures\/" \/>/, "");
assert.ok(/<cache-path name="[^"]+" path="\." \/>/.test(paths0) && !/<(files|external|root|external-files)-path/.test(paths0), "FileProvider: cache only (and the camera's Pictures folder)");
assert.ok(/SCHEDULE_EXACT_ALARM" tools:node="remove"/.test(man) && /FOREGROUND_SERVICE" tools:node="remove"/.test(man));
for (const p of ["READ_EXTERNAL_STORAGE", "READ_MEDIA_IMAGES", "CAMERA", "ACCESS_FINE_LOCATION", "AD_ID", "MANAGE_EXTERNAL_STORAGE", "READ_CONTACTS"]) assert.ok(!man.includes(`permission.${p}"`) || new RegExp(`${p}" tools:node="remove"`).test(man), "no " + p);
// the exported receivers act only on the system's own broadcasts (and the midnight alarm, which only redraws)
const J = A + "java/io/github/stephenevans0906/fishroom/";
assert.ok(/case Intent\.ACTION_BOOT_COMPLETED:[\s\S]*default:\s*break;/.test(read(J + "ReminderBootReceiver.java")));
assert.ok(/ACTION_MIDNIGHT\.equals\(a\) \|\| Intent\.ACTION_TIME_CHANGED/.test(read(J + "WidgetClock.java")));

// 4. Android backup / device transfer never carry the sign-in or the sync memory
const dx = read(A + "res/xml/data_extraction_rules.xml"), bk = read(A + "res/xml/backup_rules.xml");
for (const f of ["fishroom/ha-auth.json", "fishroom/ha-auth-pending.json", "fishroom/sync-state.json", "problems"]) {
  assert.strictEqual(dx.split(`path="${f}"`).length - 1, 2, `${f}: out of cloud backup and device transfer`);
  assert.ok(bk.includes(`path="${f}"`), `${f}: out of the old backup`);
}

// 5. iPhone: no ATS exceptions, no URL scheme for other apps, only the app group
const plist = read("app/ios/App/App/Info.plist");
assert.ok(!/NSAppTransportSecurity|NSAllowsArbitraryLoads|CFBundleURLTypes/.test(plist), "no ATS exceptions or URL schemes");
assert.ok(/NSCameraUsageDescription/.test(plist) && /NSPhotoLibraryAddUsageDescription/.test(plist));
for (const e of ["app/ios/App/App/Siphon.entitlements", "app/ios/App/Widgets/SiphonWidgets.entitlements"]) {
  const keys = [...read(e).matchAll(/<key>([^<]+)<\/key>/g)].map((m) => m[1]);
  assert.deepStrictEqual(keys, ["com.apple.security.application-groups"], e);
}

// 6. no signing keys or key passwords in the repo (Android's public debug key is the one exception)
let tracked = [];
try { tracked = cp.execSync("git ls-files", { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).split("\n"); } catch (e) { /* not a git checkout */ }
const keys = tracked.filter((f) => /\.(jks|keystore|p8|p12|mobileprovision|pem)$|siphon-upload-password/i.test(f));
assert.deepStrictEqual(keys.filter((f) => !["app/android/app/debug.keystore", "apps/reptile/android/app/debug.keystore"].includes(f)), [], "no signing keys: " + keys);

// 7. the emoji re-draw (applayout.js iconize) refuses markup whose attributes hold < or >
const lay = read("cards/applayout.js");
assert.ok(lay.includes('if (/="[^"]*[<>]/.test(o)) return false;'), "iconize guard");
const guard = /="[^"]*[<>]/;
assert.ok(guard.test('<div aria-label="🐟 <img src=x onerror=alert(1)>">'), "an old WebView's raw < in an attribute is caught");
assert.ok(!guard.test('<div aria-label="🐟 &lt;img&gt;">🐟 Feed</div>'), "escaped markup is redrawn as before");
console.log("test861 ok");
