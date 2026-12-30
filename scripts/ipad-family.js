// The iPad switch (docs/launch/ipad.md): store/ipad.json says, per app, whether its iOS build is iPhone only
// (TARGETED_DEVICE_FAMILY = 1) or iPhone and iPad (TARGETED_DEVICE_FAMILY = "1,2"). Every iOS build applies it to the Xcode
// project (app/ios/scripts/web.sh, scripts/roomapp-ios/web.sh, apps/isopod/scripts/ios.js), so flipping the one value in
// store/ipad.json is the whole change; the committed projects are kept in step too (test5600 checks).
//   node scripts/ipad-family.js <siphon|corkbark|leaflitter>   set that app's project from store/ipad.json
//   node scripts/ipad-family.js --check                        exit 1 when a committed project or Info.plist disagrees
// With iPad on, the app's Info.plist must offer all four orientations on iPad (UISupportedInterfaceOrientations~ipad):
// iPad multitasking (Split View, Slide Over, Stage Manager) needs them, and App Store upload refuses the app otherwise.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const APPS = {
  siphon: { name: "Siphon", pbx: "app/ios/App/App.xcodeproj/project.pbxproj", plist: "app/ios/App/App/Info.plist" },
  corkbark: { name: "Corkbark", pbx: "apps/reptile/ios/App/App.xcodeproj/project.pbxproj", plist: "apps/reptile/ios/App/App/Info.plist" },
  leaflitter: { name: "Leaflitter", pbx: "apps/isopod/ios/App/App.xcodeproj/project.pbxproj", plist: "apps/isopod/ios/App/App/Info.plist", generated: true },
};
const ALL4 = ["UIInterfaceOrientationPortrait", "UIInterfaceOrientationPortraitUpsideDown", "UIInterfaceOrientationLandscapeLeft", "UIInterfaceOrientationLandscapeRight"];

function settings() {
  const s = JSON.parse(fs.readFileSync(path.join(ROOT, "store", "ipad.json"), "utf8"));
  for (const k of Object.keys(APPS)) if (typeof s[k] !== "boolean") throw new Error(`store/ipad.json: "${k}" must be true or false`);
  return s;
}
const ipad = (app) => { if (!APPS[app]) throw new Error(`unknown app ${app}`); return settings()[app]; };
const value = (on) => (on ? '"1,2"' : "1");
// every TARGETED_DEVICE_FAMILY line of a project.pbxproj (app and widget, Debug and Release) set to the app's family
function apply(pbx, on) {
  const n = (pbx.match(/TARGETED_DEVICE_FAMILY = [^;\n]*;/g) || []).length;
  if (!n) throw new Error("project.pbxproj: no TARGETED_DEVICE_FAMILY to set");
  const out = pbx.replace(/TARGETED_DEVICE_FAMILY = [^;\n]*;/g, `TARGETED_DEVICE_FAMILY = ${value(on)};`);
  if (!check(out, on)) throw new Error("project.pbxproj: TARGETED_DEVICE_FAMILY didn't take");
  return out;
}
const check = (pbx, on) => { const all = pbx.match(/TARGETED_DEVICE_FAMILY = [^;\n]*;/g) || []; return all.length > 0 && all.every((l) => l === `TARGETED_DEVICE_FAMILY = ${value(on)};`); };
// the orientations an Info.plist offers on iPad (the ~ipad list), or null without one
function ipadOrientations(plist) {
  const m = /<key>UISupportedInterfaceOrientations~ipad<\/key>\s*<array>([\s\S]*?)<\/array>/.exec(plist);
  return m ? [...m[1].matchAll(/<string>([^<]+)<\/string>/g)].map((x) => x[1]) : null;
}
// what an iPad build needs from the Info.plist: all four orientations on iPad, and no opting out of multitasking
function plistProblems(plist) {
  const o = ipadOrientations(plist), out = [];
  if (!o) out.push("no UISupportedInterfaceOrientations~ipad");
  else for (const x of ALL4) if (!o.includes(x)) out.push(`UISupportedInterfaceOrientations~ipad lacks ${x}`);
  if (/<key>UIRequiresFullScreen<\/key>\s*<true\/>/.test(plist)) out.push("UIRequiresFullScreen is on (no Split View or Slide Over)");
  return out;
}
// set one app's project (and stop on a plist an iPad build can't ship with)
function set(app) {
  const a = APPS[app], on = ipad(app), f = path.join(ROOT, a.pbx);
  if (!fs.existsSync(f)) throw new Error(`${a.pbx} isn't there${a.generated ? " (run apps/isopod/scripts/ios.js)" : ""}`);
  const was = fs.readFileSync(f, "utf8"), now = apply(was, on);
  if (now !== was) fs.writeFileSync(f, now);
  if (on) { const p = plistProblems(fs.readFileSync(path.join(ROOT, a.plist), "utf8")); if (p.length) throw new Error(`${a.plist}: ${p.join("; ")}`); }
  return `${a.name}: ${on ? "iPhone and iPad" : "iPhone only"} (TARGETED_DEVICE_FAMILY = ${value(on)})`;
}

module.exports = { APPS, ALL4, settings, ipad, value, apply, check, ipadOrientations, plistProblems, set };
if (require.main === module) {
  const arg = process.argv[2];
  try {
    if (arg === "--check") {
      const bad = [];
      for (const [k, a] of Object.entries(APPS)) {
        const f = path.join(ROOT, a.pbx); if (!fs.existsSync(f)) continue; // (Leaflitter's project is made at build time)
        if (!check(fs.readFileSync(f, "utf8"), ipad(k))) bad.push(`${a.pbx} doesn't match store/ipad.json (${k}: ${ipad(k)}): run node scripts/ipad-family.js ${k}`);
        const pl = path.join(ROOT, a.plist); if (fs.existsSync(pl)) for (const p of plistProblems(fs.readFileSync(pl, "utf8"))) bad.push(`${a.plist}: ${p}`);
      }
      if (bad.length) { console.error(bad.join("\n")); process.exit(1); }
      console.log("store/ipad.json: " + Object.keys(APPS).map((k) => `${k} ${ipad(k) ? "iPad on" : "iPhone only"}`).join(", "));
    } else console.log(set(arg));
  } catch (e) { console.error(e.message); process.exit(1); }
}
