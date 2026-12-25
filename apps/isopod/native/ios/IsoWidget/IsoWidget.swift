import SwiftUI
import WidgetKit

// "Due Today" widget for the Isopod app: what the app last saved (IsoWidgetPlugin, App Group "__GROUP__"):
// {title, sub, rows: [{name, what, late}], count, empty, updated, days}. Redrawn when the app saves and just after midnight.
// The look follows the Dec 2026 widget review (the Android side is IsoWidget.java): the leaf-green serif title, the
// colonies line, a row per colony with an amber dot (coral when days late), "+N More" and when it was updated. Small and
// large use two-line rows, medium one-line rows; never half a row.
struct DueRow { let name: String; let what: String; let late: Int }
struct DueEntry: TimelineEntry {
    let date: Date
    let title: String
    let sub: String
    let rows: [DueRow]
    let count: Int
    let empty: String
    let message: String?
    let updated: Double
}

struct DueProvider: TimelineProvider {
    static let group = "__GROUP__"
    func read() -> DueEntry {
        let raw = UserDefaults(suiteName: DueProvider.group)?.string(forKey: "isowidget") ?? ""
        guard let data = raw.data(using: .utf8), var o = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else {
            return DueEntry(date: Date(), title: "Due Today", sub: "", rows: [], count: 0, empty: "Misting, protein and top-ups due today show here.", message: "Open __NAME__ To Load", updated: 0)
        }
        var message: String? = nil
        // the app sends the next 7 days ("days": {"YYYY-MM-DD": {sub, rows, count, empty}}): today's, by this iPhone's clock
        if let days = o["days"] as? [String: Any] {
            let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"
            if let d = days[f.string(from: Date())] as? [String: Any] { o["sub"] = d["sub"]; o["rows"] = d["rows"]; o["count"] = d["count"]; o["empty"] = d["empty"] }
            else { o["sub"] = ""; o["rows"] = []; o["empty"] = "It shows a week ahead from when the app was last opened."; message = "Open __NAME__ To Update" }
        }
        let rows = (o["rows"] as? [[String: Any]] ?? []).map { DueRow(name: ($0["name"] as? String) ?? "", what: ($0["what"] as? String) ?? "", late: ($0["late"] as? Int) ?? 0) }.filter { !$0.name.isEmpty || !$0.what.isEmpty }
        let sub = (o["sub"] as? String) ?? ""
        if message == nil && rows.isEmpty { message = sub.hasPrefix("No Colonies") ? "Add Your First Colony" : "Every Colony Is Tended" }
        return DueEntry(date: Date(), title: (o["title"] as? String) ?? "Due Today", sub: sub, rows: rows, count: max(rows.count, (o["count"] as? Int) ?? 0), empty: (o["empty"] as? String) ?? "", message: message, updated: (o["updated"] as? Double) ?? 0)
    }
    func placeholder(in context: Context) -> DueEntry { DueEntry(date: Date(), title: "Due Today", sub: "2 Of 5 Colonies", rows: [DueRow(name: "Rubber Ducky", what: "Misting", late: 2), DueRow(name: "Dairy Cow", what: "Protein", late: 0)], count: 2, empty: "", message: nil, updated: 0) }
    func getSnapshot(in context: Context, completion: @escaping (DueEntry) -> Void) { completion(context.isPreview ? placeholder(in: context) : read()) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<DueEntry>) -> Void) {
        let midnight = Calendar.current.startOfDay(for: Date().addingTimeInterval(86400)).addingTimeInterval(60)
        completion(Timeline(entries: [read()], policy: .after(midnight)))
    }
}

struct DueView: View {
    var entry: DueEntry
    @Environment(\.widgetFamily) var family
    static let gold = Color(red: 0xB9 / 255, green: 0xEA / 255, blue: 0xA0 / 255) // leaf green, the accent
    static let parch = Color(red: 0xEF / 255, green: 0xE6 / 255, blue: 0xD0 / 255)
    static let soft = Color(red: 0xB3 / 255, green: 0xAB / 255, blue: 0x94 / 255)
    static let due = Color(red: 0xE3 / 255, green: 0xA8 / 255, blue: 0x57 / 255)
    static let late = Color(red: 0xEE / 255, green: 0x8D / 255, blue: 0x6E / 255)
    private var maxRows: Int { family == .systemSmall ? 2 : family == .systemMedium ? 3 : 8 }
    private var twoLine: Bool { family != .systemMedium }
    private func task(_ r: DueRow) -> String { r.what + (r.late > 0 && family != .systemSmall ? " · \(r.late)d Late" : "") }
    var body: some View {
        if family == .accessoryRectangular {
            VStack(alignment: .leading, spacing: 1) {
                Text(entry.rows.isEmpty ? entry.title : "\(entry.count) Due Today").font(.headline)
                Text(entry.rows.isEmpty ? (entry.message ?? entry.sub) : entry.rows.map { $0.name }.joined(separator: ", ")).font(.caption).lineLimit(2)
            }
        } else {
            VStack(alignment: .leading, spacing: 4) {
                VStack(alignment: .leading, spacing: 1) {
                    Text(entry.title).font(.system(.headline, design: .serif)).foregroundColor(DueView.gold).lineLimit(1)
                    if !entry.sub.isEmpty { Text(entry.sub).font(.caption).foregroundColor(DueView.soft).lineLimit(1).minimumScaleFactor(0.85) }
                }
                if entry.rows.isEmpty {
                    Spacer(minLength: 0)
                    Text(entry.message ?? "Due Today").font(.system(size: 15, weight: .semibold)).foregroundColor(DueView.gold).lineLimit(2)
                    if !entry.empty.isEmpty { Text(entry.empty).font(.caption).foregroundColor(DueView.soft).lineLimit(3) }
                    Spacer(minLength: 0)
                } else {
                    ForEach(Array(entry.rows.prefix(maxRows).enumerated()), id: \.offset) { _, r in
                        let c = r.late > 0 ? DueView.late : DueView.due
                        HStack(alignment: twoLine ? .top : .center, spacing: 6) {
                            Text("●").font(.system(size: 10)).foregroundColor(c).padding(.top, twoLine ? 3 : 0).accessibilityHidden(true)
                            if twoLine {
                                VStack(alignment: .leading, spacing: 0) {
                                    Text(r.name).font(.subheadline.weight(.semibold)).foregroundColor(DueView.parch).lineLimit(1)
                                    Text(task(r)).font(.caption).foregroundColor(c).lineLimit(1)
                                }
                            } else {
                                Text(r.name).font(.subheadline.weight(.semibold)).foregroundColor(DueView.parch).lineLimit(1)
                                Spacer(minLength: 6)
                                Text(task(r)).font(.caption).foregroundColor(c).lineLimit(1).layoutPriority(1)
                            }
                        }
                    }
                    Spacer(minLength: 0)
                    if entry.count > min(maxRows, entry.rows.count) {
                        Text("+\(entry.count - min(maxRows, entry.rows.count)) More").font(.caption.weight(.semibold)).foregroundColor(DueView.gold)
                    }
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .accessibilityElement(children: .combine)
        }
    }
}

@main
struct IsoWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "IsoDueToday", provider: DueProvider()) { entry in
            if #available(iOS 17.0, *) {
                DueView(entry: entry).containerBackground(Color(red: 0x14 / 255, green: 0x0B / 255, blue: 0x06 / 255), for: .widget)
            } else {
                DueView(entry: entry).padding().background(Color(red: 0x14 / 255, green: 0x0B / 255, blue: 0x06 / 255))
            }
        }
        .configurationDisplayName("Due Today")
        .description("The colonies that need care today.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular])
    }
}
