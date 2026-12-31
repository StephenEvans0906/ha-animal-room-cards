# Writes app/ios/App/App.xcodeproj from the folders beside it, so files never have to be added by hand in Xcode:
#   gem install xcodeproj && ruby app/ios/scripts/project.rb
# App (the app), SiphonWidgets (the widget extension), SiphonTests and SiphonUITests. Shared/ belongs to the app and the widgets.
# Run it after adding, renaming or removing a Swift file. `npx cap sync ios` only writes App/CapApp-SPM/Package.swift.
require "xcodeproj"
require "json"
ROOT = File.expand_path("../App", __dir__)
APP_ID = "app.siphon.tanks"
path = File.join(ROOT, "App.xcodeproj")
# the iPad switch is store/ipad.json's "siphon" (docs/launch/ipad.md); every build also sets it with scripts/ipad-family.js
IPAD = JSON.parse(File.read(File.expand_path("../../../store/ipad.json", __dir__)))["siphon"] == true
FileUtils.rm_rf(path)
pr = Xcodeproj::Project.new(path, false, 60)
pr.root_object.attributes = { "LastUpgradeCheck" => "2600", "LastSwiftUpdateCheck" => "2600", "TargetAttributes" => {} }
pr.build_configurations.each do |c|
  c.build_settings.merge!("IPHONEOS_DEPLOYMENT_TARGET" => "16.0", "SWIFT_VERSION" => "5.0", "TARGETED_DEVICE_FAMILY" => (IPAD ? "1,2" : "1"), "MARKETING_VERSION" => "1.0.5",
    "CURRENT_PROJECT_VERSION" => "1", "CODE_SIGN_STYLE" => "Automatic", "SIPHON_APP_STORE_ID" => "6851736963", "ENABLE_USER_SCRIPT_SANDBOXING" => "YES", "CLANG_ENABLE_MODULES" => "YES")
  c.build_settings["SWIFT_ACTIVE_COMPILATION_CONDITIONS"] = "DEBUG" if c.name == "Debug"
end

def target(pr, type, name, id, settings = {})
  t = pr.new_target(type, name, :ios, "16.0")
  t.frameworks_build_phase.files.to_a.each(&:remove_from_project) # (Swift links what it imports)
  t.build_configurations.each do |c|
    c.build_settings = { "PRODUCT_BUNDLE_IDENTIFIER" => id, "PRODUCT_NAME" => "$(TARGET_NAME)", "SDKROOT" => "iphoneos" }.merge(settings)
    if c.name == "Debug" then c.build_settings["SWIFT_OPTIMIZATION_LEVEL"] = "-Onone" else c.build_settings.merge!("SWIFT_OPTIMIZATION_LEVEL" => "-O", "SWIFT_COMPILATION_MODE" => "wholemodule") end
  end
  t
end
paths = ["$(inherited)", "@executable_path/Frameworks"]
app = target(pr, :application, "App", APP_ID, "INFOPLIST_FILE" => "App/Info.plist", "CODE_SIGN_ENTITLEMENTS" => "App/Siphon.entitlements", "ASSETCATALOG_COMPILER_APPICON_NAME" => "AppIcon", "LD_RUNPATH_SEARCH_PATHS" => paths)
wid = target(pr, :app_extension, "SiphonWidgets", "#{APP_ID}.widgets", "INFOPLIST_FILE" => "Widgets/Info.plist", "CODE_SIGN_ENTITLEMENTS" => "Widgets/SiphonWidgets.entitlements", "APPLICATION_EXTENSION_API_ONLY" => "YES", "SKIP_INSTALL" => "YES", "LD_RUNPATH_SEARCH_PATHS" => paths + ["@executable_path/../../Frameworks"])
tst = target(pr, :unit_test_bundle, "SiphonTests", "#{APP_ID}.tests", "GENERATE_INFOPLIST_FILE" => "YES", "TEST_HOST" => "$(BUILT_PRODUCTS_DIR)/App.app/App", "BUNDLE_LOADER" => "$(TEST_HOST)")
uit = target(pr, :ui_test_bundle, "SiphonUITests", "#{APP_ID}.uitests", "GENERATE_INFOPLIST_FILE" => "YES", "TEST_TARGET_NAME" => "App")

add = lambda do |dir, targets|
  top = pr.main_group.new_group(dir, dir)
  Dir.glob("**/*.swift", base: File.join(ROOT, dir)).sort.each do |f|
    g = File.dirname(f) == "." ? top : (top.children.find { |c| c.display_name == File.dirname(f) } || top.new_group(File.dirname(f), File.dirname(f)))
    ref = g.new_file(File.basename(f))
    targets.each { |t| t.source_build_phase.add_file_reference(ref) }
  end
  top
end
g = add.call("App", [app])
["Info.plist", "Siphon.entitlements"].each { |f| g.new_file(f) }
["Assets.xcassets", "capacitor.config.json", "config.xml", "public"].each do |f|
  r = g.new_file(f)
  r.last_known_file_type = "folder" if f == "public"
  app.resources_build_phase.add_file_reference(r)
end
sb = g.new_variant_group("LaunchScreen.storyboard")
sb.new_file("Base.lproj/LaunchScreen.storyboard").name = "Base"
app.resources_build_phase.add_file_reference(sb)
s = add.call("Shared", [app, wid])
pv = s.new_file("PrivacyInfo.xcprivacy")
[app, wid].each { |t| t.resources_build_phase.add_file_reference(pv) }
w = add.call("Widgets", [wid])
["Info.plist", "SiphonWidgets.entitlements"].each { |f| w.new_file(f) }
add.call("Tests", [tst]); add.call("UITests", [uit])

# the widgets go inside the app
app.add_dependency(wid)
em = app.new_copy_files_build_phase("Embed Foundation Extensions")
em.symbol_dst_subfolder_spec = :plug_ins
em.add_file_reference(wid.product_reference).settings = { "ATTRIBUTES" => ["RemoveHeadersOnCopy"] }
tst.add_dependency(app); uit.add_dependency(app)
pr.root_object.attributes["TargetAttributes"] = { tst.uuid => { "TestTargetID" => app.uuid }, uit.uuid => { "TestTargetID" => app.uuid } }

# Capacitor and its plugins (CapApp-SPM/Package.swift, written by `npx cap sync ios`)
pk = pr.new(Xcodeproj::Project::Object::XCLocalSwiftPackageReference)
pk.relative_path = "CapApp-SPM"
pr.root_object.package_references << pk
dep = pr.new(Xcodeproj::Project::Object::XCSwiftPackageProductDependency)
dep.package = pk
dep.product_name = "CapApp-SPM"
app.package_product_dependencies << dep
bf = pr.new(Xcodeproj::Project::Object::PBXBuildFile)
bf.product_ref = dep
app.frameworks_build_phase.files << bf

pr.predictabilize_uuids
pr.save
sc = Xcodeproj::XCScheme.new
sc.configure_with_targets(app, tst)
sc.add_test_target(uit)
sc.launch_action.build_configuration = "Debug"
sc.archive_action.build_configuration = "Release"
sc.save_as(path, "Siphon", true)
puts "wrote #{path}: #{pr.targets.map(&:name).join(", ")}"
