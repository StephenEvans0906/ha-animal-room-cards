// The iPhone project: generated (npx cap add ios) and then given the app's own parts from native/ios: the page's view
// controller with the IsoWidget plugin, the "Due Today" widget extension (added to the Xcode project by add-widget.rb,
// which needs Ruby's xcodeproj gem: on GitHub's Macs `gem install xcodeproj`), and the App Group both share
// (group.<appId>). Run after scripts/build.js; safe to run again. Never edits Siphon's app/ios.
const fs = require("fs"), path = require("path"), cp = require("child_process");
const here = path.join(__dirname, ".."), nat = path.join(here, "native", "ios");
const cfg = JSON.parse(fs.readFileSync(path.join(here, "app.config.json"), "utf8"));
const GROUP = `group.${cfg.appId}`;
const run = (cmd) => { console.log(`$ ${cmd}`); cp.execSync(cmd, { cwd: here, stdio: "inherit" }); };
const fill = (t) => t.replace(/__GROUP__/g, GROUP).replace(/__NAME__/g, cfg.appName).replace(/__APPID__/g, cfg.appId);
if (!fs.existsSync(path.join(here, "ios", "App", "App.xcodeproj"))) run("npx cap add ios");
const appDir = path.join(here, "ios", "App", "App");
fs.writeFileSync(path.join(appDir, "CapacitorView.swift"), fill(fs.readFileSync(path.join(nat, "CapacitorView.swift"), "utf8")));
fs.writeFileSync(path.join(appDir, "App.entitlements"), fill(fs.readFileSync(path.join(nat, "App.entitlements"), "utf8")));
const wdir = path.join(here, "ios", "App", "IsoWidget");
fs.mkdirSync(wdir, { recursive: true });
for (const f of fs.readdirSync(path.join(nat, "IsoWidget"))) fs.writeFileSync(path.join(wdir, f), fill(fs.readFileSync(path.join(nat, "IsoWidget", f), "utf8")));
// the widget target (a Mac with the xcodeproj gem; elsewhere the files are in place and this step is skipped)
let ruby = false; try { cp.execSync("ruby -e 'require \"xcodeproj\"'", { stdio: "ignore" }); ruby = true; } catch (e) { ruby = false; }
if (ruby) run(`ruby "${path.join(nat, "add-widget.rb")}" "${path.join(here, "ios", "App", "App.xcodeproj")}" "${cfg.appId}"`);
else console.log("(no Ruby xcodeproj gem here: the widget target was not added; on a Mac run `gem install xcodeproj` first)");
// the app icon (1024 px, no alpha, from scripts/make-icons.js): the one size Xcode needs
const iconSet = path.join(appDir, "Assets.xcassets", "AppIcon.appiconset");
fs.mkdirSync(iconSet, { recursive: true });
fs.copyFileSync(path.join(nat, "AppIcon-1024.png"), path.join(iconSet, "AppIcon-512@2x.png"));
fs.writeFileSync(path.join(iconSet, "Contents.json"), JSON.stringify({ images: [{ filename: "AppIcon-512@2x.png", idiom: "universal", platform: "ios", size: "1024x1024" }], info: { author: "xcode", version: 1 } }, null, 2) + "\n");
// the app's display name: the test name in test builds (www/appconfig.js says which)
const plist = path.join(appDir, "Info.plist");
const name = /"test": true/.test(fs.readFileSync(path.join(here, "www", "appconfig.js"), "utf8")) ? cfg.testName : cfg.appName;
let pl = fs.readFileSync(plist, "utf8").replace(/(<key>CFBundleDisplayName<\/key>\s*<string>)[^<]*(<\/string>)/, `$1${name}$2`);
// 📷 Take Photo / 🖼️ Choose From Photos on a colony: iOS asks with these words (the app crashes without the camera one)
const usage = { NSCameraUsageDescription: `Take a photo of a colony to keep in ${cfg.appName}.`, NSPhotoLibraryUsageDescription: `Choose a photo of a colony to keep in ${cfg.appName}.` };
for (const [k, v] of Object.entries(usage)) if (!pl.includes(`<key>${k}</key>`)) pl = pl.replace(/(\n?)(\s*)<\/dict>\s*<\/plist>\s*$/, `\n\t<key>${k}</key>\n\t<string>${v}</string>$1$2</dict>\n</plist>\n`);
if (!pl.includes("<key>NSCameraUsageDescription</key>")) throw new Error("Info.plist: could not add NSCameraUsageDescription");
// Bin Labels: a label's QR code opens leaflitter://colony/<bin id> in the app (isolabel.js; Capacitor's appUrlOpen)
if (!pl.includes("<string>leaflitter</string>")) pl = pl.replace(/(\n?)(\s*)<\/dict>\s*<\/plist>\s*$/, `\n\t<key>CFBundleURLTypes</key>\n\t<array>\n\t\t<dict>\n\t\t\t<key>CFBundleURLName</key>\n\t\t\t<string>${cfg.appId}.colony</string>\n\t\t\t<key>CFBundleURLSchemes</key>\n\t\t\t<array>\n\t\t\t\t<string>leaflitter</string>\n\t\t\t</array>\n\t\t</dict>\n\t</array>$1$2</dict>\n</plist>\n`);
if (!pl.includes("<string>leaflitter</string>")) throw new Error("Info.plist: could not add the bin label link");
// App Store upload rules (the same as Siphon's Info.plist): an arm64-only app (Capacitor's template still asks for armv7, which
// an arm64-only iOS 16 build doesn't have and upload validation can turn down), and no encryption beyond HTTPS, so no export question on every build
pl = pl.replace(/<string>armv7<\/string>/g, "<string>arm64</string>");
if (!pl.includes("<key>ITSAppUsesNonExemptEncryption</key>")) pl = pl.replace(/(\n?)(\s*)<\/dict>\s*<\/plist>\s*$/, `\n\t<key>ITSAppUsesNonExemptEncryption</key>\n\t<false/>$1$2</dict>\n</plist>\n`);
if (!pl.includes("<key>ITSAppUsesNonExemptEncryption</key>")) throw new Error("Info.plist: could not add ITSAppUsesNonExemptEncryption");
fs.writeFileSync(plist, pl);
// iPhone only, or iPhone and iPad: store/ipad.json's "leaflitter" (docs/launch/ipad.md; an iPad build needs iPad screenshots
// and an iPad check), app and widget. scripts/ipad-family.js sets every TARGETED_DEVICE_FAMILY line, after the widget target is in
const IPAD = require(path.join(here, "..", "..", "scripts", "ipad-family.js"));
const pbx = path.join(here, "ios", "App", "App.xcodeproj", "project.pbxproj");
// the App Store version (app and widget, Debug and Release; Capacitor's template says 1.0): the version
// scripts/roomapp-ios/submit.js sends for Leaflitter (test3521 keeps the two the same)
const MARKETING_VERSION = "1.0.1";
const px = IPAD.apply(fs.readFileSync(pbx, "utf8"), IPAD.ipad("leaflitter")).replace(/MARKETING_VERSION = [^;\n]*;/g, `MARKETING_VERSION = ${MARKETING_VERSION};`);
if (!/MARKETING_VERSION = /.test(px)) throw new Error("project.pbxproj: no MARKETING_VERSION to set");
// (R11: checked, so a template that writes it another way stops the build instead of quietly making an app for the wrong devices)
if (!IPAD.check(px, IPAD.ipad("leaflitter"))) throw new Error("project.pbxproj: could not set the device family (TARGETED_DEVICE_FAMILY)");
fs.writeFileSync(pbx, px);
// with iPad on, the generated Info.plist must offer all four orientations on iPad (Capacitor's template does)
if (IPAD.ipad("leaflitter")) { const p = IPAD.plistProblems(pl); if (p.length) throw new Error("Info.plist: " + p.join("; ")); }
// an iPhone build never has the owner-only Home Assistant link (Siphon's iPhone build strips it the same way)
fs.rmSync(path.join(here, "www", "link.js"), { force: true });
run("npx cap sync ios");
console.log(`iOS project ready (${cfg.appId}, ${name}, App Group ${GROUP})`);
