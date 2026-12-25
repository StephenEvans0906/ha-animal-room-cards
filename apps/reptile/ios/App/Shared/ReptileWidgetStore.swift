import Foundation

// In both the app and the ReptileWidget extension: where the app leaves the widget's rows, and how they are read.
// The App Group's name is never written in a source file: Info.plist has ReptileAppGroup = $(REPTILE_APP_GROUP), which
// Reptile.xcconfig (made by scripts/configure.js from app.config.json) sets to group.<bundle ID>.

/// What the web app sends: Capacitor.Plugins.ReptileWidget.update({ data }) with data as a JSON string.
/// {"header":"2 Due Today","rows":[{"name":"Noodle","text":"Feed Due Today","state":"late|due|soon|ok"}],"empty":"All Caught Up","stamp":ms}
/// Since Dec 2026 it also has "days": {"YYYY-MM-DD": {header, rows, empty}} for today and the next 6 days, so the widget
/// is right on later days without the app open (`forToday` picks this iPhone's day; past them it asks to open the app).
struct ReptileWidgetData: Decodable {
    struct Row: Decodable, Hashable {
        var name: String?
        var text: String?
        var state: String?
    }
    struct Day: Decodable {
        var header: String?
        var rows: [Row]?
        var empty: String?
    }
    var header: String?
    var rows: [Row]?
    var empty: String?
    var stamp: Double?
    var days: [String: Day]?
    /// true when the app sent days and none of them is today (the widget then says "Open … To Update")
    var stale: Bool? = nil

    /// Today's part by this iPhone's clock (or the whole thing from an older app version).
    func forToday(_ now: Date = Date()) -> ReptileWidgetData {
        guard let days = days, !days.isEmpty else { return self }
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"
        guard let d = days[f.string(from: now)] else { return ReptileWidgetData(header: nil, rows: [], empty: nil, stamp: stamp, days: nil, stale: true) }
        return ReptileWidgetData(header: d.header, rows: d.rows, empty: d.empty, stamp: stamp, days: nil, stale: false)
    }
}

enum ReptileWidgetStore {
    static let kind = "ReptileWidget"
    static let key = "reptileWidget.data"

    /// group.<bundle ID>, from the build (nil if the build setting is missing, so nothing is written to the wrong place).
    static var group: String? {
        guard let g = Bundle.main.object(forInfoDictionaryKey: "ReptileAppGroup") as? String, g.hasPrefix("group."), !g.contains("$(") else { return nil }
        return g
    }

    static var defaults: UserDefaults? { group.flatMap { UserDefaults(suiteName: $0) } }

    /// The app's name as the person sees it (CFBundleDisplayName = $(REPTILE_APP_NAME) in both Info.plists).
    static var appName: String {
        (Bundle.main.object(forInfoDictionaryKey: "CFBundleDisplayName") as? String).flatMap { $0.isEmpty || $0.contains("$(") ? nil : $0 } ?? "The App"
    }

    /// Saves the JSON string the app sent. False when the App Group can't be reached (capability or entitlement missing).
    @discardableResult
    static func save(_ json: String) -> Bool {
        guard let d = defaults else { return false }
        d.set(json, forKey: key)
        return true
    }

    /// The last rows the app sent, or nil (never sent, or not readable): the widget then says "Open … To Load".
    static func load() -> ReptileWidgetData? {
        guard let s = defaults?.string(forKey: key), let data = s.data(using: .utf8) else { return nil }
        return (try? JSONDecoder().decode(ReptileWidgetData.self, from: data))?.forToday()
    }
}
