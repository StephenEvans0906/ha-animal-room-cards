// Room apps widgets (Dec 2026 widget review): Corkbark and Leaflitter "Due Today" on Android and iPhone.
// - Corkbark's widget data has today and the next 6 days (rows for each day as that day's model sees them), up to 10 rows
// - both Android layouts (narrow and wide) have the 8 row slots, the icon, the date / colonies line, "+N More" and the stamp
//   that the Java fills, and the Java picks the layout and the rows that fit from the widget's size, redraws on resize,
//   names the widget for TalkBack and reads today's day
// - the themes: Corkbark #06140a + #f0a344, Leaflitter #140b06 + #b9eaa0; drawn picker previews exist; no previewLayout left
//   pointing at a removed file
// - wording: Title Case labels, sentence-case sentences, no "tick", no decorative emoji
// - iPhone: small, medium and large; today's part of the week; "+N More"; Leaflitter's count and days late
const assert = require("assert");
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const R = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const M = require("../apps/reptile/www/rmodel.js");
const item = (summary, d) => ({ uid: "u-" + summary, summary, description: JSON.stringify(d) });

// Corkbark: a week of widget days
const lists = { animals: ["Pip", "Bowser", "Ember", "Kiwi", "Tar", "Azul", "Sunny", "Jade", "Cali", "Ziggy", "Bean", "Mango"].map((n, i) => item(n, { id: n.toLowerCase(), species: "Corn Snake", feedDays: 3 + (i % 5), acquired: "2026-11-01" })), log: [] };
const T = "2026-12-24", m0 = M.build(lists, { today: T });
const later = [1, 2, 3, 4, 5, 6].map((i) => M.build(lists, { today: M.addDays(T, i) }));
const wd = M.widgetData(m0, later);
assert.deepStrictEqual(Object.keys(wd.days), [T, ...later.map((x) => x.today)], "today and the next 6 days");
assert.deepStrictEqual(wd.days[T].rows, wd.rows, "today's day is the top level too");
assert.ok(wd.rows.length > 6 && wd.rows.length <= 500, `every due row, then upcoming feeds up to 10 (${wd.rows.length})`); // (test1266: the widgets count Late / More from them)
assert.ok(wd.stamp > 0 && /^\d+ Due Today$|^Nothing Due Today$/.test(wd.header));
assert.ok(!("days" in M.widgetData(m0)), "without later days: the shape older code expects");
assert.ok(R("apps/reptile/www/rapp.js").includes("M.widgetData(model, later)"), "the app sends the week");

// Android layouts
for (const [dir, p, files] of [["apps/reptile/android/app/src/main/res/layout/", "w", ["widget_reptile.xml", "widget_reptile_wide.xml"]], ["apps/isopod/native/android/res/layout/", "iso", ["iso_widget.xml", "iso_widget_wide.xml"]]]) {
  for (const f of files) {
    const x = R(dir + f);
    for (let i = 1; i <= 8; i++) for (const k of ["row", "dot", "name", "task"]) assert.ok(x.includes(`@+id/${p}_${k}${i}"`), `${f}: ${p}_${k}${i}`);
    for (const k of ["root", "title", "sub", "icon", "body", "etitle", "esub", "more", "stamp"]) assert.ok(x.includes(`@+id/${p}_${k}"`), `${f}: ${p}_${k}`);
    assert.ok(/android:src="@mipmap\/ic_launcher"/.test(x) && /importantForAccessibility="no"/.test(x), `${f}: the app icon, hidden from TalkBack`);
    assert.ok(!/textSize="(9|10)sp"/.test(x.replace(/android:textSize="11sp"/g, "")), `${f}: nothing under 11sp`);
  }
}
for (const [f, layouts, root] of [["apps/reptile/android/app/src/main/java/app/onemoretank/reptileroom/ReptileWidget.java", ["widget_reptile_wide", "widget_reptile"], "w_root"], ["apps/isopod/native/android/java/IsoWidget.java", ["iso_widget_wide", "iso_widget"], "iso_root"]]) {
  const j = R(f);
  assert.ok(layouts.every((l) => j.includes(`R.layout.${l}`)) && /w >= 250 && h < 300/.test(j), `${f}: the layout follows the size`);
  assert.ok(/OPTION_APPWIDGET_MIN_WIDTH/.test(j) && /OPTION_APPWIDGET_MAX_HEIGHT/.test(j) && /onAppWidgetOptionsChanged/.test(j), `${f}: redraws for its size`);
  assert.ok(/\(heightDp - 86\) \/ rowH/.test(j) && /wide \? 26 : 42/.test(j), `${f}: rows that fit`);
  assert.ok(j.includes(`setContentDescription(R.id.${root}`) && j.includes(`setOnClickPendingIntent(R.id.${root}`), `${f}: TalkBack hears the rows; a tap anywhere opens the app`);
  assert.ok(/"yyyy-MM-dd"/.test(j) && /optJSONObject\("days"\)/.test(j), `${f}: today's part of the week`);
  assert.ok(/\+" \+ more \+ " More"|"\+" \+ more \+ " More"/.test(j), `${f}: +N More`);
  assert.ok(/w < 170 \? View.GONE/.test(j), `${f}: the icon steps aside on the smallest 2x2`);
}
// the narrow and wide model in the preview renderer is the same as the Java
const rj = R("docs/design/roomapps-widgets/render.js");
assert.ok(/narrow = w < 250, wide = !narrow && h < 300, rowH = wide \? 26 : 42/.test(rj) && /\(h - 86\) \/ rowH/.test(rj), "render.js draws with the Java's rules");
// pickers and themes
const info = R("apps/reptile/android/app/src/main/res/xml/reptile_widget_info.xml"), iinfo = R("apps/isopod/native/android/res/xml/iso_widget_info.xml");
assert.ok(/previewImage="@drawable\/widget_preview_due"/.test(info) && !/previewLayout/.test(info) && fs.existsSync(path.join(ROOT, "apps/reptile/android/app/src/main/res/drawable-nodpi/widget_preview_due.png")));
assert.ok(/previewImage="@drawable\/iso_widget_preview"/.test(iinfo) && !/previewLayout/.test(iinfo) && fs.existsSync(path.join(ROOT, "apps/isopod/native/android/res/drawable-nodpi/iso_widget_preview.png")));
assert.ok(/minWidth="110dp"/.test(iinfo), "Leaflitter fits 2x2");
assert.ok(!fs.existsSync(path.join(ROOT, "apps/reptile/android/app/src/main/res/layout/widget_preview.xml")));
const cfg = JSON.parse(R("apps/reptile/app.config.json"));
assert.strictEqual(cfg.background, "#06140a"); assert.strictEqual(cfg.accent, "#f0a344");
assert.ok(/@color\/app_background/.test(R("apps/reptile/android/app/src/main/res/drawable/widget_bg.xml")) && /#4DF0A344/.test(R("apps/reptile/android/app/src/main/res/values/colors.xml")), "Corkbark: forest green, orange edge");
assert.ok(/#93B46C/.test(R("apps/reptile/android/app/src/main/res/values/colors.xml")), "the same ok green as the iPhone");
assert.ok(/#FF140B06/.test(R("apps/isopod/native/android/res/drawable/iso_widget_bg.xml")) && /#FFB9EAA0/.test(R("apps/isopod/native/android/res/values/iso_colors.xml")), "Leaflitter: brown, leaf green");

// wording: strings the widgets show
const words = [R("apps/reptile/android/app/src/main/res/values/strings.xml"), R("apps/reptile/android/app/build.gradle"), R("apps/isopod/native/android/java/IsoWidget.java"), R("apps/reptile/ios/App/ReptileWidget/ReptileWidget.swift"), R("apps/isopod/native/ios/IsoWidget/IsoWidget.swift"), R("apps/isopod/src/isoapp.js").slice(R("apps/isopod/src/isoapp.js").indexOf("function widgetJson"), R("apps/isopod/src/isoapp.js").indexOf("function widgetSoon"))].join("\n");
assert.ok(!/\btick/i.test(words) && !/🌿/.test(words), "no tick wording, no decorative emoji");
for (const s of ["Open \" + appConfig.appName + \" To Update", "Tap to open \" + appConfig.appName + \".", "Feeds and care due today show here.", "Every Colony Is Tended", "Add Your First Colony", "Nothing needs care today."]) assert.ok(words.includes(s), s);
assert.ok(R("apps/reptile/ios/App/ReptileWidget/ReptileWidget.swift").includes('.description("What\'s due today across your animals. Tap to open the app.")'), "the iPhone description is a sentence");

// iPhone
const rs = R("apps/reptile/ios/App/ReptileWidget/ReptileWidget.swift"), st = R("apps/reptile/ios/App/Shared/ReptileWidgetStore.swift"), is = R("apps/isopod/native/ios/IsoWidget/IsoWidget.swift");
assert.ok(/\.supportedFamilies\(\[\.systemSmall, \.systemMedium, \.systemLarge\]\)/.test(rs));
assert.ok(/func forToday/.test(st) && /\.forToday\(\)/.test(st) && /var days: \[String: Day\]\?/.test(st), "Corkbark iPhone: today's part of the week");
assert.ok(/To Update/.test(rs) && /More"\)/.test(rs) && /accessibilityElement\(children: \.combine\)/.test(rs));
assert.ok(/late: \(\$0\["late"\] as\? Int\)/.test(is) && /o\["count"\]/.test(is) && /More"\)/.test(is) && /0x14 \/ 255, green: 0x0B/.test(is), "Leaflitter iPhone: days late, count, +N More, the brown background");
// braces balance in the Swift (a cheap stand-in for the compiler, which needs a Mac)
for (const [n, s] of [["ReptileWidget.swift", rs], ["ReptileWidgetStore.swift", st], ["IsoWidget.swift", is]]) {
  const code = s.replace(/"(?:\\.|[^"\\])*"/g, '""').replace(/\/\/.*$/gm, "");
  for (const [o, c] of [["{", "}"], ["(", ")"], ["[", "]"]]) assert.strictEqual(code.split(o).length, code.split(c).length, `${n}: ${o}${c} balance`);
}
console.log("test1182 ok");
