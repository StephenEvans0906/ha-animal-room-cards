// Reptile app, iPhone project (apps/reptile/ios), checked by reading it (no Mac here):
// - the Xcode project parses, has the app and the ReptileWidget extension (embedded in the app), and every Swift file
//   is in the right target;
// - the bundle ID, name and App Group come from build settings ($(REPTILE_…)), which scripts/configure.js writes into
//   the gitignored ios/App/Reptile.xcconfig from app.config.json; no iOS file repeats the app ID;
// - the native plugin is named ReptileWidget with an update method, registered the Capacitor 9 way, saving to the App
//   Group and redrawing the widgets.
const assert = require("assert");
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
const IOS = path.join(ROOT, "apps/reptile/ios/App");
const R = (p) => fs.readFileSync(path.join(IOS, p), "utf8");
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "apps/reptile/app.config.json"), "utf8"));

// ---------- a small reader for Xcode's project format (OpenStep plist) ----------
function parsePbx(src) {
  let i = 0;
  const ws = () => {
    for (;;) {
      while (i < src.length && /\s/.test(src[i])) i++;
      if (src.startsWith("//", i)) { i = src.indexOf("\n", i); if (i < 0) i = src.length; continue; }
      if (src.startsWith("/*", i)) { const e = src.indexOf("*/", i + 2); assert.ok(e > 0, "unclosed comment"); i = e + 2; continue; }
      break;
    }
  };
  const value = () => {
    ws();
    const c = src[i];
    if (c === "{") {
      i++; const o = {};
      for (;;) {
        ws(); if (src[i] === "}") { i++; return o; }
        const k = value(); ws(); assert.strictEqual(src[i], "=", `"=" expected at ${i}`); i++;
        o[k] = value(); ws(); assert.strictEqual(src[i], ";", `";" expected at ${i}`); i++;
      }
    }
    if (c === "(") {
      i++; const a = [];
      for (;;) {
        ws(); if (src[i] === ")") { i++; return a; }
        a.push(value()); ws();
        if (src[i] === ",") i++; else { assert.strictEqual(src[i], ")", `")" expected at ${i}`); }
      }
    }
    if (c === '"') {
      let s = ""; i++;
      while (src[i] !== '"') { assert.ok(i < src.length, "unclosed string"); if (src[i] === "\\") i++; s += src[i++]; }
      i++; return s;
    }
    const m = /^[A-Za-z0-9_$./\-+]+/.exec(src.slice(i, i + 400));
    assert.ok(m, `unexpected "${src.slice(i, i + 20)}" at ${i}`);
    i += m[0].length; return m[0];
  };
  const out = value(); ws();
  assert.strictEqual(i, src.length, "nothing after the project's closing brace");
  return out;
}

const pbxSrc = R("App.xcodeproj/project.pbxproj");
// balanced braces and parentheses outside strings and comments
{
  const bare = pbxSrc.replace(/\/\*[\s\S]*?\*\//g, "").replace(/"(?:[^"\\]|\\.)*"/g, '""');
  let b = 0, p = 0;
  for (const ch of bare) { if (ch === "{") b++; if (ch === "}") b--; if (ch === "(") p++; if (ch === ")") p--; assert.ok(b >= 0 && p >= 0); }
  assert.strictEqual(b, 0, "braces balance"); assert.strictEqual(p, 0, "parentheses balance");
}
const pbx = parsePbx(pbxSrc);
const O = pbx.objects;
const obj = (id) => { assert.ok(O[id], `object ${id} exists`); return O[id]; };
// every 24-character ID the project mentions is defined once
for (const id of new Set(pbxSrc.match(/\b[0-9A-F]{24}\b/g))) assert.ok(O[id], `${id} is referenced but not defined`);
const project = obj(pbx.rootObject);
assert.strictEqual(project.isa, "PBXProject");
const targets = project.targets.map(obj);
const byName = Object.fromEntries(targets.map((t) => [t.name, t]));
assert.ok(byName.App && byName.ReptileWidget, "the App and ReptileWidget targets exist");
assert.strictEqual(byName.App.productType, "com.apple.product-type.application");
assert.strictEqual(byName.ReptileWidget.productType, "com.apple.product-type.app-extension");
assert.strictEqual(obj(byName.ReptileWidget.productReference).path, "ReptileWidget.appex");

// the files each target compiles, as paths from ios/App
const parents = {};
for (const [id, o] of Object.entries(O)) if (o.children) for (const c of o.children) parents[c] = id;
const fullPath = (id) => { const parts = []; for (let x = id; x; x = parents[x]) { if (O[x].path && O[x].sourceTree === "<group>") parts.unshift(O[x].path); } return parts.join("/"); };
const phase = (t, isa) => t.buildPhases.map(obj).find((p) => p.isa === isa);
const sources = (t) => phase(t, "PBXSourcesBuildPhase").files.map((f) => fullPath(obj(f).fileRef)).sort();
for (const f of [...sources(byName.App), ...sources(byName.ReptileWidget)]) assert.ok(fs.existsSync(path.join(IOS, f)), `${f} exists`);
assert.deepStrictEqual(sources(byName.ReptileWidget), ["ReptileWidget/ReptileWidget.swift", "Shared/ReptileWidgetStore.swift"]);
for (const f of ["App/App.swift", "App/AppDelegate.swift", "App/CapacitorView.swift", "App/ReptileWidgetPlugin.swift", "App/SceneDelegate.swift", "Shared/ReptileWidgetStore.swift"]) {
  assert.ok(sources(byName.App).includes(f), `the app compiles ${f}`);
}
// every Swift file on disk is in a target
const swiftOnDisk = cp.execFileSync("git", ["ls-files", "--others", "--cached", "--exclude-standard", "*.swift"], { cwd: IOS, encoding: "utf8" }).split("\n").filter((f) => f && !f.startsWith("CapApp-SPM/"));
for (const f of swiftOnDisk) assert.ok(sources(byName.App).includes(f) || sources(byName.ReptileWidget).includes(f), `${f} is in a target`);

// the app embeds the widget and builds it first
const embed = byName.App.buildPhases.map(obj).find((p) => p.isa === "PBXCopyFilesBuildPhase");
assert.ok(embed && embed.dstSubfolderSpec === "13", "an Embed Foundation Extensions phase (PlugIns)");
assert.deepStrictEqual(embed.files.map((f) => obj(obj(f).fileRef).path), ["ReptileWidget.appex"]);
assert.ok(byName.App.dependencies.map(obj).some((d) => d.target && obj(d.target) === byName.ReptileWidget), "the app depends on the widget");

// build settings: everything about identity comes from Reptile.xcconfig
const cfgs = (o) => obj(o.buildConfigurationList).buildConfigurations.map(obj);
for (const c of cfgs(project)) assert.strictEqual(obj(c.baseConfigurationReference).path, "Reptile.xcconfig", `the project's ${c.name} uses Reptile.xcconfig`);
for (const c of cfgs(byName.App)) {
  assert.strictEqual(c.buildSettings.PRODUCT_BUNDLE_IDENTIFIER, "$(REPTILE_BUNDLE_ID)");
  assert.strictEqual(c.buildSettings.CODE_SIGN_ENTITLEMENTS, "App/Reptile.entitlements");
  assert.strictEqual(c.buildSettings.INFOPLIST_FILE, "App/Info.plist");
}
for (const c of cfgs(byName.ReptileWidget)) {
  assert.strictEqual(c.buildSettings.PRODUCT_BUNDLE_IDENTIFIER, "$(REPTILE_BUNDLE_ID).widget", "the widget's ID starts with the app's");
  assert.strictEqual(c.buildSettings.CODE_SIGN_ENTITLEMENTS, "ReptileWidget/ReptileWidget.entitlements");
  assert.strictEqual(c.buildSettings.INFOPLIST_FILE, "ReptileWidget/Info.plist");
  assert.strictEqual(c.buildSettings.APPLICATION_EXTENSION_API_ONLY, "YES");
  assert.strictEqual(c.buildSettings.IPHONEOS_DEPLOYMENT_TARGET, "16.0");
}

// Info.plists and entitlements: build settings, never the literal ID or name
const files = ["App.xcodeproj/project.pbxproj", "App/Info.plist", "ReptileWidget/Info.plist", "App/Reptile.entitlements", "ReptileWidget/ReptileWidget.entitlements"];
for (const f of files) {
  assert.ok(!R(f).includes(cfg.appId), `${f} doesn't repeat the app ID`);
  assert.ok(!R(f).includes("group." + cfg.appId), `${f} doesn't repeat the App Group`);
}
for (const f of ["App/Info.plist", "ReptileWidget/Info.plist"]) {
  const t = R(f);
  assert.ok(t.includes("<key>CFBundleIdentifier</key>\n\t<string>$(PRODUCT_BUNDLE_IDENTIFIER)</string>"), `${f}: bundle ID from the build`);
  assert.ok(t.includes("<key>CFBundleDisplayName</key>\n\t<string>$(REPTILE_APP_NAME)</string>"), `${f}: display name from the build`);
  assert.ok(t.includes("<key>ReptileAppGroup</key>\n\t<string>$(REPTILE_APP_GROUP)</string>"), `${f}: App Group from the build`);
  assert.ok(!t.includes(cfg.appName), `${f} doesn't repeat the app's name`);
}
assert.ok(R("ReptileWidget/Info.plist").includes("<string>com.apple.widgetkit-extension</string>"));
for (const f of ["App/Reptile.entitlements", "ReptileWidget/ReptileWidget.entitlements"]) {
  assert.ok(/<key>com\.apple\.security\.application-groups<\/key>\s*<array>\s*<string>\$\(REPTILE_APP_GROUP\)<\/string>\s*<\/array>/.test(R(f)), `${f}: the App Group`);
}

// Swift: the plugin, its registration, the store and the widget
const plugin = R("App/ReptileWidgetPlugin.swift"), view = R("App/CapacitorView.swift"), store = R("Shared/ReptileWidgetStore.swift"), widget = R("ReptileWidget/ReptileWidget.swift");
assert.ok(/class ReptileWidgetPlugin: CAPPlugin, CAPBridgedPlugin/.test(plugin));
assert.ok(/jsName = "ReptileWidget"/.test(plugin), 'the plugin is window.Capacitor.Plugins.ReptileWidget');
assert.ok(/CAPPluginMethod\(name: "update", returnType: CAPPluginReturnPromise\)/.test(plugin) && /@objc func update\(_ call: CAPPluginCall\)/.test(plugin), "it has update");
assert.ok(/ReptileWidgetStore\.save\(/.test(plugin) && /WidgetCenter\.shared\.reloadAllTimelines\(\)/.test(plugin), "update saves, then redraws every widget");
assert.ok(/call\.reject\(/.test(plugin) && /call\.resolve\(\["ok": true\]\)/.test(plugin), "update answers success or failure");
assert.ok(/class ReptileViewController: CAPBridgeViewController/.test(view) && /override public func capacitorDidLoad\(\)/.test(view) && /registerPluginInstance\(ReptileWidgetPlugin\(\)\)/.test(view), "registered the Capacitor 9 way");
assert.ok(/forInfoDictionaryKey: "ReptileAppGroup"/.test(store) && /UserDefaults\(suiteName:/.test(store), "the App Group's UserDefaults, named by the build");
assert.ok(!/"group\.[a-z]/.test(store + plugin + widget), "no App Group written in Swift");
assert.ok(/@main\s+struct \w+: Widget/.test(widget) && /\.supportedFamilies\(\[\.systemSmall, \.systemMedium, \.systemLarge\]\)/.test(widget), "a small, medium and large widget");
assert.ok(/kind: ReptileWidgetStore\.kind/.test(widget) && /kind = "ReptileWidget"/.test(store));
// the forest-green theme (Dec 2026) with the orange accent
for (const hex of ["0x06140A", "0xF0A344", "0xDC664D", "0xE8A640", "0x93B46C"]) assert.ok(widget.includes(hex), `widget color ${hex}`);
assert.ok(/"Open \\\(ReptileWidgetStore\.appName\) To Load"/.test(widget), "no data yet: Open <the app's name> To Load");
assert.ok(!widget.includes(cfg.appName) && !store.includes(cfg.appName), "the name comes from the bundle");
for (const [, s] of widget.matchAll(/Text\("([A-Za-z][^"\\]*)"\)/g)) {
  for (const w of s.split(/\s+/)) assert.ok(!/^[a-z]/.test(w), `Title Case on the widget: "${s}"`);
}
// the JSON fields the web app sends
for (const k of ["header", "rows", "empty", "stamp", "name", "text", "state"]) assert.ok(new RegExp(`var ${k}: `).test(store), `ReptileWidgetData.${k}`);
assert.ok(/"late"/.test(widget) && /"due"/.test(widget) && /"soon"/.test(widget));

// configure.js writes the xcconfig from app.config.json (and it stays out of git)
const xcPath = path.join(IOS, "Reptile.xcconfig");
if (fs.existsSync(xcPath)) fs.unlinkSync(xcPath);
cp.execFileSync(process.execPath, [path.join(ROOT, "apps/reptile/scripts/configure.js")], { stdio: "ignore" });
const xc = fs.readFileSync(xcPath, "utf8");
const setting = (k) => (new RegExp(`^${k} = (.*)$`, "m").exec(xc) || [])[1];
assert.strictEqual(setting("REPTILE_BUNDLE_ID"), cfg.appId);
assert.strictEqual(setting("REPTILE_APP_NAME"), cfg.appName);
assert.strictEqual(setting("REPTILE_APP_GROUP"), "group.$(REPTILE_BUNDLE_ID)");
const before = fs.statSync(xcPath).mtimeMs;
cp.execFileSync(process.execPath, [path.join(ROOT, "apps/reptile/scripts/configure.js")], { stdio: "ignore" });
assert.strictEqual(fs.readFileSync(xcPath, "utf8"), xc, "running it again changes nothing");
assert.strictEqual(fs.statSync(xcPath).mtimeMs, before, "and doesn't rewrite the file");
const ignored = cp.spawnSync("git", ["check-ignore", "-q", "apps/reptile/ios/App/Reptile.xcconfig"], { cwd: ROOT });
assert.strictEqual(ignored.status, 0, "Reptile.xcconfig is gitignored");
for (const p of ["apps/reptile/ios/App/CapApp-SPM/symlinks/capacitor-ios", "apps/reptile/ios/App/App/public/index.html", "apps/reptile/ios/App/App/capacitor.config.json"]) {
  assert.strictEqual(cp.spawnSync("git", ["check-ignore", "-q", p], { cwd: ROOT }).status, 0, `${p} is gitignored (made again by cap sync)`);
}
// the README says what to do on a Mac
const readme = fs.readFileSync(path.join(ROOT, "apps/reptile/ios/README.md"), "utf8");
assert.ok(/App Group/.test(readme) && /\.widget/.test(readme) && /configure\.js/.test(readme));
console.log("test907 ok");
