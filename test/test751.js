// Accessibility pass (test751): home screen widgets. Android: each tappable widget row, the Next Up face and each Water tile
// has a content description TalkBack reads in full (the task, its tank, how late, and what a tap does now; a test value
// with High / Low and its target), its pictures are decorative, and the tank picker says which tank is selected. iPhone:
// the VoiceOver labels say the same, in Title Case. The Java helper is re-run here to check its joining rule.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const J = "app/android/app/src/main/java/io/github/stephenevans0906/fishroom/";
const kit = read(J + "WidgetKit.java"), svc = read(J + "SiphonWidgetService.java"), tank = read(J + "SiphonTankWidget.java");
const next = read(J + "SiphonNextUpWidget.java"), water = read(J + "SiphonWaterWidget.java"), cfg = read(J + "WidgetConfigActivity.java");

// WidgetKit.said: the non-empty parts, a leading "· " dropped, joined with ", " (the same rule, in JS)
assert.ok(/static String said\(String\.\.\. parts\)/.test(kit));
assert.ok(kit.includes('p.replaceFirst("^\\\\s*·\\\\s*", "").trim()'), "drops a leading middle dot");
const said = (...p) => p.filter((x) => x != null).map((x) => x.replace(/^\s*·\s*/, "").trim()).filter(Boolean).join(", ");
assert.strictEqual(said("Water Change", "Black Rose", "· 6d Late", "", null, "Tap Twice To Log"), "Water Change, Black Rose, 6d Late, Tap Twice To Log");

// the rows: Today list (collection rows) and the Tank widget's own rows; the whole row is the tap target
assert.ok(/v\.setContentDescription\(R\.id\.r_root, WidgetKit\.said\(title, done \? "Logged" : sub, showLate \? late \+ " Days Late" : "", done \? "Tap To Undo" : arm \? "Tap Again To Log" : !pro \? "" : open \? "Tap To Open" : "Tap Twice To Log"\)\);/.test(svc), "Today rows");
assert.ok(svc.indexOf("setContentDescription(R.id.r_root") < svc.indexOf("setOnClickFillInIntent(R.id.r_root"), "described before the tap is set");
assert.ok(/v\.setContentDescription\(R\.id\.m_root, WidgetKit\.said\(full, done \? "Logged" : late > 0 \? late \+ " Days Late" : "Due Today", done \? "Tap To Undo" : arm \? "Tap Again To Log" : pro && !open \? "Tap Twice To Log" : "Tap To Open"\)\);/.test(tank), "Tank widget rows");
// Next Up: both faces read as one
assert.strictEqual((next.match(/v\.setContentDescription\(android\.R\.id\.background, said\(f\)\);/g) || []).length, 2, "Next Up: small and wide faces");
assert.ok(/static String said\(Face f\)/.test(next) && /"Tap Twice To Log"/.test(next) && /"Siphon Pro Logs It From Here"/.test(next));
// Water tiles: name, value, High / Low / In Range, target (the colour and the arrow show it on screen)
assert.ok(/c\.setContentDescription\(R\.id\.c_root, WidgetKit\.said\(x\.optString\("name"\), said, bad \? \("hi"\.equals\(out\) \? "High" : "Low"\) : out != null \? "In Range" : "", range\.isEmpty\(\) \? "No Target" : "Target " \+ range\)\);/.test(water), "Water tiles");
// the tank picker: the picked row is selected (TalkBack says "Selected"), and moves with a tap
assert.ok(/row\.setSelected\(picked\);/.test(cfg) && /\(\(View\) checks\.get\(i\)\.getParent\(\)\)\.setSelected\(on\);/.test(cfg), "tank picker state");
// pictures in the widget layouts: decorative (@null) or named
const L = "app/android/app/src/main/res/layout/";
for (const f of fs.readdirSync(path.join(__dirname, "..", L)).filter((x) => /^widget_.*\.xml$/.test(x))) {
  const x = read(L + f);
  for (const m of x.matchAll(/<(ImageView|ImageButton)\b[\s\S]*?\/?>/g)) assert.ok(/android:contentDescription="(@null|[A-Z][^"]+)"/.test(m[0]), `${f}: ${m[1]} has a content description (or @null)`);
}
// labels are Title Case in what the code adds
for (const src of [svc, tank, next, water]) for (const m of src.matchAll(/"((?:Tap|Logged|Due|Days|High|Low|In Range|Target|No Target|Siphon Pro)[^"]*)"/g)) {
  const words = m[1].trim().split(/\s+/).filter((w) => /^[a-z]/.test(w) && !/^(d|ml|ppm)$/.test(w));
  assert.deepStrictEqual(words, [], `Title Case: "${m[1]}"`);
}

// iPhone widgets (SwiftUI): VoiceOver labels in Title Case, the same words as Android
const sw = read("app/ios/App/Shared/SiphonWidgetViews.swift"), look = read("app/ios/App/Shared/SiphonLook.swift");
for (const s of ['"\\(row.late) Days Late" : "Due Today"', '"\\(what), Logged, Tap To Undo"', '"\\(what), Tap Again To Log"', '"\\(what), Tap Twice To Log"', '"\\(what), Tap To Open"', '", Above Target"', '", Below Target"', '", Target \\(v.range)"']) assert.ok(sw.includes(s), `iOS label: ${s}`);
assert.ok(!/days late|due today"|Tap to undo|Tap again to log|Tap twice to log|above target|below target/.test(sw), "no sentence-case labels left");
assert.ok(/\.accessibilityElement\(children: \.combine\)\.accessibilityLabel\(said\(f\)\)/.test(sw) && /private func said\(_ f: Face\) -> String/.test(sw), "Next Up reads as one");
assert.ok(/struct CheckView[\s\S]*?\.accessibilityHidden\(true\)/.test(look) && /struct IconView[\s\S]*?\.accessibilityHidden\(true\)/.test(look), "the circle and icons are pictures only");
console.log("test751 ok");
