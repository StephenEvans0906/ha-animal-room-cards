// test5600 (iPad prep, docs/launch/ipad.md): one switch per app turns iPad on. store/ipad.json holds siphon / corkbark /
// leaflitter, all false for now (Corkbark and Leaflitter are in their first App Store review; Siphon waits for Stephen);
// scripts/ipad-family.js applies it to every TARGETED_DEVICE_FAMILY line and every iOS build runs it; the committed Xcode
// projects match it; each Info.plist already offers all four orientations on iPad (multitasking), the iPhone keeps its own
// list; the widgets' families make sense on an iPad; shots.js knows the 13" iPad display type and only uses it with iPad on.
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process"), assert = require("assert");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const IPAD = require("../scripts/ipad-family.js");

// 1. the switch: three booleans, all off today
const S = JSON.parse(read("store/ipad.json"));
assert.deepStrictEqual([S.siphon, S.corkbark, S.leaflitter], [false, true, true], "store/ipad.json: Corkbark and Leaflitter on iPad from 1.0.1; Siphon off until Stephen flips it");
assert.ok(/first version/.test(S._note) && /restarts the review/.test(S._note), "the note says why Corkbark and Leaflitter waited");

// 2. apply / check: both directions, every line, and a project without the setting stops
const two = 'A\nTARGETED_DEVICE_FAMILY = 1;\nB\nTARGETED_DEVICE_FAMILY = 1;\n';
const on = IPAD.apply(two, true);
assert.strictEqual(on, 'A\nTARGETED_DEVICE_FAMILY = "1,2";\nB\nTARGETED_DEVICE_FAMILY = "1,2";\n', "on: every line iPhone and iPad");
assert.strictEqual(IPAD.apply(on, false), two, "off again: iPhone only, nothing else touched");
assert.ok(IPAD.check(two, false) && !IPAD.check(two, true) && !IPAD.check('TARGETED_DEVICE_FAMILY = 1;\nTARGETED_DEVICE_FAMILY = "1,2";', false), "check wants every line the same");
assert.throws(() => IPAD.apply("no setting", false), /no TARGETED_DEVICE_FAMILY/);

// 3. the committed projects follow the switch (Siphon: app and widgets via the project; Corkbark: app and widget, Debug and Release)
const sip = read("app/ios/App/App.xcodeproj/project.pbxproj"), cork = read("apps/reptile/ios/App/App.xcodeproj/project.pbxproj");
assert.ok(IPAD.check(sip, S.siphon) && (sip.match(/TARGETED_DEVICE_FAMILY/g) || []).length === 2, "Siphon's project matches store/ipad.json");
assert.ok(IPAD.check(cork, S.corkbark) && (cork.match(/TARGETED_DEVICE_FAMILY/g) || []).length === 4, "Corkbark's project matches store/ipad.json");
const chk = cp.spawnSync(process.execPath, [path.join(ROOT, "scripts/ipad-family.js"), "--check"], { encoding: "utf8" });
assert.strictEqual(chk.status, 0, chk.stdout + chk.stderr);
assert.ok(/siphon iPhone only, corkbark iPad on, leaflitter iPad on/.test(chk.stdout), chk.stdout);
// project.rb (writes Siphon's project) reads the same switch
const rb = read("app/ios/scripts/project.rb");
assert.ok(rb.includes('JSON.parse(File.read(File.expand_path("../../../store/ipad.json", __dir__)))["siphon"] == true') && rb.includes('"TARGETED_DEVICE_FAMILY" => (IPAD ? "1,2" : "1")'), "project.rb: the family from store/ipad.json");

// 4. every build applies it: Siphon's and Corkbark's web.sh after cap sync, Leaflitter's ios.js after the widget target
const web = read("app/ios/scripts/web.sh"), rweb = read("scripts/roomapp-ios/web.sh"), ios = read("apps/isopod/scripts/ios.js");
assert.ok(web.indexOf("npx cap sync ios") < web.indexOf("node ../scripts/ipad-family.js siphon"), "Siphon's build sets the family");
assert.ok(rweb.indexOf("npx cap sync ios") < rweb.indexOf("node ../../scripts/ipad-family.js corkbark") && rweb.indexOf("ipad-family.js corkbark") < rweb.indexOf("else"), "Corkbark's build sets the family");
assert.ok(ios.indexOf("add-widget.rb") < ios.indexOf("IPAD.apply(") && ios.indexOf("IPAD.apply(") < ios.indexOf('run("npx cap sync ios")'), "Leaflitter's generated project gets it after the widget target, before cap sync");
assert.ok(!/ipad-family\.js leaflitter/.test(rweb), "(Leaflitter's comes from ios.js, not a second time)");

// 5. set() on a copy of the repo's files: off → on writes "1,2" and refuses a plist without the iPad orientations
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ipad5600-"));
try {
  const mk = (p, t) => { fs.mkdirSync(path.dirname(path.join(tmp, p)), { recursive: true }); fs.writeFileSync(path.join(tmp, p), t); };
  mk("scripts/ipad-family.js", read("scripts/ipad-family.js"));
  mk("store/ipad.json", JSON.stringify({ siphon: true, corkbark: true, leaflitter: false }));
  mk(IPAD.APPS.siphon.pbx, sip); mk(IPAD.APPS.siphon.plist, read(IPAD.APPS.siphon.plist));
  mk(IPAD.APPS.corkbark.pbx, cork); mk(IPAD.APPS.corkbark.plist, read(IPAD.APPS.corkbark.plist).replace(/<key>UISupportedInterfaceOrientations~ipad<\/key>\s*<array>[\s\S]*?<\/array>/, ""));
  const r = cp.spawnSync(process.execPath, [path.join(tmp, "scripts/ipad-family.js"), "siphon"], { encoding: "utf8" });
  assert.ok(r.status === 0 && /Siphon: iPhone and iPad/.test(r.stdout), r.stdout + r.stderr);
  assert.ok(IPAD.check(fs.readFileSync(path.join(tmp, IPAD.APPS.siphon.pbx), "utf8"), true), "Siphon's project now says 1,2");
  const r2 = cp.spawnSync(process.execPath, [path.join(tmp, "scripts/ipad-family.js"), "corkbark"], { encoding: "utf8" });
  assert.ok(r2.status !== 0 && /no UISupportedInterfaceOrientations~ipad/.test(r2.stderr), "an iPad build without the iPad orientations stops: " + r2.stderr);
  const r3 = cp.spawnSync(process.execPath, [path.join(tmp, "scripts/ipad-family.js"), "leaflitter"], { encoding: "utf8" });
  assert.ok(r3.status !== 0 && /run apps\/isopod\/scripts\/ios\.js/.test(r3.stderr), "Leaflitter's project is made by ios.js");
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

// 6. orientations: every iPad list has all four, no app opts out of multitasking, the iPhone lists stay as they were
for (const k of ["siphon", "corkbark"]) {
  const pl = read(IPAD.APPS[k].plist);
  assert.deepStrictEqual(IPAD.plistProblems(pl), [], k + ": ready for iPad");
  const base = /<key>UISupportedInterfaceOrientations<\/key>\s*<array>([\s\S]*?)<\/array>/.exec(pl)[1];
  assert.ok(base.includes("UIInterfaceOrientationPortrait<") && base.includes("LandscapeLeft") && base.includes("LandscapeRight") && !base.includes("UpsideDown"), k + ": the iPhone keeps portrait and both landscapes");
}
assert.deepStrictEqual(IPAD.plistProblems("<key>UISupportedInterfaceOrientations~ipad</key><array><string>UIInterfaceOrientationPortrait</string></array><key>UIRequiresFullScreen</key><true/>").length, 4, "three missing orientations and full screen are each named");
assert.ok(!read("apps/isopod/scripts/ios.js").includes("UIRequiresFullScreen") && /if \(IPAD\.ipad\("leaflitter"\)\) \{ const p = IPAD\.plistProblems\(pl\)/.test(ios), "Leaflitter: Capacitor's template plist (all four on iPad) is checked when iPad is on");

// 7. widgets: system sizes (small / medium / large) and accessory ones only: all shown on an iPad's Home and Lock Screen
for (const f of ["app/ios/App/Widgets/SiphonWidgets.swift", "apps/reptile/ios/App/ReptileWidget/ReptileWidget.swift", "apps/isopod/native/ios/IsoWidget/IsoWidget.swift"]) {
  const fams = [...read(f).matchAll(/\.supportedFamilies\(\[([^\]]*)\]\)/g)].flatMap((m) => m[1].split(",").map((x) => x.trim()));
  assert.ok(fams.length && fams.every((x) => /^\.(systemSmall|systemMedium|systemLarge|accessoryCircular|accessoryRectangular|accessoryInline)$/.test(x)), f + ": " + fams.join(" "));
}

// 8. screenshots: the 13" iPad type is known, checked by size, and only an app with iPad on asks for it
const Shots = require("../scripts/roomapp-ios/shots.js");
assert.deepStrictEqual(Shots.IPAD["ipad-13"], { type: "APP_IPAD_PRO_3GEN_129", sizes: ["2064x2752", "2048x2732"] });
assert.deepStrictEqual(Object.keys(Shots.SHOTS), ["6.9", "6.5"], "the iPhone sizes are unchanged");
assert.deepStrictEqual(Object.keys(Shots.sizes("siphon")), ["6.9", "6.5"], "siphon: no iPad set is sent while iPad is off");
for (const a of ["corkbark", "leaflitter"]) assert.deepStrictEqual(Object.keys(Shots.sizes(a)), ["6.9", "6.5", "ipad-13"], a + ": the 13\" iPad set too, with iPad on");
const tmp2 = fs.mkdtempSync(path.join(os.tmpdir(), "ipad5600s-"));
try {
  const png = (w, h) => { const b = Buffer.alloc(33); b.writeUInt32BE(0x89504e47, 0); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b; };
  const ok = path.join(tmp2, "1-a.png"), bad = path.join(tmp2, "2-b.png");
  fs.writeFileSync(ok, png(2064, 2752)); fs.writeFileSync(bad, png(1320, 2868));
  assert.deepStrictEqual(Shots.check({ "ipad-13": [ok] }), [], "2064x2752 is a 13\" iPad screenshot");
  assert.ok(/not 2064x2752 or 2048x2732/.test(Shots.check({ "ipad-13": [bad] })[0]), "an iPhone-sized one is turned down");
} finally { fs.rmSync(tmp2, { recursive: true, force: true }); }
const L = read("scripts/roomapp-ios/listing.js"), sub = read("scripts/ios-submit-siphon.js");
assert.ok(L.includes('Shots.sizes(A === APPS.corkbark ? "corkbark" : "leaflitter")') && L.includes("for (const size of Object.keys(files)) { const S = Shots.ALL[size];"), "listing.js: the sizes from store/ipad.json");
assert.ok(sub.includes('Object.keys(Shots.sizes("siphon"))') && sub.includes("Shots.ALL[size].type"), "ios-submit-siphon.js: the sizes from store/ipad.json");
// 9. the doc says how to flip it
const doc = read("docs/launch/ipad.md");
for (const s of ["store/ipad.json", "APP_IPAD_PRO_3GEN_129", "2064x2752", "App Review", "widget", "first App Store approval", "scripts/ipad-family.js"]) assert.ok(doc.includes(s), "docs/launch/ipad.md names " + s);
console.log("ok test5600");
