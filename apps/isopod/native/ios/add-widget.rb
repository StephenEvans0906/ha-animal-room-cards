# Adds the "Due Today" widget extension (IsoWidget) to the generated iOS project and embeds it in the app, once.
# ruby add-widget.rb <path to App.xcodeproj> <app id>     (run by scripts/ios.js on a Mac; needs the xcodeproj gem)
require "xcodeproj"
path, app_id = ARGV
project = Xcodeproj::Project.open(path)
app = project.targets.find { |t| t.name == "App" } or abort("no App target")
if project.targets.any? { |t| t.name == "IsoWidget" }
  puts "IsoWidget is already in the project"
  exit 0
end
ext = project.new_target(:app_extension, "IsoWidget", :ios, "16.0", nil, :swift)
group = project.main_group.find_subpath("IsoWidget", true)
group.set_source_tree("<group>"); group.set_path("IsoWidget")
ext.add_file_references([group.new_reference("IsoWidget.swift")])
group.new_reference("Info.plist"); group.new_reference("IsoWidget.entitlements")
ext.build_configurations.each do |c|
  s = c.build_settings
  s["PRODUCT_BUNDLE_IDENTIFIER"] = "#{app_id}.widget"
  s["INFOPLIST_FILE"] = "IsoWidget/Info.plist"
  s["CODE_SIGN_ENTITLEMENTS"] = "IsoWidget/IsoWidget.entitlements"
  s["PRODUCT_NAME"] = "$(TARGET_NAME)"
  s["SWIFT_VERSION"] = "5.0"
  s["IPHONEOS_DEPLOYMENT_TARGET"] = "16.0"
  s["TARGETED_DEVICE_FAMILY"] = "1,2"
  s["SKIP_INSTALL"] = "YES"
  s["MARKETING_VERSION"] = "1.0"
  s["CURRENT_PROJECT_VERSION"] = "1"
  s["GENERATE_INFOPLIST_FILE"] = "NO"
  s["LD_RUNPATH_SEARCH_PATHS"] = ["$(inherited)", "@executable_path/Frameworks", "@executable_path/../../Frameworks"]
end
# the app: its entitlements (the App Group the widget reads) and the widget embedded
app_group = project.main_group.find_subpath("App", false)
app_group.new_reference("App.entitlements") if app_group && !app_group.files.any? { |f| f.path == "App.entitlements" }
app.build_configurations.each { |c| c.build_settings["CODE_SIGN_ENTITLEMENTS"] = "App/App.entitlements" }
app.add_dependency(ext)
embed = app.copy_files_build_phases.find { |p| p.name == "Embed App Extensions" } || app.new_copy_files_build_phase("Embed App Extensions")
embed.symbol_dst_subfolder_spec = :plug_ins
bf = embed.add_file_reference(ext.product_reference, true)
bf.settings = { "ATTRIBUTES" => ["RemoveHeadersOnCopy"] }
project.save
puts "added IsoWidget (#{app_id}.widget)"
