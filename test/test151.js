// More home screen widgets (test151): the Android side is wired up. Next Up (1x1 / 2x1), Tank and Water (2x2+, a tank
// picked when added) beside the Today widget: receivers and the tank picker in the manifest, provider info with a
// preview image and a description, layouts made only of views a widget may use, every resource the Java names exists,
// tap twice to log through the same queue, Free footers open the Siphon Pro sheet, a redraw just after midnight, and a
// redraw on resize. (The Java compiles in CI's APK build; this checks what a compile can't.)
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const M = path.join(__dirname, "../app/android/app/src/main");
const read = (p) => fs.readFileSync(path.join(M, p), "utf8");
const J = (n) => read(`java/io/github/stephenevans0906/fishroom/${n}.java`);
const noComments = (x) => x.replace(/<!--[\s\S]*?-->/g, "");

const man = read("AndroidManifest.xml");
for (const [cls, info] of [["SiphonWidget", "siphon_widget_info"], ["SiphonNextUpWidget", "siphon_nextup_info"], ["SiphonTankWidget", "siphon_tank_info"], ["SiphonWaterWidget", "siphon_water_info"]]) {
  assert.ok(new RegExp(`<receiver android:name="\\.${cls}"[^>]*android:label="@string/(\\w+)"[\\s\\S]*?APPWIDGET_UPDATE[\\s\\S]*?@xml/${info}"`).test(man), `${cls} receiver in the manifest`);
  const x = read(`res/xml/${info}.xml`);
  const prev = (x.match(/android:previewImage="@drawable\/(\w+)"/) || [])[1];
  assert.ok(prev && fs.existsSync(path.join(M, `res/drawable-nodpi/${prev}.png`)), `${info}: a preview image for the widget picker`);
  assert.ok(fs.statSync(path.join(M, `res/drawable-nodpi/${prev}.png`)).size < 200 * 1024, `${prev}.png stays small`);
  const desc = (x.match(/android:description="@string\/(\w+)"/) || [])[1];
  assert.ok(desc && new RegExp(`<string name="${desc}">`).test(read("res/values/strings.xml")), `${info}: a description`);
  assert.ok(/resizeMode="horizontal\|vertical"/.test(x) && /updatePeriodMillis="1800000"/.test(x), `${info}: resizable, refreshed every 30 minutes`);
  const lay = (x.match(/android:initialLayout="@layout\/(\w+)"/) || [])[1];
  assert.ok(lay && fs.existsSync(path.join(M, `res/layout/${lay}.xml`)), `${info}: its layout`);
}
for (const n of ["widget_nextup_name", "widget_tank_name", "widget_water_name"]) assert.ok(read("res/values/strings.xml").includes(`name="${n}"`), n);
assert.ok(/targetCellWidth="2"[\s\S]*targetCellHeight="1"/.test(read("res/xml/siphon_nextup_info.xml")) && /minResizeWidth="40dp"/.test(read("res/xml/siphon_nextup_info.xml")), "Next Up starts 2x1, and goes down to 1x1 (test153 has every default)");
for (const f of ["siphon_tank_info", "siphon_water_info"]) {
  const x = read(`res/xml/${f}.xml`);
  assert.ok(/android:configure="io\.github\.stephenevans0906\.fishroom\.WidgetConfigActivity"/.test(x) && /widgetFeatures="reconfigurable"/.test(x), `${f}: asks for a tank, and can be changed later`);
}
assert.ok(/android:name="\.WidgetConfigActivity"[\s\S]*?android:exported="true"[\s\S]*?APPWIDGET_CONFIGURE/.test(man), "the tank picker answers the home screen");
assert.ok(/<receiver android:name="\.WidgetClock"[\s\S]*?TIME_SET[\s\S]*?TIMEZONE_CHANGED/.test(man), "redraw on a clock or time zone change");
assert.ok(!/SCHEDULE_EXACT_ALARM" \/>/.test(man.replace(/tools:node="remove"/, "")) || /SCHEDULE_EXACT_ALARM" tools:node="remove"/.test(man), "still no exact alarms");

// layouts: only views RemoteViews allows (a plain View leaves a widget on "Problem loading widget")
const OK = new Set(["FrameLayout", "LinearLayout", "RelativeLayout", "GridLayout", "TextView", "ImageView", "ImageButton", "Button", "ListView", "GridView", "StackView", "AdapterViewFlipper", "ViewFlipper", "ProgressBar", "Chronometer", "AnalogClock", "ViewStub"]);
const layouts = fs.readdirSync(path.join(M, "res/layout")).filter((f) => /^widget_.*\.xml$/.test(f));
assert.ok(layouts.length >= 10, `widget layouts: ${layouts}`);
const ids = new Set();
for (const f of layouts) {
  const x = noComments(read(`res/layout/${f}`));
  for (const m of x.matchAll(/<([A-Za-z.]+)[\s>]/g)) assert.ok(OK.has(m[1]), `${f}: <${m[1]}> can't be used in a widget`);
  for (const m of x.matchAll(/@\+id\/(\w+)/g)) ids.add(m[1]);
  assert.ok(!/[^\\]'/.test(x.replace(/<\?xml[^>]*>/, "")), `no unescaped apostrophe in ${f}`);
}
assert.ok(!/[^\\]'/.test(noComments(read("res/values/strings.xml")).replace(/<\?xml[^>]*>/, "")), "no unescaped apostrophe in strings.xml");

// every resource the widgets' Java names exists
const java = ["SiphonWidget", "SiphonWidgetService", "WidgetTapActivity", "WidgetKit", "WidgetClock", "SiphonNextUpWidget", "SiphonTankWidget", "SiphonWaterWidget", "WidgetConfigActivity"].map(J).join("\n");
const drawables = new Set([...fs.readdirSync(path.join(M, "res/drawable")), ...fs.readdirSync(path.join(M, "res/drawable-nodpi"))].map((f) => f.replace(/\..*$/, "")));
for (const m of java.matchAll(/R\.drawable\.(\w+)/g)) assert.ok(drawables.has(m[1]), `drawable ${m[1]} exists`);
for (const m of java.matchAll(/R\.layout\.(\w+)/g)) assert.ok(fs.existsSync(path.join(M, `res/layout/${m[1]}.xml`)), `layout ${m[1]} exists`);
for (const m of java.matchAll(/(?<!android\.)R\.id\.(\w+)/g)) assert.ok(ids.has(m[1]), `id ${m[1]} is in a widget layout`);
// one set of icons for every widget (the Today widget's rows use the same mapping)
assert.ok(/static int icon\(String kind\) \{ return WidgetKit\.icon\(kind\); \}/.test(J("SiphonWidgetService")), "Today's rows use the shared icons");
for (const k of ["wc", "feed", "gear", "dose", "test", "treat", "quar"]) assert.ok(new RegExp(`case "${k}": return R\\.drawable\\.ic_w_`).test(J("WidgetKit")), `an icon for ${k}`);
for (const f of fs.readdirSync(path.join(M, "res/drawable")).filter((f) => /^ic_w_/.test(f))) assert.ok(/<vector[\s\S]*pathData="[^"]+"/.test(read(`res/drawable/${f}`)), `${f} is a vector`);

// each new widget: redraws after a resize, books the midnight redraw, opens the Siphon Pro sheet from Free, never blank
for (const n of ["SiphonNextUpWidget", "SiphonTankWidget", "SiphonWaterWidget"]) {
  const x = J(n);
  assert.ok(/onAppWidgetOptionsChanged/.test(x), `${n} redraws when resized`);
  assert.ok(/WidgetKit\.scheduleMidnight\(ctx\)/.test(x), `${n} books the midnight redraw`);
  assert.ok(/WidgetKit\.openPro\(ctx\)/.test(x), `${n}: Free opens the Siphon Pro sheet`);
  assert.ok(/catch \(Exception e\) \{[\s\S]{0,800}openApp/.test(x), `${n}: a face that can't be drawn still opens Siphon`);
  assert.ok(/WidgetKit\.updateEverything|static void updateAll/.test(x), `${n} redraws with the others`);
}
for (const n of ["SiphonTankWidget", "SiphonWaterWidget"]) assert.ok(/onDeleted[\s\S]*WidgetKit\.forget/.test(J(n)) && /pickTank/.test(J(n)), `${n} forgets its tank when removed, and asks again when its tank is gone`);
const kit = J("WidgetKit");
assert.ok(/KINDS = \{ SiphonWidget\.class, SiphonNextUpWidget\.class, SiphonTankWidget\.class, SiphonWaterWidget\.class \}/.test(kit), "every kind redraws together");
assert.ok(/setWindow\(AlarmManager\.RTC, c\.getTimeInMillis\(\)/.test(kit) && /HOUR_OF_DAY, 0\); c\.set\(Calendar\.MINUTE, 1\)/.test(kit), "a redraw a minute after midnight");
assert.ok(/public static void updateAll\(Context ctx\) \{ WidgetKit\.updateEverything\(ctx\); \}/.test(J("SiphonWidget")), "the app's refresh redraws every kind");
assert.ok(/ACTION_MIDNIGHT/.test(J("WidgetClock")) && /updateEverything/.test(J("WidgetClock")), "the clock receiver redraws them");
// taps: the same queue as the Today widget; Next Up moves on after a tick, the Tank and Water headers open the tank
const tap = J("WidgetTapActivity");
assert.ok(/getStringExtra\("openTank"\)/.test(tap) && /put\("open", form\)/.test(tap), "a header opens its tank");
assert.ok(/redrawSoon\(this, SiphonNextUpWidget\.HOLD_MS \+ 500, 4\)/.test(tap) && /getBroadcast\(ctx, code, i,/.test(J("SiphonWidget")), "Next Up shows the next task after a tick (its own alarm: an arm tap can't move it)");
assert.ok(/getBooleanExtra\("held", false\)/.test(tap) && /HOLD_MS \+ 2000\) return;/.test(tap) && /tapRow\(ctx, id, key, justDone\)/.test(J("SiphonNextUpWidget")), "an old Logged face on Next Up never unticks a task");
assert.ok(/onRestored[\s\S]*WidgetKit\.restore/.test(J("SiphonTankWidget")) && /onRestored[\s\S]*WidgetKit\.restore/.test(J("SiphonWaterWidget")), "tank choices follow a restore onto a new phone");
assert.ok(/new Intent\(ctx, WidgetTapActivity\.class\)\.putExtra\("key", key\)/.test(kit) && /siphon-widget:\/\/row\//.test(kit), "each row its own tap");
// the picker lists tanks from widget.json and saves the choice per widget
const cfg = J("WidgetConfigActivity");
assert.ok(/setResult\(RESULT_CANCELED\)/.test(cfg) && /setResult\(RESULT_OK/.test(cfg) && /WidgetKit\.setTankFor/.test(cfg) && /Toast\.makeText/.test(cfg), "picker: cancel leaves it off, a pick saves and says so");
// Title Case on what the widgets say
const said = [...java.matchAll(/"([A-Z][A-Za-z' \u2019]+(?: [A-Za-z\u2019']+)+)"/g)].map((m) => m[1]).filter((s) => / /.test(s) && !/^(EEE|MMM)/.test(s));
// (hints and footers that tell the person what to do are sentences, in sentence case: "Open Siphon to update",
// "Log these from here with Siphon Pro"; AGENTS.md rule 4)
const hint = (s) => /^(Open Siphon|Log) [a-z]/.test(s);
for (const s of said.filter((x) => !hint(x))) for (const word of s.split(" ")) assert.ok(!/^[a-z]/.test(word) || ["dp"].includes(word), `Title Case: "${s}"`);
// the previews are drawn by a script kept with the app
assert.ok(fs.existsSync(path.join(__dirname, "../app/scripts/widget-previews.js")), "preview script");
console.log("test151 ok");
