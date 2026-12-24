// Shortcuts, native side (test881): source checks, since Java and Swift don't run here. Android: four dynamic long-press
// shortcuts (Log Water Change, Log Feeding, Log Water Test, Today) to an invisible ShortcutOpenActivity that leaves the
// widget's open note {shortcut: kind} for known kinds only. iPhone: the same four Home Screen quick actions
// (Info.plist, handled in SceneDelegate without taking URL delivery from SwiftUI), Siri / Shortcuts App Intents (iOS 16)
// with Mark Done gated on Siphon Pro like the widget, and a Lock Screen widget. Every side agrees on the kinds.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const has = (p) => fs.existsSync(path.join(__dirname, "..", p));
const KINDS = ["wc", "feed", "test", "today"];

// --- the web side: the kinds it opens
const card = read("cards/animal-room-cards.js"), app = read("app/www/app.js");
const names = card.match(/shortcutOpen\(kind, tankId\) \{\s*const NAMES = \{([^}]+)\}/);
assert.ok(names, "card.shortcutOpen has its table of kinds");
assert.deepStrictEqual([...names[1].matchAll(/(\w+):/g)].map((m) => m[1]), ["wc", "feed", "test"], "the card opens wc / feed / test forms");
assert.ok(/kind === "today"/.test(app) && /function shortcutGo\(o\)/.test(app), "app.js handles today itself");
assert.ok(/typeof open\.shortcut === "string"\) shortcutGo\(open\)/.test(app), "widgetTake hands a shortcut note to shortcutGo first");

// --- Android
const J = "app/android/app/src/main/java/io/github/stephenevans0906/fishroom/";
const sc = read(`${J}SiphonShortcuts.java`), op = read(`${J}ShortcutOpenActivity.java`), main = read(`${J}MainActivity.java`);
const man = read("app/android/app/src/main/AndroidManifest.xml");
const ks = sc.match(/KINDS = \{([^}]+)\}/);
assert.deepStrictEqual(ks && [...ks[1].matchAll(/"(\w+)"/g)].map((m) => m[1]), KINDS, "Android knows the same four kinds");
for (const [k, long] of [["wc", "Log Water Change"], ["feed", "Log Feeding"], ["test", "Log Water Test"], ["today", "What\\u2019s Due Today"]]) {
  assert.ok(sc.includes(`make(ctx, "${k}", `) && sc.includes(`"${long}"`), `shortcut ${k}: ${long}`);
  assert.ok(sc.includes(`R.drawable.sc_${k}`) && has(`app/android/app/src/main/res/drawable/sc_${k}.xml`), `icon sc_${k}`);
  const d = read(`app/android/app/src/main/res/drawable/sc_${k}.xml`), ic = (d.match(/@drawable\/(ic_w_\w+)/) || [])[1];
  assert.ok(/<adaptive-icon/.test(d) && ic && has(`app/android/app/src/main/res/drawable/${ic}.xml`), `sc_${k} is an adaptive icon over an existing widget icon`);
}
assert.ok(/<color name="sc_bg">/.test(read("app/android/app/src/main/res/values/shortcut_colors.xml")), "the icons' background colour");
assert.ok(!/shortcuts\.xml|android\.app\.shortcuts/.test(man), "dynamic shortcuts: no static shortcuts.xml with a fixed package (the test build is app.siphon.tanks.test)");
assert.ok(/setDynamicShortcuts\(list\)/.test(sc) && /catch \(Exception e\)/.test(sc), "published with ShortcutManager, never crashing the app");
assert.ok(/SiphonShortcuts\.publish\(this\)/.test(main), "MainActivity publishes them");
assert.ok(/new Intent\(ctx, ShortcutOpenActivity\.class\)/.test(sc) && /putExtra\("shortcut", kind\)/.test(sc), "each opens ShortcutOpenActivity with its kind");
assert.ok(/if \(SiphonShortcuts\.known\(kind\)\)\s*SiphonWidget\.prefs\(this\)\.edit\(\)\.putString\("open", new JSONObject\(\)\.put\("shortcut", kind\)/.test(op), "only a known kind leaves the open note");
assert.ok(/startActivity\(new Intent\(this, MainActivity\.class\)/.test(op) && /finish\(\)/.test(op), "then opens Siphon and closes");
const act = man.match(/<activity\s+android:name="\.ShortcutOpenActivity"[^>]*>/);
assert.ok(act && /android:exported="false"/.test(act[0]) && /noHistory="true"/.test(act[0]) && /Translucent/.test(act[0]), "declared, not exported, invisible");

// --- iPhone
const I = "app/ios/App/";
const plist = read(`${I}App/Info.plist`), scene = read(`${I}App/SceneDelegate.swift`), goto = read(`${I}Shared/SiphonIntents.swift`);
const siri = read(`${I}App/SiphonShortcuts.swift`), wid = read(`${I}Widgets/SiphonWidgets.swift`), pbx = read(`${I}App.xcodeproj/project.pbxproj`);
assert.ok(/<key>UIApplicationShortcutItems<\/key>/.test(plist), "quick actions in Info.plist");
const types = [...plist.matchAll(/<key>UIApplicationShortcutItemType<\/key>\s*<string>app\.siphon\.(\w+)<\/string>/g)].map((m) => m[1]);
assert.deepStrictEqual(types, KINDS, "the same four quick actions");
for (const t of ["Log Water Change", "Log Feeding", "Log Water Test", "What’s Due Today"]) assert.ok(plist.includes(`<string>${t}</string>`), `quick action ${t}`);
assert.ok(/performActionFor shortcutItem/.test(scene) && /connectionOptions\.shortcutItem/.test(scene), "quick actions while running and at launch");
assert.ok(!/func scene\([^)]*openURLContexts/.test(scene), "the scene delegate never takes URL delivery from .onOpenURL");
const gk = goto.match(/static let shortcutKinds: Set<String> = \[([^\]]+)\]/);
assert.deepStrictEqual(gk && [...gk[1].matchAll(/"(\w+)"/g)].map((m) => m[1]), KINDS, "Goto knows the same four kinds");
assert.ok(/case let \.shortcut\(kind, tank\):[\s\S]{0,200}\["shortcut": k\]/.test(goto), "Goto.shortcut leaves {shortcut: kind}");
assert.ok(/case "shortcut" where Goto\.shortcutKinds\.contains\(q\("kind"\)\)/.test(goto), "a siphon-widget://shortcut link only for a known kind");
assert.ok(/@available\(iOS 16\.0, \*\)\s*struct TankEntity/.test(goto), "Siri's tank works on iOS 16");
assert.ok(/struct SiphonAppShortcuts: AppShortcutsProvider/.test(siri) && pbx.includes("/* SiphonShortcuts.swift in Sources */"), "App Shortcuts, in the app target");
for (const p of siri.match(/phrases: \[[^\]]+\]/g)) for (const q of p.match(/"[^"]*"/g)) assert.ok(q.includes("\\(.applicationName)"), `every phrase names the app: ${q}`);
assert.ok(!/shortTitle:|systemImageName:|shortcutTileColor/.test(siri), "no iOS 17-only App Shortcut options (deployment target 16.0)");
assert.ok(/struct LogTaskIntent[\s\S]*?openAppWhenRun = true[\s\S]*?Goto\.shortcut\(task\.rawValue, tank: tank\?\.id \?\? ""\)\.leave\(\)/.test(siri), "Log A Task opens Siphon on the form");
const md = siri.slice(siri.indexOf("struct MarkDoneIntent"), siri.indexOf("struct SiphonAppShortcuts"));
const iPro = md.indexOf("guard snap.pro"), iAsk = md.indexOf("requestConfirmation"), iQ = md.indexOf("s.queue.append");
assert.ok(iPro > 0 && iAsk > iPro && iQ > iAsk, "Mark Done: Siphon Pro first, then Siri asks, then it's queued (the widget's rule: two steps)");
assert.ok(/"from": "siri"/.test(md) && /s\.covers\(row\.raw/.test(md), "queued once, marked from Siri");
assert.ok(/task == \.test/.test(md), "a water test is never logged without its values");
assert.ok(!/openAppWhenRun/.test(md), "Mark Done doesn't open Siphon");
assert.ok(/struct WhatsDueIntent[\s\S]*?ProvidesDialog/.test(siri) && !/struct WhatsDueIntent[\s\S]*?openAppWhenRun[\s\S]*?struct MarkDoneIntent/.test(siri), "What's Due answers without opening");
assert.ok(/WaterWidget\(\); LockWidget\(\)/.test(wid) && /WaterWidget16\(\); LockWidget\(\)/.test(wid), "the Lock Screen widget on iOS 16 and 17");
assert.ok(/\.supportedFamilies\(\[\.accessoryCircular, \.accessoryRectangular, \.accessoryInline\]\)/.test(wid), "circular, rectangular and inline");
assert.ok(/if #available\(iOS 17\.0, \*\) \{ content\.containerBackground/.test(wid), "iOS 17's container background, guarded");
// wording: Water Change in full, no "tick", Title Case labels
const words = [sc, op, plist, siri, wid.slice(wid.indexOf("// MARK: - Lock Screen"))].join("\n");
assert.ok(!/"[^"]*\bWC\b[^"]*"/.test(words) && !/\btick/i.test(words.replace(/\/\/.*$/gm, "")), "Water Change in full, no tick wording");
console.log("ok test881");
